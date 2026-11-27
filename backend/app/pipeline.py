"""Runs fetch -> extract -> cluster -> summarise -> gaps -> graph and returns one JSON dict."""
from collections import Counter

from .cluster import cluster_papers
from .extract import extract_all
from .fetch import DEFAULT_N, fetch_papers
from .gaps import find_gaps
from .graph import build_graph
from .summarize import textrank


def run(topic: str, n: int = DEFAULT_N, refresh: bool = False) -> dict:
    fetched = fetch_papers(topic, n, refresh=refresh)
    papers = []
    for raw in fetched["papers"]:
        p = dict(raw)
        p.update(extract_all(raw))
        p["summary"] = textrank(raw["abstract"])
        papers.append(p)

    cl = cluster_papers(papers, topic)
    for p, label in zip(papers, cl["labels"]):
        p["cluster"] = label
    for c in cl["clusters"]:
        c["paper_ids"] = [p["id"] for p in papers if p["cluster"] == c["id"]]

    gaps = find_gaps(papers)
    graph = build_graph(papers, cl["clusters"])

    m_freq = Counter(m for p in papers for m in set(p["methods"]))
    d_freq = Counter(d for p in papers for d in set(p["datasets"]))
    years = Counter(p["year"] for p in papers if p["year"])
    accs = [p["accuracy"] for p in papers if p["accuracy"] is not None]

    return {
        "topic": topic,
        "fetched_at": fetched["fetched_at"],
        "source": fetched["source"],
        "papers": papers,
        "clusters": cl["clusters"],
        "silhouette": cl["silhouette"],
        "gaps": gaps,
        "graph": graph,
        "stats": {
            "counts": {
                "papers": len(papers),
                "clusters": len(cl["clusters"]),
                "unique_methods": len(m_freq),
                "unique_datasets": len(d_freq),
                "papers_with_accuracy": len(accs),
                "gaps": len(gaps["list"]),
                "graph_nodes": len(graph["nodes"]),
                "graph_edges": len(graph["edges"]),
            },
            "mean_reported_accuracy": round(sum(accs) / len(accs), 2) if accs else None,
            "top_methods": [{"name": k, "count": v} for k, v in m_freq.most_common(10)],
            "top_datasets": [{"name": k, "count": v} for k, v in d_freq.most_common(10)],
            "papers_per_year": {str(y): years[y] for y in sorted(years)},
        },
    }
