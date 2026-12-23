"""Genuine evaluation metrics, ROC curves, confusion matrices, and calibration checks."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.calibration import calibration_curve
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)


def evaluate_classifier(
    model: Any,
    X: Any,
    y: Any,
    n_roc_points: int = 80,
) -> dict[str, Any]:
    """Compute genuine classification, discrimination, and calibration metrics."""
    y_true = np.asarray(y, dtype=int)
    y_pred = np.asarray(model.predict(X), dtype=int)
    y_prob = np.asarray(model.predict_proba(X)[:, 1], dtype=float)

    acc = float(accuracy_score(y_true, y_pred))
    prec = float(precision_score(y_true, y_pred, zero_division=0))
    rec = float(recall_score(y_true, y_pred, zero_division=0))
    f1 = float(f1_score(y_true, y_pred, zero_division=0))
    auc = float(roc_auc_score(y_true, y_prob))
    brier = float(brier_score_loss(y_true, y_prob))

    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = [int(v) for v in cm.ravel()]

    # Downsample ROC curve to a clean list of points for UI plotting
    fpr, tpr, _ = roc_curve(y_true, y_prob)
    if len(fpr) > n_roc_points:
        indices = np.linspace(0, len(fpr) - 1, n_roc_points, dtype=int)
        fpr = fpr[indices]
        tpr = tpr[indices]
    roc_points = [
        {"fpr": round(float(f), 4), "tpr": round(float(t), 4)}
        for f, t in zip(fpr, tpr)
    ]

    # Calibration / reliability curve (10 quantile bins)
    prob_true, prob_pred = calibration_curve(y_true, y_prob, n_bins=10, strategy="quantile")
    ece = float(np.mean(np.abs(prob_true - prob_pred)))
    calibration_points = [
        {
            "mean_predicted_prob": round(float(pp), 4),
            "fraction_of_positives": round(float(pt), 4),
        }
        for pt, pp in zip(prob_true, prob_pred)
    ]

    return {
        "accuracy": round(acc, 4),
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1_score": round(f1, 4),
        "roc_auc": round(auc, 4),
        "brier_score": round(brier, 4),
        "ece": round(ece, 4),
        "confusion_matrix": {
            "tn": tn,
            "fp": fp,
            "fn": fn,
            "tp": tp,
            "matrix": [[tn, fp], [fn, tp]],
        },
        "roc_curve": roc_points,
        "calibration_curve": calibration_points,
    }


def compute_composite_clinical_score(metrics: dict[str, Any]) -> float:
    """Rank models using ROC-AUC, F1, and Recall rather than accuracy alone."""
    return round(
        0.45 * float(metrics["roc_auc"])
        + 0.30 * float(metrics["f1_score"])
        + 0.25 * float(metrics["recall"]),
        4,
    )
