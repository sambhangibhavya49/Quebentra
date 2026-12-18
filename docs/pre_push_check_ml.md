# Final Git Pre-Push Check (`pre_push_check_ml.md`)

Run these 5 checks before your final `git commit` and `git push`:

1. **Verify ML scripts & tests pass:**
   ```bash
   cd ml && python generate_data.py && python train_model.py && python -m pytest test_ml.py -v
   ```
2. **Verify backend integration & E2E smoke tests pass:**
   ```bash
   cd backend && python -m pytest tests/test_integration_ml.py tests/test_e2e_demo_flow.py -v
   ```
3. **Verify hygiene & clean-clone checks pass:**
   ```bash
   python ml/final_hygiene_check.py && python ml/verify_clean_clone_ml.py
   ```
4. **Verify `README.md` & docs:**
   - Confirm `README.md` has exact ML setup, training, and test commands.
   - Confirm `docs/ML_MODEL_NOTES.md` and `docs/LIMITATIONS_ML.md` clearly state synthetic demonstration labels only (no real credit decision or fairness claims).
5. **Check `git status` before committing:**
   ```bash
   git status -s
   ```
   Confirm no `.env` or unintended scratch files are staged, then commit and push.
