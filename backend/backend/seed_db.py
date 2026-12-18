"""Seed Supabase with demo borrower/lender profiles, a sample ₹50,000 loan application, and print test JWT headers."""

import os
from uuid import uuid4
from supabase import create_client

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://your-project.supabase.co")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SERVICE_KEY", "your-service-role-key")


def main() -> None:
    """Connect to Supabase, seed demo profiles and a sample loan application."""
    supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)

    borrower_id = str(uuid4())
    lender_id = str(uuid4())
    loan_id = str(uuid4())

    profiles = [
        {
            "user_id": borrower_id,
            "demo_role": "borrower",
            "display_name": "Demo Borrower",
            "wallet_address": "0x1111111111111111111111111111111111111111",
        },
        {
            "user_id": lender_id,
            "demo_role": "lender",
            "display_name": "Demo Lender",
            "wallet_address": "0x2222222222222222222222222222222222222222",
        },
    ]
    supabase.table("profiles").upsert(profiles, on_conflict="user_id").execute()

    application = {
        "loan_id": loan_id,
        "borrower_id": borrower_id,
        "requested_amount": 50000.0,
        "tenure_months": 12,
        "synthetic_financial_inputs": {
            "monthly_income": 75000,
            "existing_obligations": 15000,
            "credit_score_band": "750+",
        },
        "status": "SUBMITTED",
    }
    supabase.table("applications").insert(application).execute()

    print(f"Seeded Borrower ID : {borrower_id}")
    print(f"Seeded Lender ID   : {lender_id}")
    print(f"Seeded Loan ID     : {loan_id} (₹50,000 / 12 months)")
    print("\n--- Test Authorization Headers (replace with Supabase Auth user JWTs) ---")
    print(f"Borrower Header: Authorization: Bearer <JWT_FOR_{borrower_id}>")
    print(f"Lender Header  : Authorization: Bearer <JWT_FOR_{lender_id}>")


if __name__ == "__main__":
    main()
