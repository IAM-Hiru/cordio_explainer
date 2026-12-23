"""SHAP global feature importance, summary/bar charts, and individual waterfall explanations."""

from __future__ import annotations

import base64
import io
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap

from ml.preprocessing.cleaner import (
    ENGINEERED_FEATURE_COLUMNS,
    FEATURE_HUMAN_LABELS,
    RAW_FEATURE_COLUMNS,
)


def _format_feature_value(feat_name: str, val: float) -> str:
    """Format engineered/raw feature values into readable clinical strings."""
    if feat_name == "age_years":
        return f"{val:.1f} yrs"
    if feat_name == "gender_male":
        return "Male" if val >= 0.5 else "Female"
    if feat_name == "height":
        return f"{val:.0f} cm"
    if feat_name == "weight":
        return f"{val:.1f} kg"
    if feat_name == "bmi":
        return f"{val:.1f} kg/m²"
    if feat_name in {"ap_hi", "ap_lo", "pulse_pressure", "map_bp"}:
        return f"{val:.0f} mmHg"
    if feat_name in {"cholesterol", "gluc"}:
        mapping = {1: "Normal (1)", 2: "Above Normal (2)", 3: "Well Above Normal (3)"}
        return mapping.get(int(round(val)), str(val))
    if feat_name in {"smoke", "alco", "active"}:
        return "Yes (1)" if val >= 0.5 else "No (0)"
    return f"{val:.2f}"


def _build_plain_language_reason(
    feat_name: str,
    formatted_val: str,
    shap_val: float,
) -> str:
    """Generate a non-technical, non-causal explanation for a SHAP contribution."""
    label = FEATURE_HUMAN_LABELS.get(feat_name, feat_name)
    direction = "increased" if shap_val > 0 else "decreased"
    magnitude = abs(shap_val)
    strength = "strongly" if magnitude >= 0.25 else ("moderately" if magnitude >= 0.08 else "slightly")
    return (
        f"{label} ({formatted_val}) {strength} {direction} the model's predicted risk score "
        f"({shap_val:+.3f} contribution). This reflects statistical pattern association in the "
        f"training dataset, not a proven medical cause."
    )


