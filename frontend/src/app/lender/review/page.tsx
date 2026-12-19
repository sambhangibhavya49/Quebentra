"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Loader2 } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { lendingApi } from "@/services/api";
import type { RiskPredictRequest } from "@/types/lending";

export default function LenderReviewQueuePage() {
  const router = useRouter();
  const [loanId, setLoanId] = useState("");
  const [applications, setApplications] = useState<RiskPredictRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    lendingApi
      .listApplications()
      .then((res) => {
        if (!active) return;
        setApplications(res.applications || []);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : "Failed to load applications.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ProtectedRoute allowedRoles={["lender"]}>
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="glass-card p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Lender Review Queue</h1>
              <p className="text-xs text-slate-400">
                Select a submitted loan to inspect ML risk prediction and issue KFS v1.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {loading && (
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                Loading submitted applications...
              </div>
            )}
            {errorMsg && (
              <p className="text-sm text-amber-400">{errorMsg}</p>
            )}
            {!loading && applications.length === 0 && !errorMsg && (
              <p className="text-sm text-slate-400">
                No submitted applications yet. Submit one as a Borrower or enter a loan ID below.
              </p>
            )}
            {applications.map((app) => (
              <Link
                key={app.loan_id}
                href={`/lender/review/${encodeURIComponent(app.loan_id)}`}
                className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-900/60 p-4 transition hover:border-cyan-500/60"
              >
                <div>
                  <div className="font-mono text-sm font-semibold text-white">
                    {app.loan_id}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    ₹{app.requested_amount.toLocaleString("en-IN")} • {app.tenure_months} months •
                    Income ₹{app.monthly_income.toLocaleString("en-IN")}/mo
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-cyan-400" />
              </Link>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!loanId.trim()) return;
              router.push(`/lender/review/${encodeURIComponent(loanId.trim())}`);
            }}
            className="mt-6 flex flex-col gap-3 border-t border-slate-800 pt-6 sm:flex-row"
          >
            <input
              type="text"
              value={loanId}
              onChange={(e) => setLoanId(e.target.value)}
              placeholder="Enter loan ID (e.g., loan_1797...)"
              className="glass-input tabular-mono flex-1"
            />
            <button type="submit" className="btn-primary">
              Open Review
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </ProtectedRoute>
  );
}
