"""Rule-based extraction of datasets, methods, accuracy, problem and contribution."""
import re

# canonical name -> aliases (case-insensitive; '-' and ' ' are interchangeable)
DATASETS = {
    "SEED-VII": ["seed-vii", "seed vii"],
    "SEED-IV": ["seed-iv", "seed iv", "seed4"],
    "SEED-V": ["seed-v", "seed v"],
    "FACED": ["faced"],
    "THU-EP": ["thu-ep"],
    "SEED": ["seed"],
    "DEAP": ["deap"],
    "DREAMER": ["dreamer"],
    "AMIGOS": ["amigos"],
    "MAHNOB-HCI": ["mahnob-hci", "mahnob"],
    "ASCERTAIN": ["ascertain"],
    "MPED": ["mped"],
    "K-EmoCon": ["k-emocon"],
    "WESAD": ["wesad"],
    "DECAF": ["decaf"],
    "RAVDESS": ["ravdess"],
    "CREMA-D": ["crema-d"],
    "IEMOCAP": ["iemocap"],
    "MELD": ["meld"],
    "EmoDB": ["emodb", "emo-db", "berlin emotional speech"],
    "SAVEE": ["savee"],
    "TESS": ["tess"],
    "AffectNet": ["affectnet"],
    "FER2013": ["fer2013", "fer-2013"],
    "TUH EEG": ["tuh eeg", "tuh", "tueg", "tuab", "tusz", "temple university hospital"],
    "CHB-MIT": ["chb-mit"],
    "Sleep-EDF": ["sleep-edf", "sleepedf"],
    "SHHS": ["shhs"],
    "BCI Competition IV": ["bci competition iv", "bci iv 2a", "bciciv", "bci competition"],
    "PhysioNet": ["physionet"],
    "MOABB": ["moabb"],
    "ADNI": ["adni"],
    "ImageNet": ["imagenet"],
    "CIFAR-100": ["cifar-100"],
    "CIFAR-10": ["cifar-10"],
    "Fashion-MNIST": ["fashion-mnist"],
    "MNIST": ["mnist"],
    "COCO": ["coco", "ms-coco", "mscoco"],
    "Pascal VOC": ["pascal voc"],
    "Cityscapes": ["cityscapes"],
    "UCF101": ["ucf101", "ucf-101"],
    "Kinetics": ["kinetics-400", "kinetics"],
    "LibriSpeech": ["librispeech"],
    "IMDB": ["imdb"],
    "SQuAD": ["squad"],
}
# short names that are also ordinary English words: only accept them in UPPER CASE
CASE_SENSITIVE = {"SEED", "SEED-IV", "SEED-V", "SEED-VII", "FACED", "DEAP", "COCO", "TESS", "DECAF", "MELD",
                  "DREAMER", "AMIGOS", "ASCERTAIN", "Kinetics"}

METHODS = {
    "Bi-LSTM": ["bi-lstm", "bilstm", "blstm", "bidirectional lstm",
                "bidirectional long short-term memory"],
    "LSTM": ["lstm", "long short-term memory"],
    "GRU": ["gru", "gated recurrent unit"],
    "RNN": ["rnn", "recurrent neural network"],
    "EEGNet": ["eegnet"],
    "GCN/GNN": ["gcn", "gnn", "dgcnn", "graph convolutional network", "graph neural network",
                "graph attention network", "graph convolution"],
    "Capsule Network": ["capsule network", "capsnet", "capsule"],
    "CNN": ["cnn", "convolutional neural network", "convnet", "convolutional network",
            "convolutional", "3d-cnn", "2d-cnn", "1d-cnn"],
    "ResNet": ["resnet"],
    "Transformer": ["transformer", "vision transformer"],
    "Attention": ["self-attention", "multi-head attention", "attention mechanism", "attention"],
    "SVM": ["svm", "support vector machine", "support vector"],
    "Random Forest": ["random forest"],
    "Decision Tree": ["decision tree"],
    "KNN": ["knn", "k-nn", "k-nearest neighbor", "k-nearest neighbour", "nearest neighbor"],
    "XGBoost": ["xgboost"],
    "Gradient Boosting": ["gradient boosting", "lightgbm", "catboost", "adaboost"],
    "Logistic Regression": ["logistic regression"],
    "Naive Bayes": ["naive bayes", "naïve bayes"],
    "LDA": ["linear discriminant analysis"],
    "MLP": ["mlp", "multilayer perceptron", "multi-layer perceptron"],
    "Autoencoder": ["variational autoencoder", "autoencoder", "auto-encoder", "vae"],
    "GAN": ["gan", "generative adversarial network"],
    "Deep Belief Network": ["deep belief network", "dbn"],
    "Spiking Neural Network": ["spiking neural network", "snn"],
    "Transfer Learning": ["transfer learning", "fine-tuning", "fine-tuned", "pre-trained model"],
    "Domain Adaptation": ["domain adaptation", "domain generalization", "domain adversarial"],
    "Contrastive Learning": ["contrastive learning", "contrastive", "self-supervised"],
    "Federated Learning": ["federated learning"],
    "Ensemble Learning": ["ensemble"],
    "Reinforcement Learning": ["reinforcement learning"],
    "Fuzzy Logic": ["fuzzy"],
    "Wavelet Transform": ["wavelet", "dwt"],
    "PCA": ["pca", "principal component analysis"],
    "ICA": ["ica", "independent component analysis"],
}


