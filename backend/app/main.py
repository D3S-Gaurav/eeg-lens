"""EEG-Lens API.  Run from backend/:  uvicorn app.main:app --reload"""
import json
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import pipeline
from .fetch import CACHE_DIR, MAX_N

SEED_DIR = Path(__file__).resolve().parent.parent / "data" / "seed"

app = FastAPI(title="EEG-Lens API", version="0.1")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# id -> processed paper, filled by every search (and by seed files at startup)
PAPERS: dict = {}


def _index(result: dict) -> None:
    for p in result.get("papers", []):
        PAPERS[p["id"]] = p


@app.on_event("startup")
def load_seed() -> None:
    for f in SEED_DIR.glob("*.json"):
        try:
            _index(json.loads(f.read_text(encoding="utf-8")))
        except Exception:
            pass


@app.get("/api/health")
def health():
    cached = sorted(f.stem for f in CACHE_DIR.glob("*.json")) if CACHE_DIR.exists() else []
    return {"status": "ok", "cached_queries": cached, "papers_indexed": len(PAPERS)}


@app.get("/api/search")
def search(q: str = Query(..., min_length=2), n: int = Query(150, ge=1),
           refresh: bool = False):
    try:
        result = pipeline.run(q.strip(), min(n, MAX_N), refresh=refresh)
    except Exception as err:
        raise HTTPException(status_code=503,
                            detail=f"Could not fetch papers (offline and no cache?): {err}")
    _index(result)
    return result


@app.get("/api/paper/{paper_id:path}")
def paper(paper_id: str):
    p = PAPERS.get(paper_id)
    if p is None:
        raise HTTPException(status_code=404,
                            detail="Paper not found. Run /api/search for its topic first.")
    return p
