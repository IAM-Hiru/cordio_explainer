"""Data loading, schema validation, outlier filtering, feature engineering, and EDA."""

from __future__ import annotations

import csv
import io
from pathlib import Path
from typing import Any, BinaryIO, Union

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin

RAW_FEATURE_COLUMNS = [
    "age",
    "gender",
    "height",
    "weight",
    "ap_hi",
    "ap_lo",
    "cholesterol",
    "gluc",
    "smoke",
    "alco",
    "active",
]
TARGET_COLUMN = "cardio"
OPTIONAL_ID_COLUMNS = ["id"]

ENGINEERED_FEATURE_COLUMNS = [
    "age_years",
    "gender_male",
    "height",
    "weight",
    "bmi",
    "ap_hi",
    "ap_lo",
    "pulse_pressure",
    "map_bp",
    "cholesterol",
    "gluc",
    "smoke",
    "alco",
    "active",
]

FEATURE_HUMAN_LABELS = {
    "age_years": "Age (years)",
    "gender_male": "Sex (Male vs Female)",
    "height": "Height (cm)",
    "weight": "Weight (kg)",
    "bmi": "Body Mass Index (BMI)",
    "ap_hi": "Systolic Blood Pressure (mmHg)",
    "ap_lo": "Diastolic Blood Pressure (mmHg)",
    "pulse_pressure": "Pulse Pressure (Systolic - Diastolic)",
    "map_bp": "Mean Arterial Pressure (mmHg)",
    "cholesterol": "Cholesterol Tier (1-3)",
    "gluc": "Glucose Tier (1-3)",
    "smoke": "Smoking Status",
    "alco": "Alcohol Consumption",
    "active": "Physical Activity",
}


class CardioFeatureEngineer(BaseEstimator, TransformerMixin):
    """Deterministic row-wise feature engineering strictly from the 11 dataset columns."""

    def fit(self, X: pd.DataFrame, y: Any = None) -> "CardioFeatureEngineer":
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        if not isinstance(X, pd.DataFrame):
            X = pd.DataFrame(X, columns=RAW_FEATURE_COLUMNS)

        df = X[RAW_FEATURE_COLUMNS].copy()
        height_m = df["height"].astype(float) / 100.0
        ap_hi = df["ap_hi"].astype(float)
        ap_lo = df["ap_lo"].astype(float)

        out = pd.DataFrame(
            {
                "age_years": df["age"].astype(float) / 365.25,
                "gender_male": (df["gender"].astype(float) == 2.0).astype(float),
                "height": df["height"].astype(float),
                "weight": df["weight"].astype(float),
                "bmi": df["weight"].astype(float) / np.square(np.clip(height_m, 0.5, 2.5)),
                "ap_hi": ap_hi,
                "ap_lo": ap_lo,
                "pulse_pressure": ap_hi - ap_lo,
                "map_bp": ap_lo + (ap_hi - ap_lo) / 3.0,
                "cholesterol": df["cholesterol"].astype(float),
                "gluc": df["gluc"].astype(float),
                "smoke": df["smoke"].astype(float),
                "alco": df["alco"].astype(float),
                "active": df["active"].astype(float),
            },
            index=df.index,
        )
        return out[ENGINEERED_FEATURE_COLUMNS]


def detect_delimiter(sample_text: str) -> str:
    """Auto-detect CSV delimiter among semicolon, comma, tab, and pipe."""
    try:
        dialect = csv.Sniffer().sniff(sample_text, delimiters=";,\t|")
        return dialect.delimiter
    except csv.Error:
        first_line = sample_text.splitlines()[0] if sample_text else ""
        counts = {d: first_line.count(d) for d in (";", ",", "\t", "|")}
        return max(counts, key=counts.get) if max(counts.values()) > 0 else ","


