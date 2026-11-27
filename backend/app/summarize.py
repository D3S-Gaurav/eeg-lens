"""Extractive TextRank summary: sentence TF-IDF cosine graph + PageRank."""
import networkx as nx
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .extract import split_sentences


def textrank(text: str, top_n: int = 2) -> str:
    sents = split_sentences(text)
    if len(sents) <= top_n:
        return " ".join(sents) if sents else text.strip()
    try:
        X = TfidfVectorizer(stop_words="english").fit_transform(sents)
        sim = cosine_similarity(X)
        for i in range(len(sents)):
            sim[i, i] = 0.0
        scores = nx.pagerank(nx.from_numpy_array(sim), max_iter=200)
    except Exception:  # empty vocabulary or no convergence: lead sentences
        return " ".join(sents[:top_n])
    top = sorted(sorted(scores, key=scores.get, reverse=True)[:top_n])  # keep original order
    return " ".join(sents[i] for i in top)
