FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# libgomp1 is required by XGBoost / scikit-learn OpenMP
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY backend/ ./backend/
COPY ml/ ./ml/
COPY reports/.gitkeep ./reports/.gitkeep

# Verify saved model and SHAP background load cleanly with installed ML libraries
RUN python -c "from backend.main import load_ml_artifacts; load_ml_artifacts(); print('ML artifacts verified OK')"

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
