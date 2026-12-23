"""CardioExplain AI FastAPI Application."""

from __future__ import annotations

import json
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from fastapi import Depends, FastAPI, File, HTTPException, Query, Response, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.auth import (
    create_access_token,
    get_current_user_optional,
    get_current_user_required,
    hash_password,
    verify_password,
)
from backend.config import settings
from backend.db import db_store
from backend.pdf_generator import MEDICAL_DISCLAIMER, generate_prediction_pdf
from backend.schemas import (
    HealthAssessmentInput,
    UserLoginRequest,
    UserRegisterRequest,
)
from ml.explainability.shap_engine import CardioShapEngine
from ml.preprocessing.cleaner import (
    RAW_FEATURE_COLUMNS,
    clean_cardio_dataframe,
    compute_eda_summary,
    load_cardio_csv,
)


class AppState:
    pipeline: Any = None
    shap_engine: CardioShapEngine | None = None
    model_report: dict[str, Any] = {}


app_state = AppState()


def load_ml_artifacts() -> None:
    model_path = settings.SAVED_MODELS_DIR / "best_model.joblib"
    bg_path = settings.SAVED_MODELS_DIR / "shap_background.joblib"
    report_path = settings.SAVED_MODELS_DIR / "model_report.json"

    if not model_path.exists() or not report_path.exists():
        raise RuntimeError(
            "Trained model artifacts not found. Run `python ml/training/train_pipeline.py` first."
        )

    app_state.pipeline = joblib.load(model_path)
    with open(report_path, "r", encoding="utf-8") as f:
        app_state.model_report = json.load(f)

    if bg_path.exists():
        bg_df = joblib.load(bg_path)
        app_state.shap_engine = CardioShapEngine(app_state.pipeline, bg_df)


@asynccontextmanager
async def lifespan(_: FastAPI):
    load_ml_artifacts()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Explainable Machine Learning REST API for Cardiovascular Disease Risk Classification "
        "using SHAP, scikit-learn/XGBoost, ReportLab PDF generation, and optional Supabase persistence."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^https://([a-zA-Z0-9-]+\.)*vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _classify_risk_tier(prob: float | None, pred_class: int) -> str:
    if prob is None:
        return "Elevated" if pred_class == 1 else "Low"
    if prob >= 0.65:
        return "Elevated"
    if prob >= 0.40:
        return "Moderate"
    return "Low"


def _run_inference(payload: HealthAssessmentInput) -> dict[str, Any]:
    if app_state.pipeline is None or app_state.shap_engine is None:
        load_ml_artifacts()

    raw_dict = payload.to_raw_model_dict()
    input_df = pd.DataFrame([raw_dict], columns=RAW_FEATURE_COLUMNS)

    pred_class = int(app_state.pipeline.predict(input_df)[0])
    selected_meta = app_state.model_report.get("selected_model", {})
    is_calibrated = bool(selected_meta.get("is_probability_calibrated", False))
    raw_prob = float(app_state.pipeline.predict_proba(input_df)[0, 1])
    exposed_prob = round(raw_prob, 4) if is_calibrated else None

    risk_tier = _classify_risk_tier(raw_prob, pred_class)
    predicted_label = (
        "Higher Likelihood of Recorded Cardiovascular Disease (Class 1)"
        if pred_class == 1
        else "Lower Likelihood of Recorded Cardiovascular Disease (Class 0)"
    )

    shap_explanation = app_state.shap_engine.explain_single(raw_dict)
    top_factors = shap_explanation["contributions"][:5]

    return {
        "patient_name": payload.patient_name,
        "model_name": selected_meta.get("name", "Selected Model"),
        "predicted_class": pred_class,
        "predicted_label": predicted_label,
        "probability": exposed_prob,
        "is_calibrated": is_calibrated,
        "calibration_note": selected_meta.get("calibration_note", ""),
        "risk_tier": risk_tier,
        "is_synthetic_demo": payload.is_synthetic_demo,
        "inputs": {
            **raw_dict,
            "age_years": payload.age_years,
            "patient_name": payload.patient_name,
        },
        "top_factors": top_factors,
        "shap_explanation": shap_explanation,
        "disclaimer": MEDICAL_DISCLAIMER,
    }


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    if app_state.pipeline is None:
        try:
            load_ml_artifacts()
        except RuntimeError:
            pass
    selected = app_state.model_report.get("selected_model", {})
    eda = app_state.model_report.get("eda", {}).get("cleaning_report", {})
    return {
        "status": "ok" if app_state.pipeline is not None else "degraded",
        "model_loaded": app_state.pipeline is not None,
        "selected_model": selected.get("name"),
        "storage_mode": db_store.get_storage_mode(),
        "cleaned_dataset_rows": eda.get("cleaned_rows"),
        "timestamp_utc": app_state.model_report.get("generated_at_utc"),
    }


