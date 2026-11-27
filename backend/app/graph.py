"""Knowledge graph: methods, datasets and clusters linked by co-occurrence counts."""
from collections import Counter
from itertools import combinations

MAX_EDGES = 150


def build_graph(papers: list, clusters: list) -> dict:
    m_freq = Counter(m for p in papers for m in set(p["methods"]))
    d_freq = Counter(d for p in papers for d in set(p["datasets"]))

    edges = Counter()
    for p in papers:
        ms = sorted(set(p["methods"]))
        ds = sorted(set(p["datasets"]))
        c = f"cluster:{p['cluster']}"
        for a, b in combinations(ms, 2):
            edges[(f"method:{a}", f"method:{b}")] += 1
        for m in ms:
            edges[(f"method:{m}", c)] += 1
            for d in ds:
                edges[(f"method:{m}", f"dataset:{d}")] += 1
        for d in ds:
            edges[(f"dataset:{d}", c)] += 1

    if len(edges) > MAX_EDGES:
        edges = Counter({k: w for k, w in edges.items() if w >= 2})

    edge_list = [{"source": s, "target": t, "weight": w}
                 for (s, t), w in sorted(edges.items(), key=lambda kv: -kv[1])]
    used = {e["source"] for e in edge_list} | {e["target"] for e in edge_list}

    nodes = []
    for m, f in m_freq.most_common():
        if f"method:{m}" in used:
            nodes.append({"id": f"method:{m}", "label": m, "type": "method", "size": f})
    for d, f in d_freq.most_common():
        if f"dataset:{d}" in used:
            nodes.append({"id": f"dataset:{d}", "label": d, "type": "dataset", "size": f})
    for c in clusters:  # clusters are always shown
        nodes.append({"id": f"cluster:{c['id']}", "label": c["label"], "type": "cluster",
                      "size": c["size"]})
    return {"nodes": nodes, "edges": edge_list}
