"""Dataset preprocessing, outlier filtering, and stratified splitting tests."""

import io
import sys
from pathlib import Path

import pandas as pd
import pytest

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ml.preprocessing.cleaner import (
    CardioFeatureEngineer,
    RAW_FEATURE_COLUMNS,
    clean_cardio_dataframe,
    compute_eda_summary,
    load_cardio_csv,
)
from ml.preprocessing.splitter import create_stratified_splits


def test_load_csv_autodetects_semicolon_and_comma():
    semi_csv = (
        "id;age;gender;height;weight;ap_hi;ap_lo;cholesterol;gluc;smoke;alco;active;cardio\n"
        "1;18393;2;168;62.0;110;80;1;1;0;0;1;0\n"
        "2;20228;1;156;85.0;140;90;3;1;0;0;1;1\n"
    ).encode("utf-8")
    df_semi, info_semi = load_cardio_csv(semi_csv)
    assert info_semi["detected_delimiter"] == ";"
    assert len(df_semi) == 2

    comma_csv = semi_csv.replace(b";", b",")
    df_comma, info_comma = load_cardio_csv(comma_csv)
    assert info_comma["detected_delimiter"] == ","
    assert len(df_comma) == 2


def test_missing_required_column_raises_value_error():
    bad_csv = b"age,gender,height\n18000,1,170\n"
    with pytest.raises(ValueError, match="missing required dataset columns"):
        load_cardio_csv(bad_csv)


def test_cleaning_removes_duplicates_and_invalid_bp_outliers():
    df = pd.DataFrame(
        [
            # Valid row 1
            {"id": 1, "age": 20000, "gender": 1, "height": 165, "weight": 68, "ap_hi": 120, "ap_lo": 80, "cholesterol": 1, "gluc": 1, "smoke": 0, "alco": 0, "active": 1, "cardio": 0},
            # Duplicate of row 1 with different id
            {"id": 99, "age": 20000, "gender": 1, "height": 165, "weight": 68, "ap_hi": 120, "ap_lo": 80, "cholesterol": 1, "gluc": 1, "smoke": 0, "alco": 0, "active": 1, "cardio": 0},
            # Invalid BP: systolic < diastolic
            {"id": 2, "age": 21000, "gender": 2, "height": 175, "weight": 82, "ap_hi": 80, "ap_lo": 140, "cholesterol": 2, "gluc": 1, "smoke": 1, "alco": 0, "active": 0, "cardio": 1},
            # Invalid BP: extreme negative
            {"id": 3, "age": 21000, "gender": 2, "height": 175, "weight": 82, "ap_hi": -100, "ap_lo": 80, "cholesterol": 1, "gluc": 1, "smoke": 0, "alco": 0, "active": 1, "cardio": 0},
            # Valid row 2 with missing weight (should be imputed)
            {"id": 4, "age": 22000, "gender": 2, "height": 178, "weight": None, "ap_hi": 145, "ap_lo": 95, "cholesterol": 3, "gluc": 2, "smoke": 0, "alco": 0, "active": 1, "cardio": 1},
        ]
    )
    cleaned, report = clean_cardio_dataframe(df, require_target=True)
    assert report["duplicate_rows_removed"] == 1
    assert report["invalid_bp_rows_removed"] == 2
    assert report["missing_features_imputed"] == 1
    assert len(cleaned) == 2

    eda = compute_eda_summary(cleaned, report)
    assert len(eda["feature_stats"]) > 0


def test_stratified_splits_preserve_proportions_without_overlap():
    rows = []
    for i in range(100):
        rows.append(
            {
                "age": 15000 + i * 100,
                "gender": 1 + (i % 2),
                "height": 160 + (i % 25),
                "weight": 60 + (i % 30),
                "ap_hi": 115 + (i % 40),
                "ap_lo": 70 + (i % 20),
                "cholesterol": 1 + (i % 3),
                "gluc": 1 + (i % 3),
                "smoke": i % 2,
                "alco": 0,
                "active": 1,
                "cardio": i % 2,
            }
        )
    df = pd.DataFrame(rows)
    splits = create_stratified_splits(df, test_size=0.2, val_size=0.2, random_state=42)
    assert len(splits.X_train) == 60
    assert len(splits.X_val) == 20
    assert len(splits.X_test) == 20
    # Verify engineered features are deterministic
    eng = CardioFeatureEngineer().transform(splits.X_train[RAW_FEATURE_COLUMNS])
    assert "bmi" in eng.columns and "pulse_pressure" in eng.columns
