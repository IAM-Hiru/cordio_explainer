# CardioExplain AI – Explainable Machine Learning Framework for Cardiovascular Disease Risk Prediction

CardioExplain AI is a full-stack explainable machine learning web application that analyses cardiovascular health inputs, predicts recorded cardiovascular disease classification (`cardio`), and explains every prediction using **SHAP** (SHapley Additive exPlanations).

> **Educational & Research Prototype Disclaimer:** This application is an educational and research prototype. Its predictions are not a medical diagnosis and should not replace professional medical advice. A lower predicted risk score does not guarantee a healthy heart.

---

## Key Features

- **Real Public Dataset & Rigorous Cleaning:**
  - Primary training dataset: [Kaggle Cardiovascular Disease Dataset](https://www.kaggle.com/datasets/sulianova/cardiovascular-disease-dataset) (`ml/datasets/cardio_train.csv`, 70,000 raw records).
  - Secondary research reference dataset: [UCI Heart Disease Cleveland](https://archive.ics.uci.edu/dataset/45/heart+disease) (`ml/datasets/heart_disease_uci.csv`, 303 records).
  - Automated delimiter detection, duplicate removal (ignoring `id`), missing-value imputation, physiological blood-pressure & anthropometric outlier filtering, and strictly stratified **70% Train / 15% Validation / 15% Untouched Test** splitting.
- **4 Benchmarked ML Algorithms + Calibration Checks:**
  - Compares **Logistic Regression**, **Random Forest**, **XGBoost**, and **Support Vector Machine** with 5-fold Stratified Cross-Validation on training data and genuine evaluation on the untouched holdout test split (Accuracy, Precision, Recall, F1-Score, ROC-AUC, Brier Score, Expected Calibration Error, Confusion Matrix, ROC Curve).
- **Global & Individual SHAP Explainability:**
  - Global mean `|SHAP|` bar plots, summary beeswarm distributions, per-prediction SHAP waterfall plots, and plain-language non-causal explanations.
- **Full-Stack Web Application (FastAPI + React + Tailwind CSS):**
  - 10 interactive pages: Landing Page, Login & Registration, Main Dashboard, Health Assessment Form, Prediction Results, Explainable AI Dashboard, Model Performance Dashboard, Prediction History, Downloadable PDF Reports, and About Project + CSV Upload EDA Explorer.
- **ReportLab PDF Export & Dual Persistence:**
  - Generates clinical-style PDF reports with inputs, calibrated probability, top SHAP contributors, embedded waterfall plot PNG, model metadata, and disclaimer.
  - Supports **Supabase** persistence via environment variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) with automatic **Local SQLite Mode** (`backend/local_dev.db`) when Supabase credentials are not configured.

---

## Project Structure

```text
CARDIOEXPLAIN_AI/
├── backend/
│   ├── auth.py              # bcrypt password hashing & PyJWT bearer auth
│   ├── config.py            # Environment settings (.env)
│   ├── db.py                # Dual Supabase + SQLite persistence layer
│   ├── main.py              # FastAPI REST endpoints
│   ├── pdf_generator.py     # ReportLab PDF risk report builder
│   └── schemas.py           # Pydantic clinical range validation
├── docs/
│   ├── IMPLEMENTATION_PLAN.md
│   └── supabase_schema.sql
├── frontend/
│   ├── src/
│   │   ├── api/             # Axios client & error extraction
│   │   ├── components/      # Layout, DisclaimerBanner, LoadingSpinner
│   │   ├── context/         # AuthContext & latest prediction state
│   │   ├── pages/           # All 10 React pages
│   │   └── utils/           # Form validation & synthetic demo profiles
│   └── tests/               # Node validation tests
├── ml/
│   ├── datasets/            # Kaggle & UCI datasets + metadata
│   ├── preprocessing/       # Delimiter detection, cleaning, EDA, splitting
│   ├── training/            # 4-model CV training & artifact export
│   ├── evaluation/          # Metrics, ROC, calibration reliability
│   ├── explainability/      # Global & local SHAP engine + PNG plots
│   └── saved_models/        # Saved joblib pipeline, report JSON, SHAP plots
├── reports/                 # Generated PDF reports
├── tests/                   # Pytest ML, SHAP, API & PDF test suite
├── .env.example
├── requirements.txt
└── README.md
```

---

## Quick Start

### 1. Environment Setup
Copy `.env.example` to `.env` if customizing ports, JWT secrets, or Supabase credentials (optional — runs out of the box in Local SQLite Mode):
```bash
cp .env.example .env
```

### 2. Install Python Dependencies & Train ML Pipeline
```bash
pip install -r requirements.txt
python ml/training/train_pipeline.py
```
This cleans `ml/datasets/cardio_train.csv`, performs stratified splitting, benchmarks all 4 models, saves `ml/saved_models/best_model.joblib` and `model_report.json`, and generates SHAP plots.

### 3. Start the FastAPI Backend
```bash
uvicorn backend.main:app --reload --port 8000
```
API docs are available at `http://localhost:8000/docs`.

### 4. Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

### Quick Launch (Windows One-Click Script)
```powershell
.\start_app.ps1
```
For architecture diagrams, ML benchmarks, and viva preparation, see [ARCHITECTURE_AND_VIVA_GUIDE.md](docs/ARCHITECTURE_AND_VIVA_GUIDE.md).

## Running Tests

```bash
# Backend, ML, SHAP, CSV upload, and PDF tests
pytest -v

# Frontend validation tests & production build check
cd frontend
npm test
npm run build
```

---

## Deployment (Option A: Vercel Frontend + Render Backend + Supabase)

1. **Backend on Render (Docker Web Service):**
   - Connect your GitHub repository in Render → **New + → Blueprint** (uses `render.yaml`) or **Web Service (Docker)** using `Dockerfile`.
   - Set environment variables in Render:
     - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`
     - `CORS_ORIGINS` → your deployed Vercel URL (e.g., `https://cardioexplain-ai.vercel.app`)
     - `JWT_SECRET_KEY` (auto-generated in `render.yaml`)
   - Health check endpoint: `/api/health`

2. **Frontend on Vercel:**
   - Import the same GitHub repo in Vercel with **Root Directory** set to `frontend`.
   - Framework Preset: **Vite** (`npm run build`, output `dist`, SPA routing handled by `frontend/vercel.json`).
   - Set environment variable in Vercel:
     - `VITE_API_BASE_URL` → your Render backend URL (e.g., `https://cardioexplain-ai-api.onrender.com`)
   - Never add `SUPABASE_SERVICE_ROLE_KEY` to Vercel frontend variables.

---

## Dataset Source & Limitations

- **Primary Dataset:** Kaggle Cardiovascular Disease Dataset (`sulianova/cardiovascular-disease-dataset`), 70,000 cross-sectional medical examination records (`cardio` = 0 or 1).
- **Important Limitations:** `cardio` indicates recorded cardiovascular disease status at examination time—not longitudinal future disease onset. Subjective inputs (`smoke`, `alco`, `active`) are binary self-reports; cholesterol and glucose are discretized into 3 tiers; and key clinical biomarkers (ECG, LDL/HDL, troponin, family history) are not present in this dataset.
- **Synthetic Data Safeguard:** Synthetic profiles provided in the UI for demonstration are strictly labeled `is_synthetic_demo=true`, isolated from real test splits, and never included in model accuracy evaluation.
