"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2 } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";

export default function LenderReviewQueuePage() {
  const router = useRouter();
  const [loanId, setLoanId] = useState("loan_001");

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="glass-card p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Lender Review Queue</h1>
              <p className="text-xs text-slate-400">
                Select a loan ID to inspect ML risk prediction and issue KFS v1.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/lender/review/${encodeURIComponent(loanId.trim() || "loan_001")}`);
            }}
            className="mt-6 flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={loanId}
              onChange={(e) => setLoanId(e.target.value)}
              placeholder="loan_001"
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
