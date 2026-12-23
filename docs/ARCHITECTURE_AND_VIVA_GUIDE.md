# CardioExplain AI – Architecture & Academic Viva Guide

## 1. System Architecture

```mermaid
flowchart LR
    U["User Browser (React + Tailwind CSS)"] -->|"JWT Auth & Health Form"| FE["Vite / React UI (Light & Dark Mode)"]
    FE -->|"/api/* Proxy"| API["FastAPI REST Backend"]
    API -->|"11 Clinical Features"| PIPE["Scikit-Learn Preprocessing Pipeline"]
    PIPE -->|"Stratified Trained Classifier"| ML["XGBoost Classifier"]
    ML -->|"Exact TreeSHAP Contributions"| SHAP["CardioShapEngine"]
    API -->|"User Profiles, History & Reports"| DB["Supabase PostgreSQL (or Local SQLite Fallback)"]
    API -->|"ReportLab + Matplotlib"| PDF["Printable PDF Health Report"]
```

---

## 2. Dataset & Leakage-Free Preprocessing
- **Primary Training Dataset:** Kaggle Cardiovascular Disease Dataset (`sulianova/cardiovascular-disease-dataset`), `70,000` raw records, binary target `cardio` representing cross-sectional recorded cardiovascular disease status at medical examination (not future disease onset).
- **Secondary Research Reference:** UCI Heart Disease Cleveland (`303` records), documented separately due to incompatible clinical schemas.
- **Automated Cleaning (`ml/preprocessing/cleaner.py`):**
  - Raw `70,000` → Cleaned `68,619` records (`24` duplicates removed ignoring `id`, `1,325` physiologically invalid blood pressure rows removed where `ap_hi <= ap_lo` or out of range, `32` anthropometric outliers removed).
- **Stratified Split (`ml/preprocessing/splitter.py`):**
  - **Train:** `48,033` (70%)
  - **Validation:** `10,293` (15%)
  - **Untouched Holdout Test:** `10,293` (15%)
- **Zero Data Leakage:** `CardioFeatureEngineer` (`age_years`, `bmi`, `pulse_pressure`, `map_bp`), `SimpleImputer`, and `StandardScaler` are encapsulated inside `sklearn.pipeline.Pipeline` and fitted strictly inside cross-validation folds and on `X_train` only.

---

## 3. Honest Model Evaluation Results (Untouched Test Split)

All 4 candidate models were evaluated using 5-fold Stratified Cross-Validation on the training split, ranked on the validation split via composite clinical score (`0.45 * ROC-AUC + 0.30 * F1 + 0.25 * Recall`), and tested once on the untouched `10,293`-record test split:

| Algorithm | CV ROC-AUC | Test Accuracy | Test Precision | Test Recall | Test F1 | Test ROC-AUC | Brier Score | ECE |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Logistic Regression | 0.7900 | 72.34% | 75.10% | 65.97% | 70.24% | 0.7876 | 0.1887 | 0.0320 |
| Random Forest | 0.7999 | 72.78% | 75.26% | 67.01% | 70.90% | 0.7942 | 0.1840 | 0.0146 |
| **XGBoost (Selected)** | **0.8009** | **72.93%** | **74.80%** | **68.31%** | **71.41%** | **0.7967** | **0.1829** | **0.0121** |
| Support Vector Machine | 0.7974 | 72.73% | 74.18% | 68.86% | 71.42% | 0.7921 | 0.1851 | 0.0149 |

---

## 4. Explainability & UX Separation
- **Internal Explainability:** `CardioShapEngine` computes exact global and individual SHAP additive contributions (`base_value + sum(SHAP_i) = model_output`).
- **User-Facing Presentation:** Ordinary users see plain-language health insights, **Estimated Risk Category**, **Estimated Risk Score** (verified calibrated via `ECE = 0.0121`), and **Important Health Factors** without confusing ML/SHAP jargon.
- **Developer Mode:** Evaluators can enable **Developer & System Evaluation Access** in **Settings** (`/settings`) to inspect **System Evaluation** (`/models`) and **Technical Docs & Data Explorer** (`/about`).

---

## 5. Common Viva Questions & Answers
1. **Why is accuracy ~73% instead of 95%?**  
   On the real 70,000-row Kaggle dataset without leakage or artificial oversampling, ~73% accuracy and ~0.80 ROC-AUC reflect the genuine signal present in cross-sectional vital/self-reported features (no ECG/troponin/LDL lab panels). Reporting honest holdout metrics avoids inflated, misleading claims.
2. **How did you prevent data leakage?**  
   Duplicate removal and invalid-BP filtering occur cleanly, the `15%` test set is split first with stratification before fitting any imputer/scaler/classifier, and model selection uses validation composite score rather than test-set peeking.
3. **Why use SHAP instead of built-in tree feature importance?**  
   Built-in gain/gini importance only gives global averages, whereas SHAP provides mathematically consistent **local** explanations per individual assessment, showing both direction (risk-increasing vs risk-lowering) and magnitude.
4. **How are user accounts and data secured?**  
   Passwords are salted and hashed with `bcrypt`, sessions use signed `HS256` JWT tokens (`PyJWT`), Supabase `service_role` keys remain strictly on the FastAPI backend (never exposed in React), and users can only view/download their own assessments (`mine_only=true` + `403` ownership check).
