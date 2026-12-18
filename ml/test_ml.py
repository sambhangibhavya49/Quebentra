"""Tests for FINFORGE AI/ML training, artifact loading, and POST /risk/predict."""

from fastapi.testclient import TestClient

from predict import load_model_bundle
from router import app
from train_model import MODEL_PATH, train_and_save

client = TestClient(app)


def test_training_and_artifact_load():
    meta = train_and_save()
    assert MODEL_PATH.exists()
    assert "accuracy" in meta["metrics"]
    assert "roc_auc" in meta["metrics"]
    assert "f1" in meta["metrics"]

    load_model_bundle.cache_clear()
    pipeline, loaded_meta = load_model_bundle()
    assert pipeline is not None
    assert loaded_meta["model_version"] == meta["model_version"]


def test_predict_low_risk_and_high_risk():
    low_risk_payload = {
        "loan_id": "loan_low_001",
        "requested_amount": 50000,
        "tenure_months": 24,
        "monthly_income": 150000,
        "monthly_obligations": 15000,
        "repayment_history_ratio": 0.98,
    }
    res_low = client.post("/risk/predict", json=low_risk_payload)
    assert res_low.status_code == 200
    data_low = res_low.json()
    assert data_low["risk_band"] == "Low"
    assert 0.0 <= data_low["risk_probability"] <= 1.0
    assert len(data_low["explanation"]) == 3
    assert data_low["risk_assessment"]["loan_id"] == "loan_low_001"

    high_risk_payload = {
        "loan_id": "loan_high_001",
        "requested_amount": 200000,
        "tenure_months": 6,
        "monthly_income": 40000,
        "monthly_obligations": 24000,
        "repayment_history_ratio": 0.55,
    }
    res_high = client.post("/risk/predict", json=high_risk_payload)
    assert res_high.status_code == 200
    data_high = res_high.json()
    assert data_high["risk_band"] == "High"
    assert data_high["risk_probability"] > data_low["risk_probability"]
    assert "synthetic demo data" in data_high["disclaimer"].lower()
