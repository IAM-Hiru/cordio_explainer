"""Dual-mode persistence layer: Supabase when configured, automatic SQLite in local dev."""

from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timezone
from typing import Any

from backend.config import settings


class DatabaseStore:
    """Handles user profiles, prediction history, and saved report metadata."""

    def __init__(self) -> None:
        self.use_supabase = False
        self.supabase = None
        if settings.supabase_enabled:
            try:
                from supabase import create_client

                key = settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_ANON_KEY
                self.supabase = create_client(settings.SUPABASE_URL, key)
                self.use_supabase = True
            except Exception:
                self.use_supabase = False
                self.supabase = None

        # Always initialize local SQLite schema as fallback / local dev store
        self._init_sqlite()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(settings.LOCAL_DB_PATH)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_sqlite(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS user_profiles (
                    id TEXT PRIMARY KEY,
                    email TEXT UNIQUE NOT NULL,
                    full_name TEXT NOT NULL,
                    password_hash TEXT NOT NULL,
                    role TEXT DEFAULT 'researcher',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS prediction_history (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    user_email TEXT,
                    created_at TEXT NOT NULL,
                    model_name TEXT NOT NULL,
                    predicted_class INTEGER NOT NULL,
                    predicted_label TEXT NOT NULL,
                    probability REAL,
                    is_calibrated INTEGER NOT NULL,
                    risk_tier TEXT NOT NULL,
                    is_synthetic_demo INTEGER DEFAULT 0,
                    inputs_json TEXT NOT NULL,
                    top_factors_json TEXT NOT NULL,
                    shap_payload_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS saved_reports (
                    id TEXT PRIMARY KEY,
                    prediction_id TEXT NOT NULL,
                    user_id TEXT,
                    file_name TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    model_name TEXT NOT NULL,
                    predicted_label TEXT NOT NULL
                );
                """
            )

    def get_storage_mode(self) -> str:
        return "supabase" if self.use_supabase else "local_sqlite"

    def create_user(self, email: str, full_name: str, password_hash: str) -> dict[str, Any]:
        user_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        record = {
            "id": user_id,
            "email": email.lower().strip(),
            "full_name": full_name.strip(),
            "password_hash": password_hash,
            "role": "user",
            "created_at": created_at,
        }
        if self.use_supabase and self.supabase is not None:
            try:
                self.supabase.table("user_profiles").insert(record).execute()
                return record
            except Exception:
                pass

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO user_profiles (id, email, full_name, password_hash, role, created_at)
                VALUES (:id, :email, :full_name, :password_hash, :role, :created_at)
                """,
                record,
            )
        return record

    def get_user_by_email(self, email: str) -> dict[str, Any] | None:
        normalized = email.lower().strip()
        if self.use_supabase and self.supabase is not None:
            try:
                res = self.supabase.table("user_profiles").select("*").eq("email", normalized).limit(1).execute()
                if res.data:
                    return res.data[0]
            except Exception:
                pass

        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM user_profiles WHERE email = ?",
                (normalized,),
            ).fetchone()
            return dict(row) if row else None

    def get_user_by_id(self, user_id: str) -> dict[str, Any] | None:
        if self.use_supabase and self.supabase is not None:
            try:
                res = self.supabase.table("user_profiles").select("*").eq("id", user_id).limit(1).execute()
                if res.data:
                    return res.data[0]
            except Exception:
                pass

        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM user_profiles WHERE id = ?",
                (user_id,),
            ).fetchone()
            return dict(row) if row else None

    def save_prediction(self, payload: dict[str, Any]) -> dict[str, Any]:
        pred_id = payload.get("id") or str(uuid.uuid4())
        created_at = payload.get("created_at") or datetime.now(timezone.utc).isoformat()
        record = {
            "id": pred_id,
            "user_id": payload.get("user_id"),
            "user_email": payload.get("user_email"),
            "created_at": created_at,
            "model_name": payload["model_name"],
            "predicted_class": int(payload["predicted_class"]),
            "predicted_label": payload["predicted_label"],
            "probability": payload.get("probability"),
            "is_calibrated": 1 if payload.get("is_calibrated") else 0,
            "risk_tier": payload["risk_tier"],
            "is_synthetic_demo": 1 if payload.get("is_synthetic_demo") else 0,
            "inputs_json": json.dumps(payload["inputs"]),
            "top_factors_json": json.dumps(payload["top_factors"]),
            "shap_payload_json": json.dumps(payload["shap_explanation"]),
        }

        if self.use_supabase and self.supabase is not None:
            try:
                supa_rec = {
                    **record,
                    "is_calibrated": bool(payload.get("is_calibrated")),
                    "is_synthetic_demo": bool(payload.get("is_synthetic_demo")),
                    "inputs_json": payload["inputs"],
                    "top_factors_json": payload["top_factors"],
                    "shap_payload_json": payload["shap_explanation"],
                }
                self.supabase.table("prediction_history").insert(supa_rec).execute()
            except Exception:
                pass

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO prediction_history (
                    id, user_id, user_email, created_at, model_name,
                    predicted_class, predicted_label, probability, is_calibrated,
                    risk_tier, is_synthetic_demo, inputs_json, top_factors_json, shap_payload_json
                ) VALUES (
                    :id, :user_id, :user_email, :created_at, :model_name,
                    :predicted_class, :predicted_label, :probability, :is_calibrated,
                    :risk_tier, :is_synthetic_demo, :inputs_json, :top_factors_json, :shap_payload_json
                )
                """,
                record,
            )

        return {
            "id": pred_id,
            "created_at": created_at,
        }

    def _hydrate_prediction_row(self, row: dict[str, Any]) -> dict[str, Any]:
        inputs = row["inputs_json"]
        if isinstance(inputs, str):
            inputs = json.loads(inputs)
        top_factors = row["top_factors_json"]
        if isinstance(top_factors, str):
            top_factors = json.loads(top_factors)
        shap_payload = row["shap_payload_json"]
        if isinstance(shap_payload, str):
            shap_payload = json.loads(shap_payload)
        return {
            "id": row["id"],
            "patient_name": inputs.get("patient_name"),
            "user_id": row.get("user_id"),
            "user_email": row.get("user_email"),
            "created_at": row["created_at"],
            "model_name": row["model_name"],
            "predicted_class": int(row["predicted_class"]),
            "predicted_label": row["predicted_label"],
            "probability": row.get("probability"),
            "is_calibrated": bool(row.get("is_calibrated")),
            "risk_tier": row["risk_tier"],
            "is_synthetic_demo": bool(row.get("is_synthetic_demo")),
            "inputs": inputs,
            "top_factors": top_factors,
            "shap_explanation": shap_payload,
        }

    def list_predictions(self, user_id: str | None = None, limit: int = 50) -> list[dict[str, Any]]:
        if self.use_supabase and self.supabase is not None:
            try:
                query = self.supabase.table("prediction_history").select("*").order("created_at", desc=True).limit(limit)
                if user_id:
                    query = query.eq("user_id", user_id)
                res = query.execute()
                if res.data is not None:
                    return [self._hydrate_prediction_row(r) for r in res.data]
            except Exception:
                pass

        with self._connect() as conn:
            if user_id:
                rows = conn.execute(
                    "SELECT * FROM prediction_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
                    (user_id, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM prediction_history ORDER BY created_at DESC LIMIT ?",
                    (limit,),
                ).fetchall()
            return [self._hydrate_prediction_row(dict(r)) for r in rows]

    def get_prediction(self, prediction_id: str) -> dict[str, Any] | None:
        if self.use_supabase and self.supabase is not None:
            try:
                res = self.supabase.table("prediction_history").select("*").eq("id", prediction_id).limit(1).execute()
                if res.data:
                    return self._hydrate_prediction_row(res.data[0])
            except Exception:
                pass

        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM prediction_history WHERE id = ?",
                (prediction_id,),
            ).fetchone()
            return self._hydrate_prediction_row(dict(row)) if row else None

    def save_report_metadata(self, report_meta: dict[str, Any]) -> dict[str, Any]:
        record = {
            "id": report_meta.get("id") or str(uuid.uuid4()),
            "prediction_id": report_meta["prediction_id"],
            "user_id": report_meta.get("user_id"),
            "file_name": report_meta["file_name"],
            "created_at": report_meta.get("created_at") or datetime.now(timezone.utc).isoformat(),
            "model_name": report_meta["model_name"],
            "predicted_label": report_meta["predicted_label"],
        }
        if self.use_supabase and self.supabase is not None:
            try:
                self.supabase.table("saved_reports").insert(record).execute()
            except Exception:
                pass

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO saved_reports (id, prediction_id, user_id, file_name, created_at, model_name, predicted_label)
                VALUES (:id, :prediction_id, :user_id, :file_name, :created_at, :model_name, :predicted_label)
                """,
                record,
            )
        return record

    def list_reports(self, user_id: str | None = None, limit: int = 50) -> list[dict[str, Any]]:
        if self.use_supabase and self.supabase is not None:
            try:
                query = self.supabase.table("saved_reports").select("*").order("created_at", desc=True).limit(limit)
                if user_id:
                    query = query.eq("user_id", user_id)
                res = query.execute()
                if res.data is not None:
                    return res.data
            except Exception:
                pass

        with self._connect() as conn:
            if user_id:
                rows = conn.execute(
                    "SELECT * FROM saved_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
                    (user_id, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM saved_reports ORDER BY created_at DESC LIMIT ?",
                    (limit,),
                ).fetchall()
            return [dict(r) for r in rows]


db_store = DatabaseStore()
