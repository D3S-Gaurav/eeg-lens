# EEG-Lens

EEG-Lens mines research papers on a topic. Type a topic, and it fetches paper abstracts from arXiv. For each paper it extracts the problem, the methods, the datasets and the reported accuracy. It then groups similar papers into topics, summarises each abstract, finds method–dataset pairs that no paper in the set combines, and draws a knowledge graph.

It uses only lightweight classical NLP: rules, regular expressions, TF-IDF, k-means and TextRank. There is no LLM, transformer or model download, so a search runs in seconds on a laptop CPU.

## Stack

| Part | Tools |
|---|---|
| Backend | Python 3.13, FastAPI, feedparser, scikit-learn, networkx |
| Frontend | Vite, React, TypeScript, Recharts, react-force-graph-2d |

## Project layout

```
eeg-lens/
  backend/
    app/
      main.py       FastAPI app and routes
      fetch.py      arXiv fetch with a JSON file cache
      extract.py    rule-based extraction of methods, datasets, accuracy, problem, contribution
      cluster.py    TF-IDF or LSA, then k-means; k chosen by silhouette
      summarize.py  TextRank two-sentence summaries
      gaps.py       method x dataset gap finder
      graph.py      co-occurrence knowledge graph
      pipeline.py   runs every step and returns one JSON response
    data/cache/     raw arXiv results, one file per topic
    data/seed/      a full saved response for "EEG emotion recognition"
    requirements.txt
  frontend/
    src/            React app: overview, Papers, Topics, Gaps and Graph tabs
```

## Setup and run

You need Python 3.11 or newer and Node.js 20.19 or newer. The commands below are for Windows; on macOS or Linux, use `.venv/bin/python` instead.

**Backend** (http://localhost:8000):

```
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

**Frontend** (http://localhost:5173):

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and search for a topic. The frontend calls `http://localhost:8000` by default. To use a different backend address, copy `.env.example` to `.env` and set `VITE_API_URL`.

## API

| Endpoint | Returns |
|---|---|
| `GET /api/search?q=<topic>&n=150&refresh=false` | The full analysis for a topic. `n` is the number of papers (default 150, capped at 300). `refresh=true` skips the cache and fetches from arXiv again. |
| `GET /api/paper/{id}` | One processed paper, if a search has already loaded it. |
| `GET /api/health` | Server status and the list of cached topics. |

The response of `/api/search` contains `topic`, `fetched_at`, `source` (`arxiv`, `cache` or `cache-offline`), `papers`, `clusters`, `silhouette`, `gaps`, `graph` and `stats`.

## How each step works

1. **Fetch.** Queries the arXiv API for the exact phrase. If that finds fewer papers than requested, it adds results from a broader search that requires every word. Results are cached per topic in `data/cache/`. If arXiv can't be reached, the last cached result is used.
2. **Extract.**
   - **Methods** come from a dictionary of names and their aliases (CNN, LSTM, GCN/GNN, SVM, domain adaptation and others).
   - **Datasets** come from a dictionary of known names (DEAP, SEED, DREAMER and others), plus capitalised acronyms that appear within five words of "dataset", "database" or "corpus".
   - **Accuracy** is the largest percentage that appears near "accuracy" or "F1", skipping improvement margins such as "improved by 3%".
   - **Problem** is the sentence with the most challenge words; **contribution** is the first sentence containing "we propose" or a similar phrase.
3. **Cluster.** Builds TF-IDF vectors, ignoring generic research words and the words of the topic itself. Runs k-means for k = 4 to 10 and keeps the k with the best silhouette score. It does this twice, on the raw TF-IDF vectors and on a 100-dimension LSA version (TruncatedSVD), and keeps whichever scores higher. Each cluster is named by its three most distinctive terms.
4. **Summarise.** TextRank: builds a graph of sentences linked by TF-IDF similarity, ranks them with PageRank, and keeps the top two in their original order.
5. **Gaps.** Counts how often each of the 8 most frequent methods appears with each of the 8 most frequent datasets. A pair with a count of zero is a gap. Gaps are ranked by method frequency times dataset frequency.
6. **Graph.** Methods, datasets and topic clusters are nodes. An edge's weight is the number of papers that mention both ends. If there are more than 150 edges, edges with weight 1 are dropped.

## Limitations

- **Gaps are local.** A gap means the pair doesn't appear together in these abstracts. It is not proof that nobody has tried it.
- **Extraction is rule-based.** It misses datasets and methods that aren't in the dictionaries or near the word "dataset", and it can mistake a paper's own model name for a dataset. Its precision has not been measured.
- **Topics overlap.** Silhouette scores are low (about 0.02 for "EEG emotion recognition"), which is normal for TF-IDF on short abstracts.
- **Accuracy figures aren't comparable.** Abstracts report accuracy under different setups (same subjects or new subjects, different numbers of classes), so the mean in the overview is only a rough indication. Only 27 of the 150 seed papers state an accuracy.
- **Only abstracts are read**, not full papers.
