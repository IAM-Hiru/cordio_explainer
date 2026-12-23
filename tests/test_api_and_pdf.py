"""FastAPI backend, auth, CSV upload, and ReportLab PDF integration tests."""

import asyncio
import sys
import uuid
from pathlib import Path

import httpx

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.main import app, load_ml_artifacts

load_ml_artifacts()


def _request(method: str, url: str, **kwargs) -> httpx.Response:
    async def _call():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            return await ac.request(method, url, **kwargs)

    return asyncio.run(_call())


def test_health_and_model_metrics_endpoints():
    res = _request("GET", "/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["model_loaded"] is True
    assert data["cleaned_dataset_rows"] > 60000

    metrics = _request("GET", "/api/model-metrics")
    assert metrics.status_code == 200
    assert "XGBoost" in metrics.json()["models"]

    fi = _request("GET", "/api/feature-importance")
    assert fi.status_code == 200
    assert len(fi.json()["global_importance"]) == 14

    plot_res = _request("GET", "/api/plots/shap_global_bar.png")
    assert plot_res.status_code == 200
    assert plot_res.content.startswith(b"\x89PNG")


def test_auth_predict_explain_history_and_pdf_flow():
    unique_email = f"test_{uuid.uuid4().hex[:8]}@cardioexplain.edu"
    reg = _request(
        "POST",
        "/api/auth/register",
        json={"full_name": "Test Researcher", "email": unique_email, "password": "password123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    me = _request("GET", "/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["user"]["email"] == unique_email

    # Validation check: systolic <= diastolic must fail with 422
    bad_pred = _request(
        "POST",
        "/api/predict",
        json={
            "age_years": 55,
            "gender": 2,
            "height": 170,
            "weight": 78,
            "ap_hi": 80,
            "ap_lo": 120,
            "cholesterol": 1,
            "gluc": 1,
            "smoke": 0,
            "alco": 0,
            "active": 1,
        },
        headers=headers,
    )
    assert bad_pred.status_code == 422

    # Valid synthetic demo prediction with patient_name
    pred = _request(
        "POST",
        "/api/predict",
        json={
            "patient_name": "Arjun Kumar",
            "age_years": 62,
            "gender": 2,
            "height": 172,
            "weight": 92,
            "ap_hi": 160,
            "ap_lo": 98,
            "cholesterol": 3,
            "gluc": 2,
            "smoke": 1,
            "alco": 0,
            "active": 0,
            "is_synthetic_demo": True,
            "save_to_history": True,
        },
        headers=headers,
    )
    assert pred.status_code == 200
    pred_data = pred.json()
    assert pred_data["patient_name"] == "Arjun Kumar"
    assert pred_data["predicted_class"] in (0, 1)
    assert pred_data["is_synthetic_demo"] is True
    assert "not a medical diagnosis" in pred_data["disclaimer"].lower()
    assert "should not replace professional medical advice" in pred_data["disclaimer"].lower()
    assert len(pred_data["shap_explanation"]["contributions"]) == 14
    pred_id = pred_data["id"]

    # Explain endpoint
    exp = _request(
        "POST",
        "/api/explain",
        json={
            "age_years": 45,
            "gender": 1,
            "height": 164,
            "weight": 60,
            "ap_hi": 115,
            "ap_lo": 75,
            "cholesterol": 1,
            "gluc": 1,
            "smoke": 0,
            "alco": 0,
            "active": 1,
        },
    )
    assert exp.status_code == 200
    assert "local_explanation" in exp.json()

    # History endpoint (mine_only isolation check)
    anon_hist = _request("GET", "/api/prediction-history?mine_only=true")
    assert anon_hist.status_code == 200
    assert anon_hist.json()["count"] == 0

    hist = _request("GET", "/api/prediction-history?mine_only=true", headers=headers)
    assert hist.status_code == 200
    assert any(r["id"] == pred_id for r in hist.json()["records"])

    # Another user must get 403 Forbidden on user 1's private record & PDF
    other_email = f"other_{uuid.uuid4().hex[:8]}@cardioexplain.edu"
    other_reg = _request(
        "POST",
        "/api/auth/register",
        json={"full_name": "Other User", "email": other_email, "password": "password123"},
    )
    other_headers = {"Authorization": f"Bearer {other_reg.json()['access_token']}"}
    assert _request("GET", f"/api/prediction-history/{pred_id}", headers=other_headers).status_code == 403
    assert _request("GET", f"/api/reports/{pred_id}/pdf", headers=other_headers).status_code == 403

    # PDF Report generation
    pdf_res = _request("GET", f"/api/reports/{pred_id}/pdf", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")


def test_csv_upload_endpoint():
    csv_payload = (
        "id;age;gender;height;weight;ap_hi;ap_lo;cholesterol;gluc;smoke;alco;active;cardio\n"
        "1;18393;2;168;62.0;110;80;1;1;0;0;1;0\n"
        "2;20228;1;156;85.0;140;90;3;1;0;0;1;1\n"
        "3;20228;1;156;85.0;90;140;3;1;0;0;1;1\n"
    ).encode("utf-8")
    res = _request(
        "POST",
        "/api/upload-dataset",
        files={"file": ("sample_cardio.csv", csv_payload, "text/csv")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["eda"]["cleaning_report"]["raw_rows"] == 3
    assert body["eda"]["cleaning_report"]["invalid_bp_rows_removed"] == 1
    assert body["eda"]["cleaning_report"]["cleaned_rows"] == 2