def load_cardio_csv(source: Union[str, Path, bytes, BinaryIO]) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Load CSV, auto-detect delimiter, validate schema and numeric types."""
    if isinstance(source, (str, Path)):
        raw_bytes = Path(source).read_bytes()
    elif isinstance(source, bytes):
        raw_bytes = source
    else:
        raw_bytes = source.read()

    text = raw_bytes.decode("utf-8-sig", errors="replace")
    sample = "\n".join(text.splitlines()[:10])
    delimiter = detect_delimiter(sample)

    df = pd.read_csv(io.StringIO(text), sep=delimiter)
    df.columns = [str(c).strip() for c in df.columns]

    detected_columns = list(df.columns)
    missing_required = [c for c in RAW_FEATURE_COLUMNS if c not in df.columns]
    has_target = TARGET_COLUMN in df.columns

    if missing_required:
        raise ValueError(
            f"Uploaded CSV is missing required dataset columns: {missing_required}. "
            f"Detected columns: {detected_columns}"
        )

    cols_to_validate = RAW_FEATURE_COLUMNS + ([TARGET_COLUMN] if has_target else [])
    invalid_type_cells = {}
    for col in cols_to_validate:
        before_na = int(df[col].isna().sum())
        df[col] = pd.to_numeric(df[col], errors="coerce")
        after_na = int(df[col].isna().sum())
        if after_na > before_na:
            invalid_type_cells[col] = after_na - before_na

    schema_info = {
        "detected_delimiter": delimiter,
        "detected_columns": detected_columns,
        "has_target_column": has_target,
        "invalid_type_coercions": invalid_type_cells,
    }
    return df, schema_info


def clean_cardio_dataframe(
    df: pd.DataFrame,
    require_target: bool = True,
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Clean missing values, duplicates, invalid blood pressure, and physiological outliers."""
    working = df.copy()
    raw_rows = int(len(working))

    target_cols = RAW_FEATURE_COLUMNS + ([TARGET_COLUMN] if require_target and TARGET_COLUMN in working.columns else [])
    missing_before = {col: int(working[col].isna().sum()) for col in target_cols}
    total_missing_cells = int(sum(missing_before.values()))

    # Drop rows where target is missing if target is required
    rows_dropped_missing_target = 0
    if require_target and TARGET_COLUMN in working.columns:
        valid_target = working[TARGET_COLUMN].isin([0, 1])
        rows_dropped_missing_target = int((~valid_target).sum())
        working = working.loc[valid_target].copy()

    # Impute missing feature values only if needed (median for continuous, mode for categorical/binary)
    categorical_cols = {"gender", "cholesterol", "gluc", "smoke", "alco", "active"}
    missing_features_imputed = 0
    for col in RAW_FEATURE_COLUMNS:
        n_miss = int(working[col].isna().sum())
        if n_miss > 0:
            missing_features_imputed += n_miss
            if col in categorical_cols:
                fill_val = float(working[col].mode().iloc[0]) if not working[col].mode().empty else 1.0
            else:
                fill_val = float(working[col].median()) if working[col].notna().any() else 0.0
            working[col] = working[col].fillna(fill_val)

    # Duplicate removal ignoring `id` column
    dedup_subset = RAW_FEATURE_COLUMNS + ([TARGET_COLUMN] if TARGET_COLUMN in working.columns else [])
    before_dedup = len(working)
    working = working.drop_duplicates(subset=dedup_subset, keep="first").copy()
    duplicate_rows_removed = int(before_dedup - len(working))

    # Blood pressure validation:
    # Physiologically plausible ranges: 60 <= ap_hi <= 260, 30 <= ap_lo <= 180, ap_hi > ap_lo
    bp_valid = (
        (working["ap_hi"] >= 60)
        & (working["ap_hi"] <= 260)
        & (working["ap_lo"] >= 30)
        & (working["ap_lo"] <= 180)
        & (working["ap_hi"] > working["ap_lo"])
        & ((working["ap_hi"] - working["ap_lo"]) >= 10)
    )
    invalid_bp_rows_removed = int((~bp_valid).sum())
    working = working.loc[bp_valid].copy()

    # Anthropometric & domain range validation:
    # Age > 0 (and reasonable 18..110 years -> ~6570..40150 days), height 100..250 cm, weight 30..250 kg
    anthro_valid = (
        (working["age"] >= 3650)
        & (working["age"] <= 43800)
        & (working["height"] >= 100)
        & (working["height"] <= 250)
        & (working["weight"] >= 30)
        & (working["weight"] <= 250)
        & (working["gender"].isin([1, 2]))
        & (working["cholesterol"].isin([1, 2, 3]))
        & (working["gluc"].isin([1, 2, 3]))
        & (working["smoke"].isin([0, 1]))
        & (working["alco"].isin([0, 1]))
        & (working["active"].isin([0, 1]))
    )
    anthropometric_outliers_removed = int((~anthro_valid).sum())
    working = working.loc[anthro_valid].reset_index(drop=True)

    # Ensure clean integer/float dtypes
    for int_col in ["age", "gender", "height", "ap_hi", "ap_lo", "cholesterol", "gluc", "smoke", "alco", "active"]:
        working[int_col] = working[int_col].round().astype(int)
    working["weight"] = working["weight"].astype(float)
    if TARGET_COLUMN in working.columns:
        working[TARGET_COLUMN] = working[TARGET_COLUMN].astype(int)

    class_dist = {}
    if TARGET_COLUMN in working.columns and len(working) > 0:
        counts = working[TARGET_COLUMN].value_counts().to_dict()
        total = len(working)
        class_dist = {
            "negative_0": int(counts.get(0, 0)),
            "positive_1": int(counts.get(1, 0)),
            "negative_pct": round(100.0 * counts.get(0, 0) / total, 2),
            "positive_pct": round(100.0 * counts.get(1, 0) / total, 2),
        }

    report = {
        "raw_rows": raw_rows,
        "cleaned_rows": int(len(working)),
        "total_rows_removed": int(raw_rows - len(working)),
        "missing_values_per_col": missing_before,
        "total_missing_cells": total_missing_cells,
        "missing_features_imputed": missing_features_imputed,
        "rows_dropped_missing_target": rows_dropped_missing_target,
        "duplicate_rows_removed": duplicate_rows_removed,
        "invalid_bp_rows_removed": invalid_bp_rows_removed,
        "anthropometric_outliers_removed": anthropometric_outliers_removed,
        "class_distribution": class_dist,
    }
    return working, report


