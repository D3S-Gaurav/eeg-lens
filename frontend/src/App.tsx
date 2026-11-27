import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { searchPapers } from "./api";
import { Loading } from "./components/Loading";
import { Overview } from "./components/Overview";
import { PaperPanel } from "./components/PaperPanel";
import { PapersTab } from "./components/PapersTab";
import { TopicsTab } from "./components/TopicsTab";
import { GapsTab } from "./components/GapsTab";
import type { Filters, GraphNode, SearchResult } from "./types";
import { EMPTY_FILTERS } from "./types";

// the canvas graph library is the heaviest dependency; load it only when the tab opens
const GraphTab = lazy(() => import("./components/GraphTab").then((m) => ({ default: m.GraphTab })));

const EXAMPLES = ["EEG emotion recognition", "speech emotion recognition", "depression detection EEG", "autism EEG"];
const SIZES = [50, 150, 300];
type Tab = "papers" | "topics" | "gaps" | "graph";

function readUrl() {
  const p = new URLSearchParams(window.location.search);
  const n = Number(p.get("n"));
  return { q: p.get("q") ?? "", n: SIZES.includes(n) ? n : 150 };
}

export default function App() {
  const initial = useMemo(readUrl, []);
  const [query, setQuery] = useState(initial.q);
  const [n, setN] = useState(initial.n);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState<{ topic: string; refresh: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("papers");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (q: string, size: number, refresh = false) => {
    const topic = q.trim();
    if (topic.length < 2) {
      setError("Type a research topic of at least two characters.");
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading({ topic, refresh });
    setError(null);
    window.history.replaceState(null, "", `?q=${encodeURIComponent(topic)}&n=${size}`);
    try {
      const r = await searchPapers(topic, size, refresh, ctrl.signal);
      setResult(r);
      setFilters(EMPTY_FILTERS);
      setOpenId(null);
      if (!refresh) setTab("papers");
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError((err as Error).message);
    } finally {
      if (abortRef.current === ctrl) setLoading(null);
    }
  }, []);

  useEffect(() => {
    if (initial.q) run(initial.q, initial.n);
    return () => abortRef.current?.abort();
  }, [initial, run]);

  const paper = useMemo(() => result?.papers.find((p) => p.id === openId) ?? null, [result, openId]);
  const closePanel = useCallback(() => setOpenId(null), []);

  const filterBy = (f: Partial<Filters>) => {
    setFilters({ ...EMPTY_FILTERS, ...f });
    setTab("papers");
    window.scrollTo({ top: document.getElementById("results")?.offsetTop ?? 0 });
  };

  const pickNode = (node: GraphNode) => {
    if (node.type === "method") filterBy({ method: node.label });
    else if (node.type === "dataset") filterBy({ dataset: node.label });
    else filterBy({ cluster: Number(node.id.split(":")[1]) });
  };

  const tabs: { id: Tab; label: string; count?: number }[] = result
    ? [
        { id: "papers", label: "Papers", count: result.papers.length },
        { id: "topics", label: "Topics", count: result.clusters.length },
        { id: "gaps", label: "Gaps", count: result.gaps.list.length },
        { id: "graph", label: "Graph", count: result.graph.nodes.length },
      ]
    : [];

  return (
    <>
      <header className="masthead page">
        <div className="brand">
          <h1>EEG-Lens</h1>
          <p className="tagline">Mine a field's arXiv abstracts for its methods, datasets, topics and unexplored pairings.</p>
        </div>

        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            run(query, n);
          }}
        >
          <label htmlFor="q" className="visually-hidden">
            Research topic
          </label>
          <input
            id="q"
            className="query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a research topic"
            autoComplete="off"
            spellCheck={false}
          />
          <fieldset className="sizes">
            <legend className="visually-hidden">Papers to fetch</legend>
            {SIZES.map((s) => (
              <label key={s} className={s === n ? "on" : undefined}>
                <input type="radio" name="n" value={s} checked={s === n} onChange={() => setN(s)} />
                <span className="num">{s}</span>
              </label>
            ))}
            <span className="sizes-unit muted">papers</span>
          </fieldset>
          <button type="submit" className="btn btn-primary" disabled={loading !== null}>
            {loading ? "Searching" : "Search"}
          </button>
        </form>

        <div className="examples">
          <span className="sc">Try</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              className="chip"
              disabled={loading !== null}
              onClick={() => {
                setQuery(ex);
                run(ex, n);
              }}
            >
              {ex}
            </button>
          ))}
        </div>
      </header>

      <main className="page" id="results">
        {error && (
          <section className="notice" role="alert">
            <h2>Search failed</h2>
            <p>{error}</p>
            {query.trim().length >= 2 && (
              <button type="button" className="btn btn-quiet" onClick={() => run(query, n)}>
                Search again
              </button>
            )}
          </section>
        )}

        {loading && <Loading topic={loading.topic} refresh={loading.refresh} />}

        {!loading && !result && !error && (
          <section className="intro">
            <p>
              Type a research topic, or pick one of the examples above. EEG-Lens fetches up to 300 arXiv abstracts,
              pulls out the methods, datasets and reported accuracy in each, groups the papers into topics, and
              shows which popular method and dataset pairs no paper in the set combines.
            </p>
          </section>
        )}

        {!loading && result && result.papers.length === 0 && (
          <section className="notice">
            <h2>No arXiv papers matched “{result.topic}”</h2>
            <p>Try a shorter or broader phrase, for example “EEG emotion recognition”.</p>
          </section>
        )}

        {!loading && result && result.papers.length > 0 && (
          <>
            {/* the query line already names the topic; repeat it only once the input has been edited */}
            {query.trim() !== result.topic && <h2 className="result-topic">Showing results for {result.topic}</h2>}
            <Overview result={result} busy={loading !== null} onRefresh={() => run(result.topic, n, true)} />

            <nav className="tabs" role="tablist" aria-label="Result views">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className={tab === t.id ? "tab on" : "tab"}
                  onClick={() => setTab(t.id)}
                >
                  {t.label} <span className="num tab-count">{t.count}</span>
                </button>
              ))}
            </nav>

            <div className="tab-body" role="tabpanel">
              {tab === "papers" && (
                <PapersTab result={result} filters={filters} setFilters={setFilters} openId={openId} onOpen={setOpenId} />
              )}
              {tab === "topics" && (
                <TopicsTab result={result} onOpen={setOpenId} onFilterCluster={(id) => filterBy({ cluster: id })} />
              )}
              {tab === "gaps" && <GapsTab result={result} onPick={(method, dataset) => filterBy({ method, dataset })} />}
              {tab === "graph" && (
                <Suspense fallback={<p className="muted">Loading graph…</p>}>
                  <GraphTab result={result} onPick={pickNode} />
                </Suspense>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="footer page">
        <p>Data from arXiv. Extraction is rule-based and may miss items.</p>
      </footer>

      {paper && result && (
        <PaperPanel paper={paper} cluster={result.clusters.find((c) => c.id === paper.cluster)} onClose={closePanel} />
      )}
    </>
  );
}
