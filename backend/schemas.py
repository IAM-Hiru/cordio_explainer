"""Pydantic request and response schemas with clinical range validation."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field, model_validator


class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class HealthAssessmentInput(BaseModel):
    """Input schema strictly matching the 11 Kaggle cardiovascular dataset features plus display name."""

    patient_name: Optional[str] = Field(
        default=None,
        max_length=120,
        description="Optional patient or participant name for display and reports.",
    )
    age_years: Optional[float] = Field(
        default=None,
        ge=18.0,
        le=110.0,
        description="Age in years (converted to days to match original dataset).",
    )
    age: Optional[int] = Field(
        default=None,
        ge=6570,
        le=40177,
        description="Age in days (original dataset unit).",
    )
    gender: Literal[1, 2] = Field(..., description="1 = Female, 2 = Male")
    height: float = Field(..., ge=100.0, le=250.0, description="Height in centimeters (cm)")
    weight: float = Field(..., ge=30.0, le=250.0, description="Weight in kilograms (kg)")
    ap_hi: int = Field(..., ge=60, le=260, description="Systolic blood pressure (mmHg)")
    ap_lo: int = Field(..., ge=30, le=180, description="Diastolic blood pressure (mmHg)")
    cholesterol: Literal[1, 2, 3] = Field(
        ...,
        description="1 = Normal, 2 = Above normal, 3 = Well above normal",
    )
    gluc: Literal[1, 2, 3] = Field(
        ...,
        description="1 = Normal, 2 = Above normal, 3 = Well above normal",
    )
    smoke: Literal[0, 1] = Field(..., description="0 = Non-smoker, 1 = Smoker")
    alco: Literal[0, 1] = Field(..., description="0 = No alcohol, 1 = Alcohol intake")
    active: Literal[0, 1] = Field(..., description="0 = Inactive, 1 = Physically active")
    is_synthetic_demo: bool = Field(
        default=False,
        description="Explicitly flag synthetic demonstration/test records.",
    )
    save_to_history: bool = Field(
        default=True,
        description="Whether to persist this assessment in prediction history.",
    )

    @model_validator(mode="after")
    def validate_clinical_relationships(self) -> "HealthAssessmentInput":
        if self.patient_name is not None:
            cleaned_name = self.patient_name.strip()
            self.patient_name = cleaned_name if cleaned_name else None

        if self.age_years is None and self.age is None:
            raise ValueError("Provide either `age_years` (18-110) or `age` in days.")
        if self.age is None and self.age_years is not None:
            self.age = int(round(self.age_years * 365.25))
        if self.age_years is None and self.age is not None:
            self.age_years = round(self.age / 365.25, 2)

        if self.ap_hi <= self.ap_lo:
            raise ValueError(
                "Systolic blood pressure (`ap_hi`) must be strictly greater than diastolic blood pressure (`ap_lo`)."
            )
        if (self.ap_hi - self.ap_lo) < 10:
            raise ValueError(
                "Pulse pressure (`ap_hi - ap_lo`) must be at least 10 mmHg to be physiologically valid."
            )
        return self

    def to_raw_model_dict(self) -> dict[str, float | int]:
        return {
            "age": int(self.age),
            "gender": int(self.gender),
            "height": float(self.height),
            "weight": float(self.weight),
            "ap_hi": int(self.ap_hi),
            "ap_lo": int(self.ap_lo),
            "cholesterol": int(self.cholesterol),
            "gluc": int(self.gluc),
            "smoke": int(self.smoke),
            "alco": int(self.alco),
            "active": int(self.active),
        }
