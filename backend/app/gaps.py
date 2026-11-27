"""Research gaps: method x dataset pairs among the most frequent ones that no paper combined."""
from collections import Counter

TOP = 8


def find_gaps(papers: list, top: int = TOP) -> dict:
    m_freq = Counter(m for p in papers for m in set(p["methods"]))
    d_freq = Counter(d for p in papers for d in set(p["datasets"]))
    methods = [m for m, _ in m_freq.most_common(top)]
    datasets = [d for d, _ in d_freq.most_common(top)]

    pair = Counter((m, d) for p in papers for m in set(p["methods"]) for d in set(p["datasets"]))
    matrix = [[pair[(m, d)] for d in datasets] for m in methods]

    gaps = []
    for m in methods:
        for d in datasets:
            if pair[(m, d)] == 0:
                gaps.append({"method": m, "dataset": d, "method_freq": m_freq[m],
                             "dataset_freq": d_freq[d], "score": m_freq[m] * d_freq[d]})
    gaps.sort(key=lambda g: (-g["score"], g["method"], g["dataset"]))
    return {"methods": methods, "datasets": datasets, "matrix": matrix, "list": gaps}
