"""Model artifact, calibration, and SHAP explanation tests."""

import base64
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ml.explainability.shap_engine import CardioShapEngine
from ml.preprocessing.cleaner import RAW_FEATURE_COLUMNS

SAVED_DIR = ROOT_DIR / "ml" / "saved_models"


def test_saved_model_artifacts_and_honest_metrics():
    assert (SAVED_DIR / "best_model.joblib").exists()
    assert (SAVED_DIR / "shap_background.joblib").exists()
    assert (SAVED_DIR / "model_report.json").exists()
    assert (SAVED_DIR / "plots" / "shap_global_bar.png").exists()
    assert (SAVED_DIR / "plots" / "shap_global_summary.png").exists()

    with open(SAVED_DIR / "model_report.json", "r", encoding="utf-8") as f:
        report = json.load(f)

    assert len(report["models"]) == 4
    for expected_model in ["Logistic Regression", "Random Forest", "XGBoost", "Support Vector Machine"]:
        assert expected_model in report["models"]
        tm = report["models"][expected_model]["test_metrics"]
        assert 0.5 < tm["accuracy"] < 0.99
        assert 0.5 < tm["roc_auc"] < 0.99
        assert tm["confusion_matrix"]["tp"] + tm["confusion_matrix"]["tn"] > 0

    assert report["splits"]["test"]["total"] > 1000
    assert len(report["global_shap"]["global_importance"]) == 14


def test_model_prediction_and_shap_explainability_consistency():
    pipeline = joblib.load(SAVED_DIR / "best_model.joblib")
    bg_df = joblib.load(SAVED_DIR / "shap_background.joblib")
    engine = CardioShapEngine(pipeline, bg_df)

    sample = {
        "age": 22000,
        "gender": 2,
        "height": 172,
        "weight": 90.0,
        "ap_hi": 160,
        "ap_lo": 95,
        "cholesterol": 3,
        "gluc": 2,
        "smoke": 1,
        "alco": 0,
        "active": 0,
    }
    df = pd.DataFrame([sample], columns=RAW_FEATURE_COLUMNS)
    pred_class = int(pipeline.predict(df)[0])
    prob = float(pipeline.predict_proba(df)[0, 1])
    assert pred_class in (0, 1)
    assert 0.0 <= prob <= 1.0

    exp = engine.explain_single(sample)
    assert len(exp["contributions"]) == 14
    shap_sum = sum(c["shap_value"] for c in exp["contributions"])
    assert np.isclose(exp["base_value"] + shap_sum, exp["model_output_value"], atol=1e-2)
    assert "not establish medical causation" in exp["plain_language_summary"]

    png_bytes = base64.b64decode(exp["waterfall_plot_base64"])
    assert png_bytes.startswith(b"\x89PNG")
