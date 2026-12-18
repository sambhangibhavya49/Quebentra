#!/usr/bin/env bash
set -euo pipefail

echo "Running FINFORGE Smart Lending MVP verification tests..."
pytest tests/test_main.py -v