class CardioShapEngine:
    """Encapsulates SHAP global and local explainability for a fitted sklearn Pipeline."""

    def __init__(self, pipeline: Any, background_raw: pd.DataFrame) -> None:
        self.pipeline = pipeline
        self.feature_names = list(ENGINEERED_FEATURE_COLUMNS)
        self.feature_engineer = pipeline.named_steps["features"]
        self.imputer = pipeline.named_steps["imputer"]
        self.scaler = pipeline.named_steps.get("scaler")
        self.clf = pipeline.named_steps["clf"]

        bg_eng = self._transform_to_model_input(background_raw)
        self.background_eng = bg_eng

        clf_name = type(self.clf).__name__
        self._use_xgb_native_contribs = False
        if clf_name == "XGBClassifier":
            try:
                self.explainer_type = "TreeExplainer"
                self.explainer = shap.TreeExplainer(self.clf)
            except ValueError:
                # XGBoost 3.x stores base_score as '[...]' string; use XGBoost's exact C++ TreeSHAP pred_contribs
                self.explainer_type = "XGBoost TreeSHAP"
                self.explainer = None
                self._use_xgb_native_contribs = True
        elif clf_name in {"RandomForestClassifier", "GradientBoostingClassifier"}:
            self.explainer_type = "TreeExplainer"
            self.explainer = shap.TreeExplainer(self.clf)
        elif clf_name == "LogisticRegression":
            self.explainer_type = "LinearExplainer"
            self.explainer = shap.LinearExplainer(self.clf, bg_eng)
        else:
            self.explainer_type = "KernelExplainer"
            bg_sample = shap.sample(bg_eng, min(50, len(bg_eng)), random_state=42)
            self.explainer = shap.KernelExplainer(
                lambda x: self.clf.predict_proba(x)[:, 1],
                bg_sample,
            )

    def _transform_to_engineered_df(self, raw_df: pd.DataFrame) -> pd.DataFrame:
        eng = self.feature_engineer.transform(raw_df[RAW_FEATURE_COLUMNS])
        imputed = self.imputer.transform(eng)
        return pd.DataFrame(imputed, columns=self.feature_names, index=raw_df.index)

    def _transform_to_model_input(self, raw_df: pd.DataFrame) -> np.ndarray:
        eng_df = self._transform_to_engineered_df(raw_df)
        if self.scaler is not None:
            return self.scaler.transform(eng_df)
        return eng_df.to_numpy(dtype=float)

    def _extract_positive_class_shap(self, raw_df: pd.DataFrame) -> tuple[np.ndarray, float]:
        model_x = self._transform_to_model_input(raw_df)
        if self._use_xgb_native_contribs:
            import xgboost as xgb

            booster = self.clf.get_booster()
            dmat = xgb.DMatrix(model_x, feature_names=booster.feature_names)
            contribs = booster.predict(dmat, pred_contribs=True)
            vals = np.asarray(contribs[:, :-1], dtype=float)
            base = float(contribs[0, -1])
            return vals, base

        shap_vals = self.explainer.shap_values(model_x)
        expected = self.explainer.expected_value

        # Handle binary tree outputs across shap/sklearn versions:
        # 1) list of two 2D arrays [class0, class1]
        # 2) 3D array (n_samples, n_features, 2)
        # 3) 2D array (n_samples, n_features)
        if isinstance(shap_vals, list):
            vals = np.asarray(shap_vals[1], dtype=float)
            base = float(expected[1]) if isinstance(expected, (list, np.ndarray)) else float(expected)
        else:
            arr = np.asarray(shap_vals, dtype=float)
            if arr.ndim == 3:
                vals = arr[:, :, 1]
                base = float(expected[1]) if isinstance(expected, (list, np.ndarray)) and len(np.atleast_1d(expected)) > 1 else float(np.atleast_1d(expected)[0])
            else:
                vals = arr
                base = float(np.atleast_1d(expected)[0]) if isinstance(expected, (list, np.ndarray)) else float(expected)
        return vals, base

    def compute_global_summary(
        self,
        eval_raw_df: pd.DataFrame,
        plots_dir: Path | None = None,
        max_samples: int = 800,
    ) -> dict[str, Any]:
        """Compute global mean |SHAP|, summary beeswarm samples, and generate static PNG plots."""
        sample_df = eval_raw_df.sample(n=min(max_samples, len(eval_raw_df)), random_state=42).reset_index(drop=True)
        eng_df = self._transform_to_engineered_df(sample_df)
        shap_matrix, base_val = self._extract_positive_class_shap(sample_df)

        mean_abs = np.mean(np.abs(shap_matrix), axis=0)
        order = np.argsort(mean_abs)[::-1]

        global_importance = []
        beeswarm_summary = []
        for idx in order:
            feat = self.feature_names[idx]
            label = FEATURE_HUMAN_LABELS.get(feat, feat)
            feat_shaps = shap_matrix[:, idx]
            feat_vals = eng_df[feat].to_numpy(dtype=float)

            global_importance.append(
                {
                    "feature": feat,
                    "label": label,
                    "mean_abs_shap": round(float(mean_abs[idx]), 5),
                    "mean_signed_shap": round(float(np.mean(feat_shaps)), 5),
                    "positive_impact_pct": round(100.0 * float(np.mean(feat_shaps > 0)), 1),
                }
            )

            # Sample up to 60 points for frontend interactive summary visualization
            sub_idx = np.linspace(0, len(feat_shaps) - 1, min(60, len(feat_shaps)), dtype=int)
            f_min, f_max = float(np.min(feat_vals)), float(np.max(feat_vals))
            denom = (f_max - f_min) if (f_max - f_min) > 1e-9 else 1.0
            beeswarm_summary.append(
                {
                    "feature": feat,
                    "label": label,
                    "points": [
                        {
                            "shap_value": round(float(feat_shaps[j]), 4),
                            "feature_value": round(float(feat_vals[j]), 2),
                            "normalized_value": round(float((feat_vals[j] - f_min) / denom), 3),
                        }
                        for j in sub_idx
                    ],
                }
            )

        plot_paths: dict[str, str] = {}
        if plots_dir is not None:
            plots_dir.mkdir(parents=True, exist_ok=True)
            labeled_eng = eng_df.rename(columns=FEATURE_HUMAN_LABELS)

            # Global SHAP Bar Plot
            fig_bar, ax_bar = plt.subplots(figsize=(9, 5.5), dpi=160)
            shap.summary_plot(
                shap_matrix,
                labeled_eng,
                plot_type="bar",
                show=False,
                color="#0891B2",
                max_display=14,
            )
            plt.title("Global Feature Importance (Mean |SHAP Value|)", fontsize=12, fontweight="bold", color="#0A192F")
            plt.tight_layout()
            bar_path = plots_dir / "shap_global_bar.png"
            plt.savefig(bar_path, bbox_inches="tight", dpi=160)
            plt.close("all")
            plot_paths["bar_plot"] = str(bar_path)

            # Global SHAP Beeswarm Summary Plot
            plt.figure(figsize=(9.5, 6), dpi=160)
            shap.summary_plot(
                shap_matrix,
                labeled_eng,
                show=False,
                max_display=14,
            )
            plt.title("SHAP Summary Plot (Feature Impact on Model Output)", fontsize=12, fontweight="bold", color="#0A192F")
            plt.tight_layout()
            summary_path = plots_dir / "shap_global_summary.png"
            plt.savefig(summary_path, bbox_inches="tight", dpi=160)
            plt.close("all")
            plot_paths["summary_plot"] = str(summary_path)

        return {
            "explainer_type": self.explainer_type,
            "base_value": round(base_val, 5),
            "sample_size": int(len(sample_df)),
            "global_importance": global_importance,
            "beeswarm_summary": beeswarm_summary,
            "plot_paths": plot_paths,
        }

    def explain_single(self, raw_record: dict[str, Any]) -> dict[str, Any]:
        """Compute local SHAP values, waterfall plot PNG (base64), and user-friendly explanations."""
        raw_df = pd.DataFrame([{col: raw_record[col] for col in RAW_FEATURE_COLUMNS}])
        eng_df = self._transform_to_engineered_df(raw_df)
        shap_matrix, base_val = self._extract_positive_class_shap(raw_df)
        shap_row = shap_matrix[0]
        eng_row = eng_df.iloc[0]

        contributions = []
        for idx, feat in enumerate(self.feature_names):
            val = float(eng_row[feat])
            s_val = float(shap_row[idx])
            formatted_val = _format_feature_value(feat, val)
            contributions.append(
                {
                    "feature": feat,
                    "label": FEATURE_HUMAN_LABELS.get(feat, feat),
                    "value": round(val, 3),
                    "formatted_value": formatted_val,
                    "shap_value": round(s_val, 5),
                    "abs_shap": round(abs(s_val), 5),
                    "direction": "risk_increasing" if s_val >= 0 else "risk_decreasing",
                    "explanation": _build_plain_language_reason(feat, formatted_val, s_val),
                }
            )

        contributions.sort(key=lambda item: item["abs_shap"], reverse=True)
        positive_factors = [c for c in contributions if c["shap_value"] > 0]
        negative_factors = [c for c in contributions if c["shap_value"] < 0]

        # Build waterfall PNG bytes (both for UI preview & PDF report)
        waterfall_png_bytes = self._render_waterfall_png(
            shap_row=shap_row,
            base_val=base_val,
            eng_row=eng_row,
        )
        waterfall_b64 = base64.b64encode(waterfall_png_bytes).decode("ascii")

        top_pos = positive_factors[:3]
        top_neg = negative_factors[:2]
        summary_parts = []
        if top_pos:
            pos_names = ", ".join(f"{c['label']} ({c['formatted_value']})" for c in top_pos)
            summary_parts.append(f"Factors associated with a higher predicted risk score: {pos_names}.")
        if top_neg:
            neg_names = ", ".join(f"{c['label']} ({c['formatted_value']})" for c in top_neg)
            summary_parts.append(f"Factors associated with a lower predicted risk score: {neg_names}.")
        summary_parts.append(
            "Note: SHAP contributions describe how input values shifted this statistical model's output and do not establish medical causation."
        )

        return {
            "explainer_type": self.explainer_type,
            "base_value": round(base_val, 5),
            "model_output_value": round(float(base_val + np.sum(shap_row)), 5),
            "contributions": contributions,
            "positive_contributions": positive_factors,
            "negative_contributions": negative_factors,
            "plain_language_summary": " ".join(summary_parts),
            "waterfall_plot_base64": waterfall_b64,
        }

    def _render_waterfall_png(
        self,
        shap_row: np.ndarray,
        base_val: float,
        eng_row: pd.Series,
    ) -> bytes:
        """Render a clean SHAP waterfall figure as PNG bytes."""
        labeled_names = [
            f"{FEATURE_HUMAN_LABELS.get(f, f)} = {_format_feature_value(f, float(eng_row[f]))}"
            for f in self.feature_names
        ]
        exp = shap.Explanation(
            values=shap_row,
            base_values=base_val,
            data=eng_row.to_numpy(dtype=float),
            feature_names=labeled_names,
        )
        plt.figure(figsize=(8.8, 5.4), dpi=160)
        shap.plots.waterfall(exp, max_display=10, show=False)
        plt.title("Individual SHAP Waterfall Explanation", fontsize=11, fontweight="bold", color="#0A192F")
        plt.tight_layout()
        buf = io.BytesIO()
        plt.savefig(buf, format="png", bbox_inches="tight", dpi=160)
        plt.close("all")
        buf.seek(0)
        return buf.read()