def compute_eda_summary(
    cleaned_df: pd.DataFrame,
    cleaning_report: dict[str, Any],
    schema_info: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Generate comprehensive exploratory data analysis statistics and chart series."""
    fe = CardioFeatureEngineer()
    feat_df = fe.transform(cleaned_df[RAW_FEATURE_COLUMNS])
    has_target = TARGET_COLUMN in cleaned_df.columns
    if has_target:
        feat_df[TARGET_COLUMN] = cleaned_df[TARGET_COLUMN].values

    # Summary statistics table
    feature_stats = []
    for col in ["age_years", "height", "weight", "bmi", "ap_hi", "ap_lo", "pulse_pressure", "cholesterol", "gluc"]:
        s = feat_df[col]
        feature_stats.append(
            {
                "feature": col,
                "label": FEATURE_HUMAN_LABELS.get(col, col),
                "mean": round(float(s.mean()), 2),
                "std": round(float(s.std()), 2),
                "min": round(float(s.min()), 2),
                "median": round(float(s.median()), 2),
                "max": round(float(s.max()), 2),
            }
        )

    # Age decade distribution by target
    age_bins = [0, 40, 45, 50, 55, 60, 65, 120]
    age_labels = ["<40", "40-44", "45-49", "50-54", "55-59", "60-64", "65+"]
    temp = feat_df.copy()
    temp["age_group"] = pd.cut(temp["age_years"], bins=age_bins, labels=age_labels, right=False)

    age_distribution = []
    for label in age_labels:
        grp = temp[temp["age_group"] == label]
        if has_target:
            neg = int((grp[TARGET_COLUMN] == 0).sum())
            pos = int((grp[TARGET_COLUMN] == 1).sum())
        else:
            neg = int(len(grp))
            pos = 0
        age_distribution.append({"age_group": label, "no_cardio": neg, "cardio": pos, "total": int(len(grp))})

    # Cholesterol & Glucose distributions
    tier_labels = {1: "Normal", 2: "Above Normal", 3: "Well Above Normal"}
    cholesterol_dist = []
    glucose_dist = []
    for tier in [1, 2, 3]:
        c_grp = temp[temp["cholesterol"] == tier]
        g_grp = temp[temp["gluc"] == tier]
        cholesterol_dist.append(
            {
                "level": tier_labels[tier],
                "no_cardio": int((c_grp[TARGET_COLUMN] == 0).sum()) if has_target else int(len(c_grp)),
                "cardio": int((c_grp[TARGET_COLUMN] == 1).sum()) if has_target else 0,
            }
        )
        glucose_dist.append(
            {
                "level": tier_labels[tier],
                "no_cardio": int((g_grp[TARGET_COLUMN] == 0).sum()) if has_target else int(len(g_grp)),
                "cardio": int((g_grp[TARGET_COLUMN] == 1).sum()) if has_target else 0,
            }
        )

    # Gender & lifestyle breakdown
    lifestyle_rates = []
    for col, label in [("smoke", "Smoker"), ("alco", "Alcohol"), ("active", "Physically Active")]:
        grp_yes = temp[temp[col] == 1]
        grp_no = temp[temp[col] == 0]
        lifestyle_rates.append(
            {
                "factor": label,
                "count_yes": int(len(grp_yes)),
                "count_no": int(len(grp_no)),
                "cardio_rate_yes_pct": round(100.0 * float(grp_yes[TARGET_COLUMN].mean()), 2)
                if (has_target and len(grp_yes) > 0)
                else 0.0,
                "cardio_rate_no_pct": round(100.0 * float(grp_no[TARGET_COLUMN].mean()), 2)
                if (has_target and len(grp_no) > 0)
                else 0.0,
            }
        )

    # Blood pressure averages by class
    bp_by_class = []
    if has_target:
        for cls_val, cls_label in [(0, "No Recorded CVD (0)"), (1, "Recorded CVD (1)")]:
            sub = temp[temp[TARGET_COLUMN] == cls_val]
            bp_by_class.append(
                {
                    "group": cls_label,
                    "mean_systolic": round(float(sub["ap_hi"].mean()), 1),
                    "mean_diastolic": round(float(sub["ap_lo"].mean()), 1),
                    "mean_bmi": round(float(sub["bmi"].mean()), 1),
                    "mean_age_years": round(float(sub["age_years"].mean()), 1),
                }
            )

    # Correlations with target (if present)
    target_correlations = []
    if has_target:
        corr_series = feat_df.corr(numeric_only=True)[TARGET_COLUMN].drop(labels=[TARGET_COLUMN])
        for feat_name, corr_val in corr_series.sort_values(key=lambda x: x.abs(), ascending=False).items():
            target_correlations.append(
                {
                    "feature": feat_name,
                    "label": FEATURE_HUMAN_LABELS.get(feat_name, feat_name),
                    "correlation": round(float(corr_val), 4),
                }
            )

    return {
        "schema": schema_info or {},
        "cleaning_report": cleaning_report,
        "feature_stats": feature_stats,
        "age_distribution": age_distribution,
        "cholesterol_distribution": cholesterol_dist,
        "glucose_distribution": glucose_dist,
        "lifestyle_rates": lifestyle_rates,
        "bp_by_class": bp_by_class,
        "target_correlations": target_correlations,
    }
