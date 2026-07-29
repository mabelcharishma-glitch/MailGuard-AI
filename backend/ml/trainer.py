"""Train and persist the spam classifiers (NB, LogReg, LinearSVC)."""
from __future__ import annotations
import os
import json
import joblib
from pathlib import Path
from typing import Dict, Any, List, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
)

from ml.preprocessing import preprocess_batch
from ml.dataset import get_seed_dataset

ARTIFACT_DIR = Path(__file__).parent.parent / "artifacts"
ARTIFACT_DIR.mkdir(exist_ok=True)
MODEL_PATH = ARTIFACT_DIR / "best_model.joblib"
VECTORIZER_PATH = ARTIFACT_DIR / "vectorizer.joblib"
METRICS_PATH = ARTIFACT_DIR / "metrics.json"


def _score(y_true, y_pred) -> Dict[str, float]:
    return {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, zero_division=0)),
        "f1": float(f1_score(y_true, y_pred, zero_division=0)),
        "confusion_matrix": confusion_matrix(y_true, y_pred).tolist(),
    }


def train_and_persist(texts: List[str] | None = None, labels: List[int] | None = None) -> Dict[str, Any]:
    """Train all three models, pick the best by F1, persist the best."""
    if texts is None or labels is None:
        texts, labels = get_seed_dataset()

    cleaned = preprocess_batch(texts)
    X_train_raw, X_test_raw, y_train, y_test = train_test_split(
        cleaned, labels, test_size=0.2, stratify=labels, random_state=42
    )

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=8000,
        min_df=1,
        max_df=0.95,
        sublinear_tf=True,
    )
    X_train = vectorizer.fit_transform(X_train_raw)
    X_test = vectorizer.transform(X_test_raw)

    models = {
        "naive_bayes": MultinomialNB(alpha=0.3),
        "logistic_regression": LogisticRegression(max_iter=1000, C=4.0, solver="liblinear"),
        "linear_svm": CalibratedClassifierCV(LinearSVC(C=1.0, max_iter=2000), cv=3),
    }

    results: Dict[str, Any] = {}
    best_name = None
    best_f1 = -1.0
    best_model = None
    disagreement_example = None

    predictions_per_model: Dict[str, np.ndarray] = {}

    for name, clf in models.items():
        clf.fit(X_train, y_train)
        y_pred = clf.predict(X_test)
        predictions_per_model[name] = y_pred
        metrics = _score(y_test, y_pred)
        results[name] = metrics
        if metrics["f1"] > best_f1:
            best_f1 = metrics["f1"]
            best_name = name
            best_model = clf

    # Find a disagreement example (one email the models labeled differently)
    nb_p = predictions_per_model["naive_bayes"]
    lr_p = predictions_per_model["logistic_regression"]
    svm_p = predictions_per_model["linear_svm"]
    for i in range(len(y_test)):
        if not (nb_p[i] == lr_p[i] == svm_p[i]):
            disagreement_example = {
                "text": X_test_raw[i][:400],
                "true_label": int(y_test[i]),
                "predictions": {
                    "naive_bayes": int(nb_p[i]),
                    "logistic_regression": int(lr_p[i]),
                    "linear_svm": int(svm_p[i]),
                },
            }
            break

    joblib.dump(best_model, MODEL_PATH)
    joblib.dump(vectorizer, VECTORIZER_PATH)

    payload = {
        "best_model": best_name,
        "models": results,
        "n_train": len(y_train),
        "n_test": len(y_test),
        "vocab_size": len(vectorizer.get_feature_names_out()),
        "disagreement_example": disagreement_example,
    }
    METRICS_PATH.write_text(json.dumps(payload, indent=2))
    return payload


def load_artifacts() -> Tuple[Any, Any, Dict[str, Any]]:
    if not MODEL_PATH.exists() or not VECTORIZER_PATH.exists() or not METRICS_PATH.exists():
        return None, None, {}
    model = joblib.load(MODEL_PATH)
    vec = joblib.load(VECTORIZER_PATH)
    metrics = json.loads(METRICS_PATH.read_text())
    return model, vec, metrics


def ensure_trained() -> Dict[str, Any]:
    model, vec, metrics = load_artifacts()
    if model is None:
        metrics = train_and_persist()
    return metrics
