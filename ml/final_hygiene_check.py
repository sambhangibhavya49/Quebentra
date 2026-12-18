"""Final boundary & repo hygiene scan for FINFORGE AI/ML module."""

from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]

REQUIRED_FILES = [
    ROOT_DIR / "ml" / "generate_data.py",
    ROOT_DIR / "ml" / "train_model.py",
    ROOT_DIR / "ml" / "predict.py",
    ROOT_DIR / "ml" / "router.py",
    ROOT_DIR / "ml" / "test_ml.py",
    ROOT_DIR / "ml" / "artifacts" / "risk_model.joblib",
    ROOT_DIR / "ml" / "artifacts" / "model_metadata.json",
    ROOT_DIR / "docs" / "ML_MODEL_NOTES.md",
    ROOT_DIR / "docs" / "LIMITATIONS_ML.md",
]


def main() -> None:
    for path in REQUIRED_FILES:
        assert path.exists(), f"Missing required file: {path}"
        assert path.stat().st_size > 0, f"Empty required file: {path}"

    # Confirm no real-money payment SDKs in requirements
    for req_file in (ROOT_DIR / "ml" / "requirements.txt", ROOT_DIR / "backend" / "requirements.txt"):
        text = req_file.read_text(encoding="utf-8").lower()
        for banned in ("razorpay", "stripe", "paytm", "cashfree"):
            assert banned not in text, f"Unexpected payment SDK {banned} in {req_file}"

    print("FINAL HYGIENE CHECK PASSED: All required ML artifacts present and non-empty.")


if __name__ == "__main__":
    main()
