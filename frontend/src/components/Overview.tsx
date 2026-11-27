import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import type { NameCount, SearchResult, Source } from "../types";

const SOURCE_LABEL: Record<Source, { text: string; title: string }> = {
  arxiv: { text: "arxiv", title: "Fetched from arXiv just now" },
  cache: { text: "cache", title: "Served from the local cache of an earlier fetch" },
  "cache-offline": { text: "offline cache", title: "arXiv could not be reached; showing the last cached fetch" },
};

function formatDate(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function RankedList({ items, empty }: { items: NameCount[]; empty: string }) {
  if (!items.length) return <p className="muted small">{empty}</p>;
  const max = items[0].count;
  return (
    <ol className="ranked">
      {items.map((it) => (
        <li key={it.name}>
          <span className="ranked-name">{it.name}</span>
          <span className="num">{it.count}</span>
          <span className="ranked-bar" style={{ width: `${(it.count / max) * 100}%` }} aria-hidden />
        </li>
      ))}
    </ol>
  );
}

function YearTooltip({ active, payload }: { active?: boolean; payload?: { payload: { year: string; count: number } }[] }) {
  if (!active || !payload?.length) return null;
  const { year, count } = payload[0].payload;
  return (
    <div className="chart-tip">
      <span className="num">{year}</span> {count} {count === 1 ? "paper" : "papers"}
    </div>
  );
}

export function Overview({
  result,
  onRefresh,
  busy,
}: {
  result: SearchResult;
  onRefresh: () => void;
  busy: boolean;
}) {
  const { stats } = result;
  const yearKeys = Object.keys(stats.papers_per_year).map(Number).sort((a, b) => a - b);
  const minY = yearKeys[0];
  const maxY = yearKeys[yearKeys.length - 1];
  // fill missing years with 0 so the time axis stays honest
  const years =
    yearKeys.length > 0
      ? Array.from({ length: maxY - minY + 1 }, (_, i) => ({
          year: String(minY + i),
          count: stats.papers_per_year[String(minY + i)] ?? 0,
        }))
      : [];
  const src = SOURCE_LABEL[result.source] ?? SOURCE_LABEL.cache;
  const { papers, papers_with_accuracy } = stats.counts;

  return (
    <section className="overview" aria-label="Overview">
      <div className="ov-cell ov-count">
        <p className="count-line">
          <span className="num count-num">{papers}</span> papers
          <span className="source-tag" title={src.title}>{src.text}</span>
        </p>
        <p className="muted small">Fetched {formatDate(result.fetched_at)}</p>
        <button type="button" className="btn btn-quiet" onClick={onRefresh} disabled={busy}>
          Refresh from arXiv
        </button>
      </div>

      <div className="ov-cell ov-years">
        <h3 className="sc">Papers per year</h3>
        <p className="num">{yearKeys.length ? `${minY}–${maxY}` : "—"}</p>
        {years.length > 0 && (
          <div className="year-chart">
            <ResponsiveContainer width="100%" height={64}>
              <BarChart data={years} margin={{ top: 2, right: 0, bottom: 0, left: 0 }} barCategoryGap={2}>
                <XAxis
                  dataKey="year"
                  tickLine={false}
                  axisLine={{ stroke: "var(--rule)" }}
                  tick={{ fontSize: 10, fontFamily: "var(--mono)", fill: "var(--muted)" }}
                  interval="preserveStartEnd"
                  minTickGap={18}
                />
                <Tooltip content={<YearTooltip />} cursor={{ fill: "var(--paper-2)" }} isAnimationActive={false} />
                <Bar dataKey="count" fill="var(--accent)" radius={[2, 2, 0, 0]} maxBarSize={14} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="ov-cell">
        <h3 className="sc">Top methods</h3>
        <RankedList items={stats.top_methods.slice(0, 5)} empty="No known methods recognised." />
      </div>

      <div className="ov-cell">
        <h3 className="sc">Top datasets</h3>
        <RankedList items={stats.top_datasets.slice(0, 5)} empty="No datasets recognised." />
      </div>

      <div className="ov-cell ov-quality">
        <h3 className="sc">Reported accuracy</h3>
        <p>
          <span className="num">{papers_with_accuracy}</span> of <span className="num">{papers}</span> papers
          report accuracy
          {stats.mean_reported_accuracy !== null && (
            <>
              ; their mean is <span className="num">{stats.mean_reported_accuracy.toFixed(1)}%</span>
            </>
          )}
          .
        </p>
        <h3 className="sc">Cluster silhouette</h3>
        <p>
          <span className="num">{result.silhouette === null ? "—" : result.silhouette.toFixed(3)}</span>{" "}
          <span className="muted small">low = topics overlap</span>
        </p>
      </div>
    </section>
  );
}
