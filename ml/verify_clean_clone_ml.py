"""Clean-repo & README dry-run check for FINFORGE AI/ML module."""

import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
ML_DIR = ROOT_DIR / "ml"


def check_gitignore() -> None:
    gitignore = (ROOT_DIR / ".gitignore").read_text(encoding="utf-8")
    for pattern in (".env", "__pycache__/", ".venv/", "ml/artifacts/*.joblib"):
        assert pattern in gitignore, f"Missing {pattern} in .gitignore"


def run_fresh_ml_commands() -> None:
    for cmd in (
        [sys.executable, "generate_data.py"],
        [sys.executable, "train_model.py"],
        [sys.executable, "-m", "pytest", "test_ml.py", "-v"],
    ):
        subprocess.run(cmd, cwd=ML_DIR, check=True)


def main() -> None:
    check_gitignore()
    run_fresh_ml_commands()
    print("CLEAN CLONE ML DRY-RUN PASSED.")


if __name__ == "__main__":
    main()
