// Mirrors the JSON returned by GET /api/search (backend/app/pipeline.py).

export interface Paper {
  id: string;
  title: string;
  abstract: string;
  authors: string[];
  year: number | null;
  link: string;
  methods: string[];
  datasets: string[];
  accuracy: number | null;
  problem: string | null;
  contribution: string | null;
  summary: string;
  cluster: number;
}

export interface Cluster {
  id: number;
  label: string;
  terms: string[];
  size: number;
  paper_ids: string[];
}

export interface Gap {
  method: string;
  dataset: string;
  method_freq: number;
  dataset_freq: number;
  score: number;
}

export interface Gaps {
  methods: string[];
  datasets: string[];
  matrix: number[][];
  list: Gap[];
}

export type NodeType = "method" | "dataset" | "cluster";

export interface GraphNode {
  id: string;
  label: string;
  type: NodeType;
  size: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  weight: number;
}

export interface NameCount {
  name: string;
  count: number;
}

export interface Stats {
  counts: {
    papers: number;
    clusters: number;
    unique_methods: number;
    unique_datasets: number;
    papers_with_accuracy: number;
    gaps: number;
    graph_nodes: number;
    graph_edges: number;
  };
  mean_reported_accuracy: number | null;
  top_methods: NameCount[];
  top_datasets: NameCount[];
  papers_per_year: Record<string, number>;
}

export type Source = "arxiv" | "cache" | "cache-offline";

export interface SearchResult {
  topic: string;
  fetched_at: string;
  source: Source;
  papers: Paper[];
  clusters: Cluster[];
  silhouette: number | null;
  gaps: Gaps;
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  stats: Stats;
}

export interface Filters {
  text: string;
  cluster: number | null;
  method: string | null;
  dataset: string | null;
}

export const EMPTY_FILTERS: Filters = { text: "", cluster: null, method: null, dataset: null };

/** "99.96%" or "40%"; never rounds 99.96 up to 100. "—" when the paper reports none. */
export function formatAccuracy(acc: number | null): string {
  return acc === null ? "—" : `${Number(acc.toFixed(2))}%`;
}
