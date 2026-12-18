"use client";

import React from "react";
import { CheckCircle2, ShieldAlert, AlertTriangle } from "lucide-react";
import { normalizeStatus } from "@/lib/format";
import type { RiskBand, VerificationStatus } from "@/types/lending";

export function VerificationBadge({
  status,
  size = "md",
}: {
  status: VerificationStatus | string;
  size?: "sm" | "md" | "lg";
}) {
  const normalized = normalizeStatus(status);
  const sizeClass =
    size === "lg"
      ? "px-4 py-2 text-sm"
      : size === "sm"
      ? "px-2.5 py-0.5 text-[11px]"
      : "px-3 py-1 text-xs";

  if (normalized === "PASS") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 font-mono font-semibold text-emerald-300 ${sizeClass}`}
      >
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
        PASS
      </span>
    );
  }

  if (normalized === "BLOCK") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-500/15 font-mono font-semibold text-rose-300 ${sizeClass}`}
      >
        <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
        BLOCK
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 font-mono font-semibold text-amber-300 ${sizeClass}`}
    >
      <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
      REVIEW_REQUIRED
    </span>
  );
}

export function RiskBandBadge({ band }: { band: RiskBand | string }) {
  const upper = band.toUpperCase();
  if (upper === "LOW") {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-300">
        LOW RISK
      </span>
    );
  }
  if (upper === "MEDIUM") {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-semibold text-amber-300">
        MEDIUM RISK
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 font-mono text-xs font-semibold text-rose-300">
      HIGH RISK
    </span>
  );
}
