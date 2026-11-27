import type { Paper, SearchResult } from "../types";

function topNames(papers: Paper[], key: "methods" | "datasets", n = 4): string {
  const freq = new Map<string, number>();
  for (const p of papers) for (const x of p[key]) freq.set(x, (freq.get(x) ?? 0) + 1);
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  return top.length ? top.map(([k, v]) => `${k} (${v})`).join(", ") : "none recognised";
}

export function TopicsTab({
  result,
  onOpen,
  onFilterCluster,
}: {
  result: SearchResult;
  onOpen: (id: string) => void;
  onFilterCluster: (id: number) => void;
}) {
  const byId = new Map(result.papers.map((p) => [p.id, p]));
  const clusters = [...result.clusters].sort((a, b) => b.size - a.size);

  return (
    <div className="topics">
      <p className="tab-note muted">
        Papers grouped by shared vocabulary (TF-IDF and k-means). Each topic is named by its three most
        distinctive terms.
      </p>
      {clusters.map((c) => {
        const papers = c.paper_ids
          .map((id) => byId.get(id))
          .filter((p): p is Paper => Boolean(p))
          .sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
        return (
          <section key={c.id} className="topic" aria-labelledby={`topic-${c.id}`}>
            <div className="topic-head">
              <h3 id={`topic-${c.id}`} className="topic-label">{c.label}</h3>
              <p className="muted small">
                <span className="num">{c.size}</span> papers
              </p>
              <p className="small">
                <span className="sc">Methods</span> {topNames(papers, "methods")}
              </p>
              <p className="small">
                <span className="sc">Datasets</span> {topNames(papers, "datasets")}
              </p>
              <button type="button" className="btn btn-quiet" onClick={() => onFilterCluster(c.id)}>
                Show in Papers table
              </button>
            </div>
            <ul className="topic-papers">
              {papers.map((p) => (
                <li key={p.id}>
                  <button type="button" className="title-link" onClick={() => onOpen(p.id)}>
                    {p.title}
                  </button>
                  <span className="num muted">{p.year ?? ""}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
