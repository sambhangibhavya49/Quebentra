"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  FileKey2,
  Sparkles,
  AlertCircle,
  ArrowRight,
  Loader2,
  Database,
} from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RiskAnalysisPanel } from "@/components/RiskAnalysisPanel";
import { ApiError, lendingApi } from "@/services/api";
import { calculateMonthlyEMI, formatINRFromPaise, truncateHash } from "@/lib/format";
import type { KFSRecord, LoanDecisionResponse, RiskPrediction } from "@/types/lending";

export default function LenderReviewDetailPage() {
  const params = useParams<{ id: string }>();
  const loanId = params?.id || "loan_001";

  const [riskLoading, setRiskLoading] = useState(false);
  const [prediction, setPrediction] = useState<RiskPrediction | null>(null);

  const [decisionReason, setDecisionReason] = useState(
    "Synthetic repayment history (0.94) and low DTI satisfy underwriting policy."
  );
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionResult, setDecisionResult] = useState<LoanDecisionResponse | null>(null);

  const [principalInr, setPrincipalInr] = useState(50000);
  const [tenureMonths, setTenureMonths] = useState(12);
  const [aprPercent, setAprPercent] = useState(18.5);
  const [processingFeeInr, setProcessingFeeInr] = useState(999);

  const [kfsLoading, setKfsLoading] = useState(false);
  const [kfsResult, setKfsResult] = useState<KFSRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stubNotice, setStubNotice] = useState(false);

  const runRiskPrediction = async () => {
    setRiskLoading(true);
    setErrorMsg(null);
    try {
      const appData = await lendingApi.getApplication(loanId);
      setPrincipalInr(appData.requested_amount);
      setTenureMonths(appData.tenure_months);

      const res = await lendingApi.predictRisk(appData);
      const raw = res as unknown as {
        status?: string;
        risk_probability?: number;
        test_metric?: Record<string, number> | string;
        explanation?: Array<{ feature: string; impact: number; direction: string }>;
        risk_assessment?: { evaluated_at?: string };
      };
      if (raw.status === "stub") {
        setStubNotice(true);
        setPrediction({
          application_id: loanId,
          risk_score: 0.18,
          risk_band: "LOW",
          recommended_apr_percent: "18.50",
          model_version: "v1.0-logreg",
          model_type: "LogisticRegression + StandardScaler",
          test_metric: "Accuracy: 91.2%",
          top_features: [],
          predicted_at: new Date().toISOString(),
        });
      } else {
        const metricText =
          typeof raw.test_metric === "object" && raw.test_metric !== null
            ? `Accuracy: ${(Number(raw.test_metric.accuracy ?? 0) * 100).toFixed(2)}% | ROC-AUC: ${raw.test_metric.roc_auc ?? "N/A"}`
            : String(raw.test_metric ?? "");
        setPrediction({
          ...res,
          application_id: res.loan_id || loanId,
          risk_score: typeof raw.risk_probability === "number" ? raw.risk_probability : res.risk_score ?? 0,
          test_metric: metricText,
          top_features:
            res.top_features ||
            (raw.explanation || []).map((f) => ({
              feature: f.feature,
              label: f.feature,
              value: 0,
              impact: f.impact,
            })),
          predicted_at: raw.risk_assessment?.evaluated_at || res.predicted_at || new Date().toISOString(),
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to run ML risk prediction.");
    } finally {
      setRiskLoading(false);
    }
  };

  useEffect(() => {
    runRiskPrediction();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanId]);

  const handleDecision = async (decision: "APPROVED" | "REJECTED") => {
    setDecisionLoading(true);
    setErrorMsg(null);
    try {
      const res = await lendingApi.submitLoanDecision(loanId, {
        decision,
        reason: decisionReason,
        approved_principal_paise: Math.round(principalInr * 100),
        approved_apr_percent: aprPercent,
        approved_tenure_months: tenureMonths,
      });
      const raw = res as unknown as { status?: string };
      if (raw.status === "stub") {
        setStubNotice(true);
        setDecisionResult({
          loan_id: loanId,
          decision,
          reason: decisionReason,
          decided_at: new Date().toISOString(),
          tx_hash: "0x7f9a...stub_approve_tx",
        });
      } else {
        setDecisionResult(res);
      }
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setErrorMsg(`Access denied (${err.status}): ${err.detail}. Lender role required.`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Decision submission failed.");
      }
    } finally {
      setDecisionLoading(false);
    }
  };

  const handleGenerateKfs = async () => {
    setKfsLoading(true);
    setErrorMsg(null);
    try {
      const principal_paise = Math.round(principalInr * 100);
      const processing_fee_paise = Math.round(processingFeeInr * 100);
      const res = await lendingApi.generateKfs(loanId, {
        principal_paise,
        apr_percent: aprPercent,
        interest_rate_percent: aprPercent,
        rate_type: "reducing",
        processing_fee_paise,
        other_disclosed_charges_paise: 0,
        tenure_months: tenureMonths,
        penal_charges_percent: 2.0,
        repayment_frequency: "MONTHLY",
      });
      const raw = res as unknown as { status?: string };
      if (raw.status === "stub") {
        setStubNotice(true);
        const emi_paise = calculateMonthlyEMI(principal_paise, aprPercent, tenureMonths);
        setKfsResult({
          kfs_id: `kfs_${loanId}_v1`,
          loan_id: loanId,
          version: 1,
          principal_paise,
          apr_percent: aprPercent.toFixed(2),
          interest_rate_percent: aprPercent.toFixed(2),
          rate_type: "reducing",
          tenure_months: tenureMonths,
          emi_paise,
          processing_fee_paise,
          other_disclosed_charges_paise: 0,
          penal_charges_percent: "2.00",
          repayment_frequency: "MONTHLY",
          repayment_schedule_summary: `${tenureMonths} monthly installments of ${formatINRFromPaise(emi_paise)}`,
          total_repayable_paise: emi_paise * tenureMonths + processing_fee_paise,
          ipfs_cid: "QmFinforgeKfsV1StubCid001",
          sha256_hash:
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        });
      } else {
        setKfsResult(res);
      }
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setErrorMsg(`Access denied (${err.status}): ${err.detail}. Lender role required.`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Failed to generate KFS v1.");
      }
    } finally {
      setKfsLoading(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
              Screen 03 • Lender Review &amp; KFS v1 Issuance
            </span>
            <h1 className="mt-1 text-3xl font-bold text-white">
              Loan Underwriting: <span className="font-mono text-cyan-300">{loanId}</span>
            </h1>
          </div>
          <button
            type="button"
            onClick={runRiskPrediction}
            disabled={riskLoading}
            className="btn-secondary text-xs"
          >
            {riskLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            )}
            Re-run ML Risk Scoring
          </button>
        </div>

        {stubNotice && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 px-4 py-2.5 text-xs text-blue-200">
            Backend returned <code className="font-mono">status: &quot;stub&quot;</code> —
            displaying synchronized synthetic preview data for UI verification.
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg}
          </div>
        )}

        {/* ML Risk Panel */}
        {prediction ? (
          <RiskAnalysisPanel prediction={prediction} />
        ) : (
          <div className="glass-card flex items-center justify-center p-10 text-sm text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-cyan-400" />
            Running POST /risk/predict...
          </div>
        )}

        {/* Decision + KFS v1 Generation Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Lender Decision */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-lg font-semibold text-white">Lender Credit Decision</h2>
              <span className="font-mono text-[11px] text-cyan-300">
                POST /loans/{loanId}/decision
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Underwriting Reason
                </label>
                <textarea
                  rows={3}
                  value={decisionReason}
                  onChange={(e) => setDecisionReason(e.target.value)}
                  className="glass-input"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={decisionLoading}
                  onClick={() => handleDecision("APPROVED")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve Loan
                </button>
                <button
                  type="button"
                  disabled={decisionLoading}
                  onClick={() => handleDecision("REJECTED")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" />
                  Reject Loan
                </button>
              </div>

              {decisionResult && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-3.5 text-xs">
                  <div className="font-semibold text-emerald-300">
                    Decision Recorded: {decisionResult.decision}
                  </div>
                  <div className="mt-1 text-slate-300">{decisionResult.reason}</div>
                </div>
              )}
            </div>
          </div>

          {/* KFS v1 Generation */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-lg font-semibold text-white">Generate KFS v1</h2>
              <span className="font-mono text-[11px] text-cyan-300">
                POST /loans/{loanId}/kfs
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Principal (INR)</label>
                <input
                  type="number"
                  value={principalInr}
                  onChange={(e) => setPrincipalInr(Number(e.target.value))}
                  className="glass-input tabular-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Tenure (Months)</label>
                <input
                  type="number"
                  value={tenureMonths}
                  onChange={(e) => setTenureMonths(Number(e.target.value))}
                  className="glass-input tabular-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">APR (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={aprPercent}
                  onChange={(e) => setAprPercent(Number(e.target.value))}
                  className="glass-input tabular-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Processing Fee (INR)
                </label>
                <input
                  type="number"
                  value={processingFeeInr}
                  onChange={(e) => setProcessingFeeInr(Number(e.target.value))}
                  className="glass-input tabular-mono"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={kfsLoading}
              onClick={handleGenerateKfs}
              className="btn-primary mt-4 w-full"
            >
              {kfsLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileKey2 className="h-4 w-4" />
              )}
              {kfsLoading ? "Pinning KFS v1 to IPFS..." : "Generate & Pin KFS v1"}
            </button>

            {/* KFS & IPFS Storage Pulse */}
            {kfsResult && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mt-4 rounded-xl border border-cyan-500/40 bg-cyan-950/20 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                    <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                    KFS v{kfsResult.version} Pinned to IPFS
                  </span>
                  <Database className="h-4 w-4 text-cyan-400" />
                </div>
                <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-300">
                  <div>CID: {kfsResult.ipfs_cid}</div>
                  <div>SHA-256: {truncateHash(kfsResult.sha256_hash, 16, 12)}</div>
                  <div>
                    Terms: {formatINRFromPaise(kfsResult.principal_paise)} •{" "}
                    {kfsResult.tenure_months}m • {kfsResult.apr_percent}% APR • Fee{" "}
                    {formatINRFromPaise(kfsResult.processing_fee_paise)}
                  </div>
                </div>
                <Link
                  href={`/borrower/kfs/${loanId}`}
                  className="btn-secondary mt-3 w-full !py-2 text-xs"
                >
                  Open Borrower KFS Review &amp; Accept
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
