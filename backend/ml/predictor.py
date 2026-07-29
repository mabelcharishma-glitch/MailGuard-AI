"""Prediction + LIME explanation utilities."""
from __future__ import annotations
from typing import Dict, Any, List
import numpy as np

from lime.lime_text import LimeTextExplainer

from ml.preprocessing import preprocess
from ml.trainer import load_artifacts

_LABELS = ["ham", "spam"]
_explainer = LimeTextExplainer(class_names=_LABELS, bow=True, random_state=42)


def _pipeline_predict_proba(texts: List[str], model, vectorizer) -> np.ndarray:
    cleaned = [preprocess(t) for t in texts]
    X = vectorizer.transform(cleaned)
    if hasattr(model, "predict_proba"):
        return model.predict_proba(X)
    # Fallback (shouldn't be needed since LinearSVC is Calibrated)
    scores = model.decision_function(X)
    proba = 1 / (1 + np.exp(-scores))
    return np.column_stack([1 - proba, proba])


def predict(text: str, num_features: int = 8) -> Dict[str, Any]:
    """Predict spam/ham for a single text with LIME word attributions."""
    model, vectorizer, _ = load_artifacts()
    if model is None:
        raise RuntimeError("Model not trained yet")

    text = (text or "").strip()
    if not text:
        return {
            "label": "ham",
            "confidence": 0.5,
            "spam_probability": 0.5,
            "explanations": [],
            "note": "Empty input",
        }

    proba = _pipeline_predict_proba([text], model, vectorizer)[0]
    spam_prob = float(proba[1])
    label = "spam" if spam_prob >= 0.5 else "ham"
    confidence = float(max(proba))

    # LIME explanation - keep sample size low for latency
    explanations: List[Dict[str, Any]] = []
    try:
        exp = _explainer.explain_instance(
            text,
            classifier_fn=lambda txts: _pipeline_predict_proba(txts, model, vectorizer),
            num_features=num_features,
            num_samples=250,
            labels=[1],
        )
        for word, weight in exp.as_list(label=1):
            explanations.append({"word": word, "weight": float(weight)})
    except Exception as e:  # noqa: BLE001
        explanations = []

    return {
        "label": label,
        "confidence": confidence,
        "spam_probability": spam_prob,
        "explanations": explanations,
    }


def predict_batch(texts: List[str]) -> List[Dict[str, Any]]:
    """Fast batch prediction without LIME (for CSV upload)."""
    model, vectorizer, _ = load_artifacts()
    if model is None:
        raise RuntimeError("Model not trained yet")
    proba = _pipeline_predict_proba(list(texts), model, vectorizer)
    results = []
    for p in proba:
        spam_prob = float(p[1])
        results.append({
            "label": "spam" if spam_prob >= 0.5 else "ham",
            "spam_probability": spam_prob,
            "confidence": float(max(p)),
        })
    return results
