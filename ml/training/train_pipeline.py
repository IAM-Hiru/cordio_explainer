"""End-to-end training, cross-validation, calibration, evaluation, and SHAP artifact export."""

from __future__ import annotations

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.kernel_approximation import Nystroem
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_validate
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC
from xgboost import XGBClassifier

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ml.datasets.metadata import PRIMARY_DATASET_INFO, SECONDARY_DATASET_INFO
from ml.evaluation.metrics import compute_composite_clinical_score, evaluate_classifier
from ml.explainability.shap_engine import CardioShapEngine
from ml.preprocessing.cleaner import (
    CardioFeatureEngineer,
    clean_cardio_dataframe,
    compute_eda_summary,
    load_cardio_csv,
)
from ml.preprocessing.splitter import create_stratified_splits

DEFAULT_DATASET_PATH = ROOT_DIR / "ml" / "datasets" / "cardio_train.csv"
UCI_DATASET_PATH = ROOT_DIR / "ml" / "datasets" / "heart_disease_uci.csv"
SAVED_MODELS_DIR = ROOT_DIR / "ml" / "saved_models"
PLOTS_DIR = SAVED_MODELS_DIR / "plots"


def build_candidate_pipelines(random_state: int = 42) -> dict[str, Pipeline]:
    """Construct the 4 required ML pipelines with zero data leakage."""
    return {
        "Logistic Regression": Pipeline(
            [
                ("features", CardioFeatureEngineer()),
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                ("clf", LogisticRegression(max_iter=1000, C=1.0, random_state=random_state)),
            ]
        ),
        "Random Forest": Pipeline(
            [
                ("features", CardioFeatureEngineer()),
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=250,
                        max_depth=12,
                        min_samples_leaf=5,
                        random_state=random_state,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
        "XGBoost": Pipeline(
            [
                ("features", CardioFeatureEngineer()),
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "clf",
                    XGBClassifier(
                        n_estimators=300,
                        max_depth=4,
                        learning_rate=0.05,
                        subsample=0.85,
                        colsample_bytree=0.85,
                        eval_metric="logloss",
                        random_state=random_state,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
        "Support Vector Machine": Pipeline(
            [
                ("features", CardioFeatureEngineer()),
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                ("nystroem", Nystroem(kernel="rbf", n_components=250, random_state=random_state)),
                (
                    "clf",
                    CalibratedClassifierCV(
                        LinearSVC(C=1.0, max_iter=3000, random_state=random_state),
                        cv=3,
                        method="sigmoid",
                    ),
                ),
            ]
        ),
    }


def summarize_uci_secondary_dataset(path: Path = UCI_DATASET_PATH) -> dict[str, Any]:
    """Read and summarize the secondary UCI Heart Disease Cleveland dataset."""
    if not path.exists():
        return {"available": False}
    cols = [
        "age", "sex", "cp", "trestbps", "chol", "fbs", "restecg",
        "thalach", "exang", "oldpeak", "slope", "ca", "thal", "num",
    ]
    df = pd.read_csv(path, names=cols, na_values="?")
    df["target_binary"] = (pd.to_numeric(df["num"], errors="coerce") > 0).astype(int)
    return {
        "available": True,
        "records": int(len(df)),
        "columns": cols,
        "missing_values": int(df.isna().sum().sum()),
        "positive_rate_pct": round(100.0 * float(df["target_binary"].mean()), 2),
        "mean_age_years": round(float(df["age"].mean()), 1),
        "info": SECONDARY_DATASET_INFO,
    }


def run_training_pipeline(
    dataset_path: Path = DEFAULT_DATASET_PATH,
    output_dir: Path = SAVED_MODELS_DIR,
    random_state: int = 42,
) -> dict[str, Any]:
    """Run full cleaning, splitting, CV, training, calibration check, testing, and SHAP export."""
    output_dir.mkdir(parents=True, exist_ok=True)
    plots_dir = output_dir / "plots"
    plots_dir.mkdir(parents=True, exist_ok=True)

    print(f"[1/6] Loading primary dataset from {dataset_path}...")
    raw_df, schema_info = load_cardio_csv(dataset_path)
    cleaned_df, cleaning_report = clean_cardio_dataframe(raw_df, require_target=True)
    print(
        f"      Raw rows: {cleaning_report['raw_rows']} -> Cleaned rows: {cleaning_report['cleaned_rows']} "
        f"(Duplicates removed: {cleaning_report['duplicate_rows_removed']}, "
        f"Invalid BP removed: {cleaning_report['invalid_bp_rows_removed']}, "
        f"Other outliers: {cleaning_report['anthropometric_outliers_removed']})"
    )

    print("[2/6] Computing Exploratory Data Analysis summary...")
    eda_summary = compute_eda_summary(cleaned_df, cleaning_report, schema_info=schema_info)

    print("[3/6] Creating stratified 70/15/15 train/validation/test splits...")
    splits = create_stratified_splits(cleaned_df, test_size=0.15, val_size=0.15, random_state=random_state)
    print(
        f"      Train: {splits.metadata['train']['total']}, "
        f"Val: {splits.metadata['validation']['total']}, "
        f"Test (untouched): {splits.metadata['test']['total']}"
    )

    candidates = build_candidate_pipelines(random_state=random_state)
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=random_state)
    scoring = {
        "accuracy": "accuracy",
        "precision": "precision",
        "recall": "recall",
        "f1": "f1",
        "roc_auc": "roc_auc",
    }

    print("[4/6] Running 5-fold cross-validation on training split & fitting models...")
    model_results: dict[str, Any] = {}
    fitted_models: dict[str, Pipeline] = {}

    for name, pipeline in candidates.items():
        t0 = time.perf_counter()
        cv_out = cross_validate(
            pipeline,
            splits.X_train,
            splits.y_train,
            cv=cv,
            scoring=scoring,
            n_jobs=-1,
        )
        pipeline.fit(splits.X_train, splits.y_train)
        fit_seconds = round(time.perf_counter() - t0, 2)

        val_metrics = evaluate_classifier(pipeline, splits.X_val, splits.y_val)
        val_composite = compute_composite_clinical_score(val_metrics)

        cv_summary = {
            metric: {
                "mean": round(float(np.mean(cv_out[f"test_{metric}"])), 4),
                "std": round(float(np.std(cv_out[f"test_{metric}"])), 4),
            }
            for metric in scoring
        }

        fitted_models[name] = pipeline
        model_results[name] = {
            "name": name,
            "train_time_seconds": fit_seconds,
            "cv_metrics": cv_summary,
            "validation_metrics": val_metrics,
            "validation_composite_score": val_composite,
        }
        print(
            f"      {name:24s} | CV AUC: {cv_summary['roc_auc']['mean']:.4f} | "
            f"Val Acc: {val_metrics['accuracy']:.4f} | Val F1: {val_metrics['f1_score']:.4f} | "
            f"Val Composite: {val_composite:.4f} ({fit_seconds}s)"
        )

    # Select best model strictly on validation composite score (not accuracy alone, never test set)
    best_model_name = max(
        model_results.keys(),
        key=lambda m: model_results[m]["validation_composite_score"],
    )
    best_pipeline = fitted_models[best_model_name]
    print(f"      Selected best model (by validation composite score): {best_model_name}")

    # Evaluate ALL 4 models once on the untouched holdout test set
    print("[5/6] Evaluating all models on untouched holdout test split...")
    for name, pipeline in fitted_models.items():
        test_metrics = evaluate_classifier(pipeline, splits.X_test, splits.y_test)
        model_results[name]["test_metrics"] = test_metrics
        model_results[name]["test_composite_score"] = compute_composite_clinical_score(test_metrics)
        print(
            f"      [TEST] {name:24s} | Acc: {test_metrics['accuracy']:.4f} | "
            f"Prec: {test_metrics['precision']:.4f} | Rec: {test_metrics['recall']:.4f} | "
            f"F1: {test_metrics['f1_score']:.4f} | AUC: {test_metrics['roc_auc']:.4f} | "
            f"Brier: {test_metrics['brier_score']:.4f} | ECE: {test_metrics['ece']:.4f}"
        )

    best_test_metrics = model_results[best_model_name]["test_metrics"]
    is_calibrated = bool(
        best_test_metrics["ece"] <= 0.035 and best_test_metrics["brier_score"] <= 0.21
    )

    print("[6/6] Computing global SHAP explainability & saving model artifacts...")
    shap_background = splits.X_train.sample(n=min(250, len(splits.X_train)), random_state=random_state)
    shap_engine = CardioShapEngine(best_pipeline, shap_background)
    global_shap = shap_engine.compute_global_summary(
        splits.X_val,
        plots_dir=plots_dir,
        max_samples=800,
    )

    joblib.dump(best_pipeline, output_dir / "best_model.joblib")
    joblib.dump(shap_background, output_dir / "shap_background.joblib")

    report = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_info": PRIMARY_DATASET_INFO,
        "secondary_dataset": summarize_uci_secondary_dataset(),
        "splits": splits.metadata,
        "eda": eda_summary,
        "selected_model": {
            "name": best_model_name,
            "selection_criterion": "Composite clinical score on validation set (0.45*ROC-AUC + 0.30*F1 + 0.25*Recall)",
            "is_probability_calibrated": is_calibrated,
            "calibration_note": (
                f"Calibrated probability check passed (Test Brier={best_test_metrics['brier_score']}, "
                f"ECE={best_test_metrics['ece']})."
                if is_calibrated
                else "Probability estimates showed elevated calibration error; interpret class prediction primarily."
            ),
            "test_metrics": best_test_metrics,
        },
        "models": model_results,
        "global_shap": global_shap,
    }

    with open(output_dir / "model_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print(f"Done! Artifacts saved to {output_dir}")
    return report


if __name__ == "__main__":
    run_training_pipeline()