@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register_user(req: UserRegisterRequest) -> dict[str, Any]:
    if "@" not in req.email or "." not in req.email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please provide a valid email address.")
    existing = db_store.get_user_by_email(req.email)
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    user = db_store.create_user(
        email=req.email,
        full_name=req.full_name,
        password_hash=hash_password(req.password),
    )
    token = create_access_token(user["id"], user["email"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "email": user["email"],
            "full_name": user["full_name"],
            "created_at": user["created_at"],
        },
        "storage_mode": db_store.get_storage_mode(),
    }


@app.post("/api/auth/login")
def login_user(req: UserLoginRequest) -> dict[str, Any]:
    user = db_store.get_user_by_email(req.email)
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = create_access_token(user["id"], user["email"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "email": user["email"],
            "full_name": user["full_name"],
            "created_at": user["created_at"],
        },
        "storage_mode": db_store.get_storage_mode(),
    }


@app.get("/api/auth/me")
def current_profile(user: dict[str, Any] = Depends(get_current_user_required)) -> dict[str, Any]:
    return {"user": user, "storage_mode": db_store.get_storage_mode()}


@app.post("/api/predict")
def predict_cardio(
    payload: HealthAssessmentInput,
    current_user: dict[str, Any] | None = Depends(get_current_user_optional),
) -> dict[str, Any]:
    result = _run_inference(payload)
    if payload.save_to_history:
        saved = db_store.save_prediction(
            {
                **result,
                "user_id": current_user["id"] if current_user else None,
                "user_email": current_user["email"] if current_user else None,
            }
        )
        result["id"] = saved["id"]
        result["created_at"] = saved["created_at"]
    return result


@app.post("/api/explain")
def explain_cardio(payload: HealthAssessmentInput) -> dict[str, Any]:
    if app_state.shap_engine is None:
        load_ml_artifacts()
    raw_dict = payload.to_raw_model_dict()
    local_shap = app_state.shap_engine.explain_single(raw_dict)
    return {
        "inputs": {**raw_dict, "age_years": payload.age_years},
        "local_explanation": local_shap,
        "global_summary": app_state.model_report.get("global_shap", {}),
        "disclaimer": MEDICAL_DISCLAIMER,
    }


@app.get("/api/model-metrics")
def get_model_metrics() -> dict[str, Any]:
    if not app_state.model_report:
        load_ml_artifacts()
    return app_state.model_report


@app.get("/api/feature-importance")
def get_feature_importance() -> dict[str, Any]:
    if not app_state.model_report:
        load_ml_artifacts()
    global_shap = app_state.model_report.get("global_shap", {})
    return {
        "selected_model": app_state.model_report.get("selected_model", {}).get("name"),
        "explainer_type": global_shap.get("explainer_type"),
        "base_value": global_shap.get("base_value"),
        "sample_size": global_shap.get("sample_size"),
        "global_importance": global_shap.get("global_importance", []),
        "beeswarm_summary": global_shap.get("beeswarm_summary", []),
        "plot_urls": {
            "bar_plot": "/api/plots/shap_global_bar.png",
            "summary_plot": "/api/plots/shap_global_summary.png",
        },
    }


@app.get("/api/plots/{plot_name}")
def get_shap_plot(plot_name: str):
    allowed = {"shap_global_bar.png", "shap_global_summary.png"}
    if plot_name not in allowed:
        raise HTTPException(status_code=404, detail="Requested plot not found.")
    plot_path = settings.SAVED_MODELS_DIR / "plots" / plot_name
    if not plot_path.exists():
        raise HTTPException(status_code=404, detail="Plot file has not been generated yet.")
    return FileResponse(plot_path, media_type="image/png")