def _alias_pattern(alias: str) -> str:
    parts = [re.escape(p) for p in re.split(r"[\s\-]+", alias)]
    body = r"[\s\-]?".join(parts)
    return r"(?<![A-Za-z0-9])" + body + r"(?:e?s)?(?![A-Za-z0-9])"


def _compile(table, case_sensitive=()):
    items = []
    for canon, aliases in table.items():
        for a in aliases:
            if canon in case_sensitive:
                # accept the alias written in upper case or exactly as the canonical name
                rx = re.compile(_alias_pattern(a.upper()) + "|" + _alias_pattern(canon))
            else:
                rx = re.compile(_alias_pattern(a), re.IGNORECASE)
            items.append((len(a), canon, rx))
    items.sort(key=lambda t: -t[0])  # longest alias first ("SEED-IV" before "SEED")
    return [(canon, rx) for _, canon, rx in items]


_DATASET_RX = _compile(DATASETS, CASE_SENSITIVE)
_METHOD_RX = _compile(METHODS)


def _match_dict(text: str, compiled) -> list:
    """Return canonical names found; matched spans are blanked so shorter aliases don't re-match."""
    found = []
    for canon, rx in compiled:
        if rx.search(text):
            if canon not in found:
                found.append(canon)
            text = rx.sub(lambda m: " " * len(m.group(0)), text)
    return found


# Capitalised tokens that show up near "dataset" but are not dataset names.
_ACRONYM_STOP = {
    "EEG", "ECG", "EMG", "EOG", "GSR", "BCI", "HCI", "MRI", "FMRI", "PSD", "DE", "AI", "ML", "DL",
    "GPU", "CPU", "API", "RGB", "SOTA", "AUC", "ROC", "URL", "LOSO", "LOOCV", "CV", "FFT", "STFT",
    "HR", "BVP", "PPG", "IMU", "NLP", "SNR", "MSE", "RMSE", "MAE", "IID", "OOD", "SSL", "NAS",
    "ERP", "SSVEP", "MI", "TL", "SER", "FER", "ASD", "ADHD", "PD", "AD", "MCI", "DNN", "ANN",
    "TCN", "DCNN", "VR", "AR", "II", "III", "IV", "EEGS", "DEAP-", "PSDS", "DES", "ECGS",
    "CNNS", "LLM", "LLMS", "SAM", "VAD", "ASR", "BCIS", "MEG", "FNIRS", "NIRS", "HRV", "EDA",
    "MDD", "MAD", "IDEAL", "BETA", "SOTA", "IEEE", "SJTU", "MIT", "UCI", "ACM", "MER",
}
# "(ACRONYM)" in a sentence about a model/framework is the paper's own model, not a dataset
_MODEL_CUE_RX = re.compile(
    r"\b(propos\w*|named|called|termed|dubbed|introduc\w*|present\w*|framework|model|"
    r"system|network|method|architecture|module|algorithm)\b", re.I)
_PAREN_ACR_RX = re.compile(r"\(([A-Z][A-Za-z0-9\-+]*)\)(?!\s*(?:datasets?|databases?|corpus))")


# "we propose EGDA, a framework ..." (no parentheses)
_INTRO_ACR_RX = re.compile(
    r"\b(?:propose[sd]?|introduce[sd]?|present[s]?|named|called|termed|dubbed)\s+"
    r"(?:a\s+|an\s+|the\s+)?([A-Z][A-Za-z0-9\-+]*[A-Z0-9+])\b")


def _own_model_names(text: str) -> set:
    names = set(_INTRO_ACR_RX.findall(text))
    for s in split_sentences(text):
        if _MODEL_CUE_RX.search(s):
            names |= set(_PAREN_ACR_RX.findall(s))
    return names
_ACRONYM_RX = re.compile(r"^[A-Z][A-Za-z0-9\-+]*[A-Z0-9+]$")
_DATA_WORD_RX = re.compile(r"^(datasets?|databases?|corpus|corpora)$", re.I)
_METHOD_NAMES_UP = {m.upper() for m in METHODS} | {
    a.upper() for aliases in METHODS.values() for a in aliases}


