import type { SearchResult } from "./types";

export const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");

export class ApiError extends Error {}

export async function searchPapers(
  q: string,
  n: number,
  refresh: boolean,
  signal?: AbortSignal,
): Promise<SearchResult> {
  const params = new URLSearchParams({ q, n: String(n), refresh: String(refresh) });
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/search?${params}`, { signal });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(
      `Can't reach the EEG-Lens API at ${API_BASE}. Start the backend from eeg-lens/backend ` +
        `with "uvicorn app.main:app --port 8000", then search again.`,
    );
  }
  if (!res.ok) {
    let detail = `The API answered with status ${res.status}.`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") detail = body.detail;
    } catch {
      /* body was not JSON; keep the status message */
    }
    throw new ApiError(detail);
  }
  return (await res.json()) as SearchResult;
}
