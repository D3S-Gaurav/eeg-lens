import type { ReactNode } from "react";

// The backend returns canonical names; these aliases let us find them in the raw abstract.
// Kept in step with backend/app/extract.py (the common aliases only).
const METHOD_ALIASES: Record<string, string[]> = {
  "Bi-LSTM": ["bilstm", "blstm", "bidirectional lstm", "bidirectional long short-term memory"],
  LSTM: ["long short-term memory"],
  GRU: ["gated recurrent unit"],
  RNN: ["recurrent neural network"],
  "GCN/GNN": ["gcn", "gnn", "dgcnn", "graph convolutional network", "graph neural network",
    "graph attention network", "graph convolution"],
  "Capsule Network": ["capsnet", "capsule"],
  CNN: ["convolutional neural network", "convnet", "convolutional network", "convolutional"],
  Transformer: ["vision transformer"],
  Attention: ["self-attention", "multi-head attention", "attention mechanism"],
  SVM: ["support vector machine", "support vector"],
  KNN: ["k-nn", "k-nearest neighbor", "k-nearest neighbour", "nearest neighbor"],
  "Gradient Boosting": ["lightgbm", "catboost", "adaboost"],
  MLP: ["multilayer perceptron", "multi-layer perceptron"],
  Autoencoder: ["auto-encoder", "variational autoencoder", "vae"],
  GAN: ["generative adversarial network"],
  "Deep Belief Network": ["dbn"],
  "Spiking Neural Network": ["snn"],
  "Transfer Learning": ["fine-tuning", "fine-tuned", "pre-trained model"],
  "Domain Adaptation": ["domain generalization", "domain adversarial"],
  "Contrastive Learning": ["contrastive", "self-supervised"],
  "Ensemble Learning": ["ensemble"],
  "Fuzzy Logic": ["fuzzy"],
  "Wavelet Transform": ["wavelet", "dwt"],
  PCA: ["principal component analysis"],
  ICA: ["independent component analysis"],
  LDA: ["linear discriminant analysis"],
};

const DATASET_ALIASES: Record<string, string[]> = {
  "MAHNOB-HCI": ["mahnob"],
  "SEED-IV": ["seed iv", "seed4"],
  "TUH EEG": ["tuh", "tueg", "tuab", "tusz", "temple university hospital"],
  "BCI Competition IV": ["bci competition", "bci iv 2a", "bciciv"],
  EmoDB: ["emo-db", "berlin emotional speech"],
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const aliasPattern = (alias: string) =>
  alias.split(/[\s-]+/).filter(Boolean).map(escapeRe).join("[\\s-]?");

function patterns(names: string[], aliases: Record<string, string[]>): string[] {
  const out: string[] = [];
  for (const name of names) {
    for (const part of name.split("/")) out.push(part);
    out.push(...(aliases[name] ?? []));
  }
  return [...new Set(out)].sort((a, b) => b.length - a.length).map(aliasPattern);
}

/** Wrap method and dataset mentions in <mark> elements. */
export function highlightTerms(text: string, methods: string[], datasets: string[]): ReactNode[] {
  const m = patterns(methods, METHOD_ALIASES);
  const d = patterns(datasets, DATASET_ALIASES);
  if (m.length + d.length === 0) return [text];

  const all = [...m, ...d].sort((a, b) => b.length - a.length).join("|");
  const re = new RegExp(`(?<![A-Za-z0-9])(?:${all})(?:e?s)?(?![A-Za-z0-9])`, "gi");
  const isMethod = m.length ? new RegExp(`^(?:${m.join("|")})(?:e?s)?$`, "i") : null;

  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(re)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    const kind = isMethod?.test(match[0]) ? "method" : "dataset";
    parts.push(
      <mark key={start} className={`hl hl-${kind}`} title={kind === "method" ? "Method" : "Dataset"}>
        {match[0]}
      </mark>,
    );
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
