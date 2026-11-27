import { useMemo, useState } from "react";
import type { Filters, Paper, SearchResult } from "../types";
import { EMPTY_FILTERS, formatAccuracy } from "../types";

type SortKey = "title" | "year" | "methods" | "datasets" | "accuracy";

function byFreq(lists: string[][]): string[] {
  const freq = new Map<string, number>();
  for (const l of lists) for (const x of l) freq.set(x, (freq.get(x) ?? 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
}

function compare(a: Paper, b: Paper, key: SortKey, dir: 1 | -1): number {
  if (key === "accuracy" || key === "year") {
    const va = a[key];
    const vb = b[key];
    if (va === null && vb === null) return 0;
    if (va === null) return 1; // missing values always last
    if (vb === null) return -1;
    return (va - vb) * dir;
  }
  if (key === "title") return a.title.localeCompare(b.title) * dir;
  return (a[key].length - b[key].length) * dir;
}

function authorsShort(authors: string[]) {
  if (!authors.length) return "";
  const last = authors[0].split(" ").slice(-1)[0];
  return authors.length > 1 ? `${last} et al.` : last;
}

export function PapersTab({
  result,
  filters,
  setFilters,
  openId,
  onOpen,
}: {
  result: SearchResult;
  filters: Filters;
  setFilters: (f: Filters) => void;
  openId: string | null;
  onOpen: (id: string) => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "year", dir: -1 });
  const methods = useMemo(() => byFreq(result.papers.map((p) => p.methods)), [result]);
  const datasets = useMemo(() => byFreq(result.papers.map((p) => p.datasets)), [result]);

  const rows = useMemo(() => {
    const text = filters.text.trim().toLowerCase();
    return result.papers
      .filter(
        (p) =>
          (filters.cluster === null || p.cluster === filters.cluster) &&
          (filters.method === null || p.methods.includes(filters.method)) &&
          (filters.dataset === null || p.datasets.includes(filters.dataset)) &&
          (!text || p.title.toLowerCase().includes(text) || p.abstract.toLowerCase().includes(text)),
      )
      .sort((a, b) => compare(a, b, sort.key, sort.dir) || a.title.localeCompare(b.title));
  }, [result, filters, sort]);

  const active =
    filters.text !== "" || filters.cluster !== null || filters.method !== null || filters.dataset !== null;

  const header = (key: SortKey, label: string, className = "") => {
    const on = sort.key === key;
    return (
      <th scope="col" className={className} aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
        <button
          type="button"
          className={`th-sort${on ? " on" : ""}`}
          onClick={() => setSort({ key, dir: on ? (sort.dir === 1 ? -1 : 1) : key === "title" ? 1 : -1 })}
        >
          {label}
          <span className="sort-mark" aria-hidden>
            {on ? (sort.dir === 1 ? "▲" : "▼") : ""}
          </span>
        </button>
      </th>
    );
  };

  return (
    <div className="papers">
      <div className="filters" role="search">
        <input
          type="search"
          className="filter-text"
          placeholder="Filter titles and abstracts"
          aria-label="Filter titles and abstracts"
          value={filters.text}
          onChange={(e) => setFilters({ ...filters, text: e.target.value })}
        />
        <label className="filter">
          <span className="sc">Topic</span>
          <select
            value={filters.cluster ?? ""}
            onChange={(e) => setFilters({ ...filters, cluster: e.target.value === "" ? null : Number(e.target.value) })}
          >
            <option value="">All</option>
            {result.clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label} ({c.size})
              </option>
            ))}
          </select>
        </label>
        <label className="filter">
          <span className="sc">Method</span>
          <select
            value={filters.method ?? ""}
            onChange={(e) => setFilters({ ...filters, method: e.target.value || null })}
          >
            <option value="">All</option>
            {methods.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="filter">
          <span className="sc">Dataset</span>
          <select
            value={filters.dataset ?? ""}
            onChange={(e) => setFilters({ ...filters, dataset: e.target.value || null })}
          >
            <option value="">All</option>
            {datasets.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        {active && (
          <button type="button" className="btn btn-quiet" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear filters
          </button>
        )}
        <span className="filter-count muted">
          Showing <span className="num">{rows.length}</span> of <span className="num">{result.papers.length}</span>
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="empty">
          <p>No papers match these filters.</p>
          <button type="button" className="btn btn-quiet" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data papers-table">
            <thead>
              <tr>
                {header("title", "Title", "col-title")}
                {header("year", "Year", "col-num")}
                {header("methods", "Methods")}
                {header("datasets", "Datasets")}
                {header("accuracy", "Accuracy", "col-num")}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr
                  key={p.id}
                  className={p.id === openId ? "selected" : undefined}
                  onClick={() => onOpen(p.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpen(p.id);
                    }
                  }}
                  tabIndex={0}
                  aria-label={`Open details for ${p.title}`}
                >
                  <td className="col-title">
                    <span className="paper-title">{p.title}</span>
                    <span className="paper-by muted">{authorsShort(p.authors)}</span>
                  </td>
                  <td className="col-num num">{p.year ?? "—"}</td>
                  <td className="col-list">{p.methods.length ? p.methods.join(", ") : <span className="muted">—</span>}</td>
                  <td className="col-list">{p.datasets.length ? p.datasets.join(", ") : <span className="muted">—</span>}</td>
                  <td className="col-num num">{formatAccuracy(p.accuracy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
