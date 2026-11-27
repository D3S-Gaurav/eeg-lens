# EEG-Lens frontend: required UI details

The backend already provides everything below (`GET /api/search?q=&n=&refresh=`).

| UI requirement | API field / call |
|---|---|
| Small source label next to the result count: `arxiv` / `cache` / `offline cache` | `source` (`"arxiv"`, `"cache"`, `"cache-offline"` → show "offline cache") |
| Overview strip: silhouette in a monospace font with a small note "low = topics overlap". Not a headline stat. | `silhouette` (number or null) |
| Accuracy shows "—" when null | `papers[].accuracy` (float or null) |
| Overview: "27 of 150 papers report accuracy" style text, not just the mean | `stats.counts.papers_with_accuracy`, `stats.counts.papers`, optional `stats.mean_reported_accuracy` |
| Gaps tab: one line above the list: "Gap = not found together in these abstracts, not proof it's untried." | `gaps.list`, `gaps.matrix`, `gaps.methods`, `gaps.datasets` |
| "Refresh from arXiv" button | same search with `&refresh=true` (bypasses cache, about 5–10 s) |
