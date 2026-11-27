import { useEffect, useRef } from "react";
import { highlightTerms } from "../highlight";
import type { Cluster, Paper } from "../types";
import { formatAccuracy } from "../types";

function authorLine(authors: string[]) {
  if (authors.length <= 3) return authors.join(", ");
  return `${authors.slice(0, 3).join(", ")} and ${authors.length - 3} more`;
}

export function PaperPanel({
  paper,
  cluster,
  onClose,
}: {
  paper: Paper;
  cluster: Cluster | undefined;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paper.id, onClose]);

  return (
    <aside className="panel" role="dialog" aria-modal="false" aria-labelledby="panel-title">
      <div className="panel-bar">
        <span className="sc">Paper</span>
        <button ref={closeRef} type="button" className="btn btn-quiet" onClick={onClose}>
          Close
        </button>
      </div>

      <h2 id="panel-title" className="panel-title">
        {highlightTerms(paper.title, paper.methods, paper.datasets)}
      </h2>
      <p className="panel-meta">
        {authorLine(paper.authors)}
        {paper.year ? `, ${paper.year}` : ""}.{" "}
        <a href={paper.link} target="_blank" rel="noreferrer">
          Open on arXiv
        </a>
      </p>

      <dl className="facts">
        <dt className="sc">Topic</dt>
        <dd>{cluster?.label ?? "—"}</dd>
        <dt className="sc">Methods</dt>
        <dd>{paper.methods.join(", ") || "—"}</dd>
        <dt className="sc">Datasets</dt>
        <dd>{paper.datasets.join(", ") || "—"}</dd>
        <dt className="sc">Accuracy</dt>
        <dd className="num">{formatAccuracy(paper.accuracy)}</dd>
      </dl>

      <h3 className="sc">Summary</h3>
      <p className="prose">{paper.summary || "—"}</p>

      <h3 className="sc">Problem</h3>
      <p className="prose">{paper.problem ?? "—"}</p>

      <h3 className="sc">Contribution</h3>
      <p className="prose">{paper.contribution ?? "No sentence states the contribution directly."}</p>

      <h3 className="sc">Abstract</h3>
      <p className="hl-key small muted">
        <mark className="hl hl-method">method</mark> and <mark className="hl hl-dataset">dataset</mark> mentions are
        marked here and in the title.
      </p>
      <p className="prose abstract">{highlightTerms(paper.abstract, paper.methods, paper.datasets)}</p>
    </aside>
  );
}