def _regex_datasets(text: str) -> list:
    """Capitalised acronyms within 5 words of dataset/database/corpus."""
    words = re.findall(r"[A-Za-z0-9\-+]+", text)
    found = []
    for i, w in enumerate(words):
        if not _DATA_WORD_RX.match(w):
            continue
        for cand in words[max(0, i - 5): i + 6]:
            cand = cand.strip("-+")
            up = cand.upper()
            if (len(cand) >= 3 and _ACRONYM_RX.match(cand)
                    and sum(c.isupper() for c in cand) >= 3
                    and up not in _ACRONYM_STOP and up not in _METHOD_NAMES_UP
                    and up.rstrip("S") not in _METHOD_NAMES_UP
                    and cand not in found):
                found.append(cand)
    return found


def extract_datasets(text: str, title: str = "") -> list:
    found = _match_dict(text, _DATASET_RX)
    known = {c.upper().replace("-", "").replace(" ", "") for c in DATASETS}
    known |= {a.upper().replace("-", "").replace(" ", "") for al in DATASETS.values() for a in al}
    # the paper's own model names: acronyms in the title or right after "we propose ..."
    own = set(re.findall(r"[A-Za-z0-9\-+]+", title)) | _own_model_names(text)
    for cand in _regex_datasets(text):
        key = cand.upper().replace("-", "")
        if key in known or cand in own:
            continue  # covered by the dictionary, or it is the proposed model
        if cand not in found:
            found.append(cand)
    return found


def extract_methods(text: str) -> list:
    return _match_dict(text, _METHOD_RX)


# "91.2%", "95.08/6.42%" or "95.1 ± 2.3%" (mean/std: keep the mean)
_PCT_RX = re.compile(r"(\d{1,3}(?:\.\d+)?)(?:\s*(?:/|±|\+/-)\s*\d{1,3}(?:\.\d+)?)?\s?%")
_GAIN_AFTER_RX = re.compile(r"^\W{0,3}(\w+\W+){0,1}(improv\w*|gains?|increase\w*|higher|"
                            r"better|boost\w*|enhance\w*|reduction|lower)\b", re.I)
_METRIC_RX = re.compile(r"\b(acc|accuracy|accuracies|f1|f1-score|f-score|f-measure)\b", re.I)
_GAIN_RX = re.compile(r"\b(improv\w*|gains?|increase\w*|boost\w*|margin|enhance\w*|"
                      r"surpass\w*|outperform\w*|by|drops?|reduc\w*)\b", re.I)


def extract_accuracy(text: str):
    """Max percentage that appears near an accuracy/F1 keyword, else None."""
    best = None
    for m in _PCT_RX.finditer(text):
        val = float(m.group(1))
        if not 0 < val <= 100:
            continue
        window = text[max(0, m.start() - 100): m.end() + 40]
        if (_GAIN_RX.search(text[max(0, m.start() - 45): m.start()])
                or _GAIN_AFTER_RX.search(text[m.end(): m.end() + 30])):
            continue  # "improved by 3.2%", "accuracy gains of 2.7%": a margin, not an accuracy
        if _METRIC_RX.search(window):
            best = val if best is None else max(best, val)
    return best


_SENT_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9(\[])")


def split_sentences(text: str) -> list:
    text = " ".join(text.split())
    return [s.strip() for s in _SENT_SPLIT.split(text) if len(s.strip()) > 20]


_PROBLEM_CUES = re.compile(
    r"\b(challeng\w*|problem\w*|limit\w*|however|address\w*|difficult\w*|issue\w*|"
    r"lack\w*|remain\w*|suffer\w*|hinder\w*|struggl\w*)\b", re.I)
_CONTRIB_CUES = re.compile(
    r"\b(we propose|we present|we introduce|we develop|this paper|this work|in this work|"
    r"in this paper|this study|in this study|here we)\b", re.I)


def extract_problem(sentences: list):
    if not sentences:
        return None
    best_i, best_score = 0, 0
    for i, s in enumerate(sentences):
        score = len(_PROBLEM_CUES.findall(s))
        if score > best_score:
            best_i, best_score = i, score
    return sentences[best_i]


def extract_contribution(sentences: list):
    for s in sentences:
        if _CONTRIB_CUES.search(s):
            return s
    return None


def extract_all(paper: dict) -> dict:
    abstract = paper.get("abstract", "")
    text = f"{paper.get('title', '')}. {abstract}"
    sents = split_sentences(abstract)
    return {
        "methods": extract_methods(text),
        "datasets": extract_datasets(text, paper.get("title", "")),
        "accuracy": extract_accuracy(abstract),
        "problem": extract_problem(sents),
        "contribution": extract_contribution(sents),
    }
