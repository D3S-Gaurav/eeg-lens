import { useEffect, useState } from "react";

// The API answers in one response, so progress is estimated from elapsed time.
const STEPS: { label: string; until: number }[] = [
  { label: "Fetching abstracts from arXiv", until: 2.5 },
  { label: "Extracting methods, datasets and accuracy", until: 3.7 },
  { label: "Clustering papers into topics", until: 4.7 },
  { label: "Mapping gaps and building the graph", until: Infinity },
];

export function Loading({ topic, refresh }: { topic: string; refresh: boolean }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const id = window.setInterval(() => setElapsed((performance.now() - t0) / 1000), 100);
    return () => window.clearInterval(id);
  }, []);
  const active = STEPS.findIndex((s) => elapsed < s.until);

  return (
    <section className="loading" aria-live="polite" aria-busy="true">
      <h2 className="loading-title">
        {refresh ? "Refreshing" : "Reading"} arXiv for <span className="loading-topic">{topic}</span>
      </h2>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.label} className={i < active ? "done" : i === active ? "active" : "pending"}>
            <span className="step-label">{s.label}</span>
            <span className="step-state num">
              {i < active ? "done" : i === active ? `${elapsed.toFixed(1)} s` : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
