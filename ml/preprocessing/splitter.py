"""Stratified train / validation / test split with strict leakage prevention."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pandas as pd
from sklearn.model_selection import train_test_split

from ml.preprocessing.cleaner import RAW_FEATURE_COLUMNS, TARGET_COLUMN


@dataclass
class DatasetSplits:
    X_train: pd.DataFrame
    y_train: pd.Series
    X_val: pd.DataFrame
    y_val: pd.Series
    X_test: pd.DataFrame
    y_test: pd.Series
    metadata: dict[str, Any]


def create_stratified_splits(
    cleaned_df: pd.DataFrame,
    test_size: float = 0.15,
    val_size: float = 0.15,
    random_state: int = 42,
) -> DatasetSplits:
    """Split cleaned data into stratified train (70%), validation (15%), and untouched test (15%)."""
    X = cleaned_df[RAW_FEATURE_COLUMNS].copy()
    y = cleaned_df[TARGET_COLUMN].astype(int).copy()

    # Step 1: Hold out the untouched final test set
    X_temp, X_test, y_temp, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        stratify=y,
        random_state=random_state,
    )

    # Step 2: Split remaining data into train and validation
    relative_val_size = val_size / (1.0 - test_size)
    X_train, X_val, y_train, y_val = train_test_split(
        X_temp,
        y_temp,
        test_size=relative_val_size,
        stratify=y_temp,
        random_state=random_state,
    )

    def _dist(series: pd.Series) -> dict[str, Any]:
        counts = series.value_counts().to_dict()
        n = len(series)
        return {
            "total": int(n),
            "class_0": int(counts.get(0, 0)),
            "class_1": int(counts.get(1, 0)),
            "positive_pct": round(100.0 * counts.get(1, 0) / max(n, 1), 2),
        }

    metadata = {
        "random_state": random_state,
        "split_ratios": {
            "train": round(1.0 - test_size - val_size, 2),
            "validation": val_size,
            "test": test_size,
        },
        "train": _dist(y_train),
        "validation": _dist(y_val),
        "test": _dist(y_test),
    }

    return DatasetSplits(
        X_train=X_train.reset_index(drop=True),
        y_train=y_train.reset_index(drop=True),
        X_val=X_val.reset_index(drop=True),
        y_val=y_val.reset_index(drop=True),
        X_test=X_test.reset_index(drop=True),
        y_test=y_test.reset_index(drop=True),
        metadata=metadata,
    )
