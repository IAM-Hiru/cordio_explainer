# CardioExplain AI – Implementation Plan

## Overview
**CardioExplain AI** is an end-to-end Explainable Machine Learning web application for cardiovascular disease (`cardio`) classification and interpretable risk explanation using SHAP, FastAPI, React + Tailwind CSS, ReportLab PDF generation, and optional Supabase persistence (with automatic SQLite local development fallback).

## Phase 1: Dataset & Environment Setup
- **Primary Dataset**: Kaggle Cardiovascular Disease Dataset (`sulianova/cardiovascular-disease-dataset`, `ml/datasets/cardio_train.csv`, 70,000 rows, 11 input features + target `cardio`).
- **Secondary Research Dataset**: UCI Heart Disease Cleveland (`ml/datasets/heart_disease_uci.csv`, 303 rows) for academic comparison, dataset documentation, and limitations analysis.
- **Data Integrity**: Never use synthetic data as real patient records; never mix synthetic data with real test data; keep the stratified test split untouched until final evaluation.

## Phase 2: Preprocessing & Exploratory Data Analysis (`ml/preprocessing/`)
- Auto-detect delimiter and columns, validate schema & types.
- Remove duplicate patient records (ignoring `id`).
- Handle missing values (median/mode imputation fit only on training set).
- Identify & filter physiologically invalid outliers (e.g., `ap_hi <= ap_lo`, `ap_hi` outside `[60, 260]`, `ap_lo` outside `[30, 180]`, `height` outside `[100, 250]`, `weight` outside `[30, 250]`).
- Derive strictly deterministic features from dataset columns (`age_years = age / 365.25`, `bmi = weight / (height/100)^2`, `pulse_pressure = ap_hi - ap_lo`) inside the scikit-learn pipeline without introducing external variables.
- Stratified Train / Validation / Test split (`70% / 15% / 15%`) with zero data leakage.
- Persist EDA statistics and distribution charts for dashboard display.

## Phase 3: Machine Learning Training & Honest Evaluation (`ml/training/`, `ml/evaluation/`)
- Train and compare 4 classifiers using 5-fold `StratifiedKFold` cross-validation on training data:
  1. Logistic Regression
  2. Random Forest
  3. XGBoost
  4. Support Vector Machine (`SVC` / calibrated SVM)
- Apply probability calibration check (Brier score + reliability curve; isotonic/sigmoid calibration via `CalibratedClassifierCV` when beneficial) so displayed probabilities are genuinely calibrated.
- Evaluate all models on the untouched holdout test set: Accuracy, Precision, Recall, F1-score, ROC-AUC, Brier Score, Confusion Matrix, and ROC Curve.
- Select best model using composite clinical metric balance (ROC-AUC + F1 + Recall, not accuracy alone).
- Save trained model, preprocessing pipeline, and evaluation artifacts to `ml/saved_models/`.

## Phase 4: Explainable AI – SHAP (`ml/explainability/`)
- Compute global feature importance (mean `|SHAP|`), summary plot data, and bar plot data.
- Generate individual prediction SHAP values, base value, waterfall plot data + high-res PNG, positive/negative contributions, and plain-language non-causal explanations.

## Phase 5: FastAPI Backend & Persistence (`backend/`, `reports/`)
- Endpoints: `GET /api/health`, `POST /api/predict`, `POST /api/explain`, `GET /api/model-metrics`, `GET /api/feature-importance`, `GET /api/prediction-history`, `POST /api/upload-dataset`, plus authentication (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`) and PDF report download (`/api/reports/{id}/pdf`, `/api/reports/generate`).
- Dual-mode persistence (`backend/db.py`): Supabase when `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are configured, or local SQLite (`backend/local_dev.db`) automatically in local development mode.

## Phase 6: React + Tailwind CSS Frontend (`frontend/`)
- 10 complete pages with navy/white/cyan healthcare UI:
  1. Landing Page (`/`)
  2. Login & Registration (`/auth`)
  3. Main Dashboard (`/dashboard`)
  4. Health Assessment Form (`/assess`)
  5. Prediction Results (`/results`, `/results/:id`)
  6. Explainable AI Dashboard (`/explainability`)
  7. Model Performance Dashboard (`/models`)
  8. Prediction History (`/history`)
  9. Downloadable Report (`/reports`)
  10. About Project & Dataset Explorer (`/about`)

## Phase 7: Automated Testing & Documentation (`tests/`, `README.md`)
- Pytest suite covering dataset preprocessing, leakage prevention, model evaluation artifacts, SHAP explainability, FastAPI endpoints, PDF generation, and CSV upload validation.
- Frontend unit/validation tests + Vite production build check + live Playwright/browser end-to-end verification.
