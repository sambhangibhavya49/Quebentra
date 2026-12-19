"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import {
  FilePlus2,
  ShieldAlert,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ApiError, lendingApi } from "@/services/api";
import { formatINRFromPaise } from "@/lib/format";
import { setActiveLoanId } from "@/lib/active-loan";
import type { ApplicationResponse } from "@/types/lending";

const applySchema = z.object({
  requested_amount_inr: z.coerce
    .number()
    .min(5000, "Minimum synthetic principal is ₹5,000")
    .max(5000000, "Maximum synthetic principal is ₹50,00,000"),
  tenure_months: z.coerce.number().int().min(3, "Minimum 3 months").max(60, "Max 60 months"),
  purpose: z.string().min(2, "Select a synthetic loan purpose"),
  monthly_income_inr: z.coerce.number().min(5000, "Minimum monthly income is ₹5,000"),
  monthly_obligations_inr: z.coerce.number().min(0, "Cannot be negative"),
  repayment_history_ratio: z.coerce
    .number()
    .min(0, "Must be between 0.00 and 1.00")
    .max(1, "Must be between 0.00 and 1.00"),
});

type ApplyFormValues = z.infer<typeof applySchema>;

export default function BorrowerApplyPage() {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ApplicationResponse | null>(null);
  const [isStub, setIsStub] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ApplyFormValues>({
    resolver: zodResolver(applySchema),
    defaultValues: {
      requested_amount_inr: 50000,
      tenure_months: 12,
      purpose: "WORKING_CAPITAL",
      monthly_income_inr: 85000,
      monthly_obligations_inr: 15000,
      repayment_history_ratio: 0.94,
    },
  });

  const watchedPrincipal = watch("requested_amount_inr");
  const watchedIncome = watch("monthly_income_inr");
  const watchedObligations = watch("monthly_obligations_inr");

  const onSubmit = async (values: ApplyFormValues) => {
    setSubmitting(true);
    setErrorMsg(null);
    setIsStub(false);

    try {
      const loanId = `loan_${Date.now()}`;
      const payload = {
        loan_id: loanId,
        requested_amount: values.requested_amount_inr,
        tenure_months: values.tenure_months,
        monthly_income: values.monthly_income_inr,
        monthly_obligations: values.monthly_obligations_inr,
        repayment_history_ratio: values.repayment_history_ratio,
      };

      const res = await lendingApi.createApplication(payload);
      const raw = res as unknown as { status?: string };
      if (raw.status === "stub") {
        setIsStub(true);
        setActiveLoanId(res.loan_id);
        setResult({
          application_id: "app_001",
          loan_id: loanId,
          borrower_id: "usr_borrower_001",
          requested_amount_paise: Math.round(values.requested_amount_inr * 100),
          tenure_months: values.tenure_months,
          purpose: values.purpose,
          monthly_income_paise: Math.round(values.monthly_income_inr * 100),
          monthly_obligations_paise: Math.round(values.monthly_obligations_inr * 100),
          repayment_history_ratio: values.repayment_history_ratio,
          created_at: new Date().toISOString(),
        });
      } else {
        setActiveLoanId(res.loan_id);
        setResult({
          ...res,
          requested_amount_paise: Math.round(values.requested_amount_inr * 100),
          tenure_months: values.tenure_months,
          purpose: values.purpose,
          monthly_income_paise: Math.round(values.monthly_income_inr * 100),
          monthly_obligations_paise: Math.round(values.monthly_obligations_inr * 100),
          repayment_history_ratio: values.repayment_history_ratio,
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setErrorMsg(
          `Access denied (${err.status}): ${err.detail}. Please sign in with Borrower permissions.`
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Failed to submit application.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const targetLoanId = result?.loan_id || result?.application_id || "";

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            Screen 02 • Borrower Application
          </span>
          <h1 className="mt-1 text-3xl font-bold text-white">
            Submit Synthetic Loan Application
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Sends synthetic financial indicators to{" "}
            <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-cyan-300">
              POST /applications
            </code>{" "}
            for AI risk scoring and lender review.
          </p>
        </motion.div>

        {/* Strict Synthetic Data Guardrail */}
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 text-xs text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <strong>Strict Privacy Guardrail — Synthetic Data Only:</strong> Do NOT enter
            real Aadhaar numbers, PAN cards, bank account numbers, or personal PII. All values
            below are synthetic prototype inputs.
          </div>
        </div>

        {errorMsg && (
          <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="glass-card mt-6 p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Requested Principal (INR)
              </label>
              <input
                type="number"
                step="500"
                {...register("requested_amount_inr")}
                className="glass-input tabular-mono"
              />
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                Converted:{" "}
                {formatINRFromPaise(Math.round((Number(watchedPrincipal) || 0) * 100))} (
                {Math.round((Number(watchedPrincipal) || 0) * 100)} paise)
              </div>
              {errors.requested_amount_inr && (
                <p className="mt-1 text-xs text-rose-400">
                  {errors.requested_amount_inr.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Tenure (Months)
              </label>
              <input
                type="number"
                {...register("tenure_months")}
                className="glass-input tabular-mono"
              />
              {errors.tenure_months && (
                <p className="mt-1 text-xs text-rose-400">{errors.tenure_months.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Synthetic Monthly Income (INR)
              </label>
              <input
                type="number"
                step="1000"
                {...register("monthly_income_inr")}
                className="glass-input tabular-mono"
              />
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {formatINRFromPaise(Math.round((Number(watchedIncome) || 0) * 100))} / mo
              </div>
              {errors.monthly_income_inr && (
                <p className="mt-1 text-xs text-rose-400">
                  {errors.monthly_income_inr.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Existing Monthly Obligations (INR)
              </label>
              <input
                type="number"
                step="500"
                {...register("monthly_obligations_inr")}
                className="glass-input tabular-mono"
              />
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {formatINRFromPaise(Math.round((Number(watchedObligations) || 0) * 100))} / mo
              </div>
              {errors.monthly_obligations_inr && (
                <p className="mt-1 text-xs text-rose-400">
                  {errors.monthly_obligations_inr.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Synthetic Repayment History Ratio (0.00 – 1.00)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1"
                {...register("repayment_history_ratio")}
                className="glass-input tabular-mono"
              />
              {errors.repayment_history_ratio && (
                <p className="mt-1 text-xs text-rose-400">
                  {errors.repayment_history_ratio.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Synthetic Loan Purpose
              </label>
              <select {...register("purpose")} className="glass-input">
                <option value="WORKING_CAPITAL">Working Capital (Synthetic)</option>
                <option value="EQUIPMENT_UPGRADE">Equipment Upgrade (Synthetic)</option>
                <option value="INVENTORY_EXPANSION">Inventory Expansion (Synthetic)</option>
                <option value="EDUCATION_SKILL">Skill / Education (Synthetic)</option>
              </select>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5">
            <div className="text-xs text-slate-400">
              All amounts are converted to integer <span className="font-mono">paise</span> before
              submission.
            </div>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FilePlus2 className="h-4 w-4" />
              )}
              {submitting ? "Submitting Application..." : "Submit Synthetic Application"}
            </button>
          </div>
        </form>

        {result && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card mt-6 border-emerald-500/40 bg-emerald-950/15 p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Application Recorded {isStub ? "(Backend Stub Mode)" : ""}
                  </h3>
                  <p className="font-mono text-xs text-slate-300">
                    Application ID: {result.application_id} • Loan ID: {targetLoanId}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={`/lender/review/${targetLoanId}`}
                  className="btn-primary !py-2 text-xs"
                >
                  Proceed to Lender Review
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={`/borrower/dashboard/${targetLoanId}`}
                  className="btn-secondary !py-2 text-xs"
                >
                  Open Dashboard
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </ProtectedRoute>
  );
}