@app.get("/api/prediction-history")
def get_prediction_history(
    limit: int = Query(default=50, ge=1, le=200),
    mine_only: bool = Query(default=False),
    current_user: dict[str, Any] | None = Depends(get_current_user_optional),
) -> dict[str, Any]:
    if mine_only and not current_user:
        return {
            "count": 0,
            "storage_mode": db_store.get_storage_mode(),
            "records": [],
        }
    user_id = current_user["id"] if (mine_only and current_user) else None
    records = db_store.list_predictions(user_id=user_id, limit=limit)
    return {
        "count": len(records),
        "storage_mode": db_store.get_storage_mode(),
        "records": records,
    }


@app.get("/api/prediction-history/{prediction_id}")
def get_single_prediction(
    prediction_id: str,
    current_user: dict[str, Any] | None = Depends(get_current_user_optional),
) -> dict[str, Any]:
    record = db_store.get_prediction(prediction_id)
    if not record:
        raise HTTPException(status_code=404, detail="Prediction record not found.")
    if record.get("user_id") and (not current_user or record["user_id"] != current_user["id"]):
        raise HTTPException(status_code=403, detail="Not authorized to access this assessment.")
    return record


@app.get("/api/reports")
def list_saved_reports(
    limit: int = Query(default=50, ge=1, le=200),
    current_user: dict[str, Any] | None = Depends(get_current_user_optional),
) -> dict[str, Any]:
    if not current_user:
        return {"count": 0, "reports": []}
    reports = db_store.list_reports(user_id=current_user["id"], limit=limit)
    return {"count": len(reports), "reports": reports}


@app.get("/api/reports/{prediction_id}/pdf")
def download_prediction_pdf(
    prediction_id: str,
    current_user: dict[str, Any] | None = Depends(get_current_user_optional),
):
    record = db_store.get_prediction(prediction_id)
    if not record:
        raise HTTPException(status_code=404, detail="Prediction record not found for report generation.")
    if record.get("user_id") and (not current_user or record["user_id"] != current_user["id"]):
        raise HTTPException(status_code=403, detail="Not authorized to download this report.")

    model_summary = app_state.model_report.get("selected_model", {})
    pdf_bytes = generate_prediction_pdf(record, model_summary)
    file_name = f"cardioexplain_report_{prediction_id[:8]}.pdf"

    # Persist copy & metadata
    out_path = settings.REPORTS_DIR / file_name
    out_path.write_bytes(pdf_bytes)
    db_store.save_report_metadata(
        {
            "prediction_id": prediction_id,
            "user_id": current_user["id"] if current_user else record.get("user_id"),
            "file_name": file_name,
            "model_name": record["model_name"],
            "predicted_label": record["predicted_label"],
        }
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{file_name}"'},
    )


@app.post("/api/upload-dataset")
async def upload_dataset_for_eda(file: UploadFile = File(...)) -> dict[str, Any]:
    """Validate uploaded CSV, detect columns, clean outliers/duplicates, and compute EDA."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty.")
    if len(raw_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="CSV file exceeds 25 MB limit.")

    try:
        raw_df, schema_info = load_cardio_csv(raw_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {exc}") from exc

    require_target = bool(schema_info.get("has_target_column"))
    cleaned_df, cleaning_report = clean_cardio_dataframe(raw_df, require_target=require_target)
    if len(cleaned_df) == 0:
        raise HTTPException(
            status_code=422,
            detail="No valid records remained after removing missing targets, duplicates, and blood pressure outliers.",
        )

    eda_summary = compute_eda_summary(cleaned_df, cleaning_report, schema_info=schema_info)
    preview_rows = cleaned_df.head(8).to_dict(orient="records")

    return {
        "filename": file.filename,
        "isolation_notice": (
            "Uploaded dataset analysis is strictly isolated from the locked holdout test set "
            "used to compute official model evaluation metrics."
        ),
        "eda": eda_summary,
        "sample_cleaned_rows": preview_rows,
    }
