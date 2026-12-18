"""Append-only loan_events audit log with hash-chain linking."""

import hashlib
import json
from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4
from supabase import Client


def append_loan_event(
    supabase: Client,
    loan_id: UUID,
    event_type: str,
    payload: dict[str, Any],
    tx_hash: str | None = None,
) -> dict[str, Any]:
    """Append a hash-chained event to `loan_events`."""
    prev_res = (
        supabase.table("loan_events")
        .select("event_hash")
        .eq("loan_id", str(loan_id))
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    previous_hash = prev_res.data[0]["event_hash"] if prev_res.data else "0" * 64

    payload_bytes = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    payload_hash = hashlib.sha256(payload_bytes).hexdigest()
    event_hash = hashlib.sha256((payload_hash + previous_hash).encode("utf-8")).hexdigest()

    record = {
        "event_id": str(uuid4()),
        "loan_id": str(loan_id),
        "event_type": event_type,
        "payload_hash": payload_hash,
        "previous_hash": previous_hash,
        "event_hash": event_hash,
        "tx_hash": tx_hash,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = supabase.table("loan_events").insert(record).execute()
    return res.data[0] if res.data else record
