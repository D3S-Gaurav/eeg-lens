"""Fetch paper metadata from the arXiv API, with a simple JSON file cache."""
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path

import feedparser
import requests

ARXIV_URL = "http://export.arxiv.org/api/query"
CACHE_DIR = Path(__file__).resolve().parent.parent / "data" / "cache"
DEFAULT_N = 150
MAX_N = 300


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:80] or "query"


def cache_path(topic: str) -> Path:
    return CACHE_DIR / f"{slugify(topic)}.json"


def _parse_entry(e) -> dict:
    raw_id = e.get("id", "")
    paper_id = re.sub(r"v\d+$", "", raw_id.split("/abs/")[-1])  # drop version suffix
    published = e.get("published", "") or ""
    year = int(published[:4]) if published[:4].isdigit() else None
    link = raw_id
    for l in e.get("links", []):
        if l.get("rel") == "alternate":
            link = l.get("href", link)
    return {
        "id": paper_id,
        "title": " ".join(e.get("title", "").split()),
        "abstract": " ".join(e.get("summary", "").split()),
        "authors": [a.get("name", "") for a in e.get("authors", [])],
        "year": year,
        "link": link,
    }


def _query_arxiv(search_query: str, n: int) -> list:
    params = {
        "search_query": search_query,
        "start": 0,
        "max_results": n,
        "sortBy": "relevance",
        "sortOrder": "descending",
    }
    headers = {"User-Agent": "EEG-Lens/0.1 (student research project)"}
    last_err = None
    for attempt in range(2):  # first try + one retry
        try:
            resp = requests.get(ARXIV_URL, params=params, headers=headers, timeout=45)
            resp.raise_for_status()
            feed = feedparser.parse(resp.text)
            return [_parse_entry(e) for e in feed.entries if e.get("summary")]
        except Exception as err:  # network / HTTP / parse error
            last_err = err
            if attempt == 0:
                time.sleep(3)  # arXiv asks clients to wait ~3 s between calls
    raise RuntimeError(f"arXiv request failed: {last_err}")


def _fetch_remote(topic: str, n: int) -> list:
    phrase = topic.replace('"', "").strip()
    papers = _query_arxiv(f'all:"{phrase}"', n)
    words = [w for w in re.findall(r"[A-Za-z0-9\-]+", phrase) if len(w) > 1]
    if len(papers) < n and len(words) > 1:
        # exact phrase gave fewer than n: top up with all words AND-ed together
        time.sleep(3)
        broad = _query_arxiv(" AND ".join(f"all:{w}" for w in words), n)
        seen = {p["id"] for p in papers}
        papers += [p for p in broad if p["id"] not in seen]
    return papers[:n]


def load_cache(topic: str):
    path = cache_path(topic)
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


def fetch_papers(topic: str, n: int = DEFAULT_N, refresh: bool = False) -> dict:
    """Return {"papers": [...], "fetched_at": iso, "source": "arxiv" | "cache" | "cache-offline"}."""
    n = max(1, min(int(n), MAX_N))
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cached = load_cache(topic)

    # Re-use the cache when it already holds a big-enough request for this topic.
    if cached and not refresh and cached.get("n_requested", 0) >= n:
        return {"papers": cached["papers"][:n], "fetched_at": cached["fetched_at"], "source": "cache"}

    try:
        papers = _fetch_remote(topic, n)
    except Exception:
        if cached:  # offline: fall back to whatever we have
            return {"papers": cached["papers"][:n], "fetched_at": cached["fetched_at"],
                    "source": "cache-offline"}
        raise

    fetched_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    cache_path(topic).write_text(
        json.dumps({"query": topic, "n_requested": n, "fetched_at": fetched_at, "papers": papers},
                   ensure_ascii=False, indent=1),
        encoding="utf-8",
    )
    return {"papers": papers, "fetched_at": fetched_at, "source": "arxiv"}
