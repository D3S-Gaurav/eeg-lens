"""TF-IDF + KMeans clustering, k chosen by best silhouette score."""
import re

import numpy as np
from sklearn.cluster import KMeans
from sklearn.decomposition import TruncatedSVD
from sklearn.preprocessing import Normalizer
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.metrics import silhouette_score

RESEARCH_STOP = {
    "proposed", "propose", "proposes", "method", "methods", "results", "result", "paper",
    "approach", "approaches", "based", "using", "used", "use", "model", "models", "study",
    "studies", "work", "novel", "new", "performance", "existing", "show", "shows", "shown",
    "demonstrate", "demonstrates", "experiments", "experimental", "achieve", "achieves",
    "achieved", "state", "art", "framework", "propose", "present", "presents", "task", "tasks",
    "different", "various", "data", "dataset", "datasets", "however", "also", "well", "high",
    "compared", "proposed", "significant", "significantly", "effective", "improve", "improves",
    "improved", "accuracy", "respectively", "furthermore", "moreover", "addition", "including",
    "outperforms", "methods", "learning", "network", "networks", "deep", "analysis", "information",
}

K_MIN, K_MAX = 4, 10
LSA_COMPONENTS = 100


def _best_kmeans(M, n):
    """Try k in K_MIN..K_MAX on matrix M; return (silhouette, k, labels) with the best silhouette."""
    best = None
    for k in range(K_MIN, min(K_MAX, n - 1) + 1):
        labels = KMeans(n_clusters=k, random_state=42, n_init=10).fit_predict(M)
        if len(set(labels)) < 2:
            continue
        score = silhouette_score(M, labels, metric="cosine")
        if best is None or score > best[0]:
            best = (score, k, labels)
    return best


def _stop_words(topic: str) -> list:
    topic_words = set()
    for w in re.findall(r"[a-z0-9]+", topic.lower()):
        if len(w) > 1:  # the topic itself would dominate every cluster label
            topic_words |= {w, w + "s", w + "al", w + "-based"}
    return sorted(ENGLISH_STOP_WORDS | RESEARCH_STOP | topic_words)


def cluster_papers(papers: list, topic: str = "") -> dict:
    """Return {"labels": [cluster id per paper], "clusters": [...], "silhouette": float|None}."""
    n = len(papers)
    docs = [f"{p.get('title', '')}. {p.get('abstract', '')}" for p in papers]
    if n < K_MIN + 1:
        return {"labels": [0] * n,
                "clusters": [{"id": 0, "label": "all papers", "terms": [], "size": n}],
                "silhouette": None}

    vec = TfidfVectorizer(stop_words=_stop_words(topic), ngram_range=(1, 2), min_df=2,
                          max_df=0.6, max_features=3000, sublinear_tf=True,
                          token_pattern=r"(?u)\b[a-zA-Z][a-zA-Z0-9\-]+\b")
    try:
        X = vec.fit_transform(docs)
    except ValueError:  # vocabulary empty (tiny corpus)
        vec.set_params(min_df=1, max_df=1.0)
        X = vec.fit_transform(docs)
    terms = np.array(vec.get_feature_names_out())

    # Variant A: KMeans on raw TF-IDF.  Variant B: KMeans on LSA (TruncatedSVD + Normalizer).
    candidates = [("tfidf", _best_kmeans(X, n))]
    n_comp = min(LSA_COMPONENTS, X.shape[1] - 1, n - 1)
    if n_comp >= 2:
        Z = Normalizer(copy=False).fit_transform(
            TruncatedSVD(n_components=n_comp, random_state=42).fit_transform(X))
        candidates.append(("lsa", _best_kmeans(Z, n)))
    candidates = [(name, b) for name, b in candidates if b is not None]
    # keep whichever variant has the higher silhouette (each scored in its own feature space)
    best = max(candidates, key=lambda c: c[1][0])[1] if candidates else None
    variant = max(candidates, key=lambda c: c[1][0])[0] if candidates else None
    comparison = {name: {"silhouette": round(float(b[0]), 4), "k": int(b[1]),
                         "silhouette_in_tfidf_space":
                             round(float(silhouette_score(X, b[2], metric="cosine")), 4)}
                  for name, b in candidates}

    if best is None:
        return {"labels": [0] * n,
                "clusters": [{"id": 0, "label": "all papers", "terms": [], "size": n}],
                "silhouette": None}

    score, k, labels = best
    clusters = []
    for c in range(k):
        idx = np.where(labels == c)[0]
        mean_w = np.asarray(X[idx].mean(axis=0)).ravel()
        top = [str(t) for t in terms[mean_w.argsort()[::-1][:3]]]
        clusters.append({"id": c, "label": ", ".join(top), "terms": top, "size": int(len(idx))})
    return {"labels": [int(l) for l in labels], "clusters": clusters,
            "silhouette": round(float(score), 4), "k": int(k),
            "variant": variant, "comparison": comparison}
