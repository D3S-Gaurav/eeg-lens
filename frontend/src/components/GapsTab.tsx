import type { SearchResult } from "../types";

// Sequential ramp: one hue (the accent) mixed into the paper colour, light to dark.
const PAPER = [0xf6, 0xf3, 0xec];
const ACCENT = [0x21, 0x3f, 0x6b];
const STEPS = [0.16, 0.34, 0.54, 0.74, 0.94];

function mix(t: number) {
  const c = PAPER.map((p, i) => Math.round(p + (ACCENT[i] - p) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function step(v: number, max: number) {
  return Math.min(STEPS.length - 1, Math.max(0, Math.ceil((v / max) * STEPS.length) - 1));
}

export function GapsTab({
  result,
  onPick,
}: {
  result: SearchResult;
  onPick: (method: string, dataset: string) => void;
}) {
  const { methods, datasets, matrix, list } = result.gaps;
  const mFreq = new Map(result.stats.top_methods.map((m) => [m.name, m.count]));
  const dFreq = new Map(result.stats.top_datasets.map((d) => [d.name, d.count]));
  const max = Math.max(1, ...matrix.flat());

  return (
    <div className="gaps">
      <p className="tab-note">Gap = not found together in these abstracts, not proof it's untried.</p>

      {methods.length === 0 || datasets.length === 0 ? (
        <div className="empty">
          <p>Too few methods or datasets were recognised in these abstracts to map gaps.</p>
        </div>
      ) : (
        <div className="gaps-layout">
          <div className="heatmap-wrap">
            <h3 className="sc">Papers using both, top {methods.length} methods by top {datasets.length} datasets</h3>
            <div className="table-wrap">
              <table className="heatmap">
                <thead>
                  <tr>
                    <th scope="col" className="corner">
                      <span className="sc">Method</span> / <span className="sc">dataset</span>
                    </th>
                    {datasets.map((d) => (
                      <th key={d} scope="col" className="hm-col">
                        {d}
                        <span className="num muted hm-freq">{dFreq.get(d) ?? ""}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {methods.map((m, i) => (
                    <tr key={m}>
                      <th scope="row" className="hm-row">
                        {m}
                        <span className="num muted hm-freq">{mFreq.get(m) ?? ""}</span>
                      </th>
                      {matrix[i].map((v, j) => {
                        const d = datasets[j];
                        if (v === 0) {
                          return (
                            <td key={d} className="hm-cell hm-gap" title={`${m} and ${d}: no paper mentions both`}>
                              <span className="hm-gap-mark">gap</span>
                            </td>
                          );
                        }
                        const s = step(v, max);
                        return (
                          <td
                            key={d}
                            className="hm-cell"
                            style={{ background: mix(STEPS[s]), color: s >= 2 ? "var(--paper)" : "var(--ink)" }}
                            title={`${m} and ${d}: ${v} ${v === 1 ? "paper" : "papers"}`}
                          >
                            <button type="button" className="hm-btn num" onClick={() => onPick(m, d)} aria-label={`${m} and ${d}: ${v} papers`}>
                              {v}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="hm-legend small">
              <span className="muted">Papers</span>
              {STEPS.map((t, i) => {
                const lo = Math.floor((i * max) / STEPS.length) + 1;
                const hi = Math.floor(((i + 1) * max) / STEPS.length);
                if (hi < lo) return null;
                return (
                  <span key={t} className="hm-key">
                    <span className="hm-swatch" style={{ background: mix(t) }} />
                    <span className="num">{lo === hi ? lo : `${lo}–${hi}`}</span>
                  </span>
                );
              })}
              <span className="hm-key">
                <span className="hm-swatch hm-swatch-gap" />
                <span>gap (0)</span>
              </span>
              <span className="muted">Numbers beside names are paper counts. Click a filled cell to list those papers.</span>
            </div>
          </div>

          <div className="gap-list-wrap">
            <h3 className="sc">Largest gaps</h3>
            {list.length === 0 ? (
              <p className="muted">Every pairing of the top methods and datasets appears at least once.</p>
            ) : (
              <ul className="gap-list">
                {list.slice(0, 12).map((g) => (
                  <li key={`${g.method}|${g.dataset}`}>
                    <p>
                      No paper here uses <strong>{g.method}</strong> on <strong>{g.dataset}</strong>.
                    </p>
                    <p className="muted small">
                      {g.method} appears in <span className="num">{g.method_freq}</span> papers, {g.dataset} in{" "}
                      <span className="num">{g.dataset_freq}</span>.
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
