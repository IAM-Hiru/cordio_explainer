"""Dataset metadata and documented sources & limitations."""

PRIMARY_DATASET_INFO = {
    "name": "Cardiovascular Disease Dataset (Kaggle / Sulianova)",
    "source_url": "https://www.kaggle.com/datasets/sulianova/cardiovascular-disease-dataset",
    "local_file": "ml/datasets/cardio_train.csv",
    "raw_records": 70000,
    "target_column": "cardio",
    "target_meaning": (
        "Recorded presence (1) or absence (0) of cardiovascular disease at the time of "
        "medical examination. Represents cross-sectional recorded disease status, not "
        "longitudinal future disease onset."
    ),
    "features": [
        {"name": "age", "label": "Age", "unit": "days (displayed in years)", "category": "Objective"},
        {"name": "gender", "label": "Gender", "unit": "1 = Female, 2 = Male", "category": "Objective"},
        {"name": "height", "label": "Height", "unit": "cm", "category": "Objective"},
        {"name": "weight", "label": "Weight", "unit": "kg", "category": "Objective"},
        {"name": "ap_hi", "label": "Systolic Blood Pressure", "unit": "mmHg", "category": "Examination"},
        {"name": "ap_lo", "label": "Diastolic Blood Pressure", "unit": "mmHg", "category": "Examination"},
        {"name": "cholesterol", "label": "Cholesterol", "unit": "1=Normal, 2=Above Normal, 3=Well Above Normal", "category": "Examination"},
        {"name": "gluc", "label": "Glucose", "unit": "1=Normal, 2=Above Normal, 3=Well Above Normal", "category": "Examination"},
        {"name": "smoke", "label": "Smoking", "unit": "0=No, 1=Yes", "category": "Subjective"},
        {"name": "alco", "label": "Alcohol Intake", "unit": "0=No, 1=Yes", "category": "Subjective"},
        {"name": "active", "label": "Physical Activity", "unit": "0=No, 1=Yes", "category": "Subjective"},
    ],
    "limitations": [
        "Cross-sectional snapshot: target `cardio` captures recorded disease status at examination, not future incidence.",
        "Self-reported subjective features (`smoke`, `alco`, `active`) are binary and susceptible to reporting bias.",
        "Cholesterol and glucose are discretized into 3 ordinal tiers rather than exact lab mg/dL measurements.",
        "Raw dataset contains data-entry anomalies (e.g., negative or inverted blood pressures, extreme heights/weights) requiring rule-based physiological cleaning.",
        "Lacks important clinical biomarkers such as ECG findings, troponin, family history, medication use, and lipid subfractions (LDL/HDL).",
    ],
}

SECONDARY_DATASET_INFO = {
    "name": "UCI Heart Disease Dataset (Cleveland Processed)",
    "source_url": "https://archive.ics.uci.edu/dataset/45/heart+disease",
    "local_file": "ml/datasets/heart_disease_uci.csv",
    "raw_records": 303,
    "purpose": (
        "Secondary research reference dataset documenting clinical angiography-based heart "
        "disease attributes (13 clinical features including chest pain type, resting ECG, "
        "ST depression, thalassemia). Not merged with the Kaggle dataset because the feature "
        "schemas and clinical measurement protocols differ."
    ),
    "limitations": [
        "Small sample size (303 Cleveland records) with 6 missing values (`?` in `ca` and `thal`).",
        "Different clinical schema from the primary Kaggle dataset; cannot be directly concatenated without dropping incompatible variables.",
    ],
}
