"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  UploadCloud,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ThreeWayVerificationTheatre } from "@/components/ThreeWayVerificationTheatre";
import { ApiError, lendingApi } from "@/services/api";
import {
  calculateMonthlyEMI,
  formatINRFromPaise,
  normalizeStatus,
  sha256Hex,
  truncateHash,
} from "@/lib/format";
import type {
  FieldDiff,
  NormalizedTerms,
  RateType,
  VerificationResult,
} from "@/types/lending";

const CANONICAL_KFS = {
  principal_paise: 5000000,
  apr_percent: 18.5,
  interest_rate_percent: 18.5,
  rate_type: "reducing" as RateType,
  processing_fee_paise: 99900,
  other_disclosed_charges_paise: 0,
  tenure_months: 12,
  emi_paise: calculateMonthlyEMI(5000000, 18.5, 12),
  penal_charges_percent: 2.0,
  repayment_frequency: "MONTHLY",
  repayment_schedule_summary: "12 monthly installments on the 5th of each month",
  kfs_hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
};

export default function AgreementVerifyPage() {
  const params = useParams<{ id: string }>();
  const loanId = params?.id || "loan_001";

  const [fileName, setFileName] = useState<string>("final_agreement_signed.pdf");
  const [fileSha256, setFileSha256] = useState<string>(CANONICAL_KFS.kfs_hash);

  const [principalInr, setPrincipalInr] = useState<string>("50000");
  const [aprPercent, setAprPercent] = useState<string>("18.5");
  const [interestRatePercent, setInterestRatePercent] = useState<string>("18.5");
  const [rateType, setRateType] = useState<RateType>("reducing");
  const [processingFeeInr, setProcessingFeeInr] = useState<string>("999");
  const [otherChargesInr, setOtherChargesInr] = useState<string>("0");
  const [tenureMonths, setTenureMonths] = useState<string>("12");
  const [emiInr, setEmiInr] = useState<string>(
    String(Math.round(CANONICAL_KFS.emi_paise / 100))
  );
  const [penalPercent, setPenalPercent] = useState<string>("2.0");
  const [frequency, setFrequency] = useState<string>("MONTHLY");
  const [scheduleSummary, setScheduleSummary] = useState<string>(
    CANONICAL_KFS.repayment_schedule_summary
  );

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [stubNotice, setStubNotice] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const buffer = await file.arrayBuffer();
    const digest = await sha256Hex(buffer);
    setFileSha256(digest);
  };

  const applyPreset = (mode: "match" | "tamper" | "missing") => {
    if (mode === "match") {
      setPrincipalInr("50000");
      setAprPercent("18.5");
      setInterestRatePercent("18.5");
      setRateType("reducing");
      setProcessingFeeInr("999");
      setOtherChargesInr("0");
      setTenureMonths("12");
      setEmiInr(String(Math.round(CANONICAL_KFS.emi_paise / 100)));
      setPenalPercent("2.0");
      setFrequency("MONTHLY");
      setScheduleSummary(CANONICAL_KFS.repayment_schedule_summary);
      setFileSha256(CANONICAL_KFS.kfs_hash);
    } else if (mode === "tamper") {
      setPrincipalInr("50000");
      setAprPercent("21.0");
      setInterestRatePercent("21.0");
      setRateType("reducing");
      setProcessingFeeInr("1499");
      setOtherChargesInr("0");
      setTenureMonths("12");
      setEmiInr(String(Math.round(calculateMonthlyEMI(5000000, 21.0, 12) / 100)));
      setPenalPercent("2.0");
      setFrequency("MONTHLY");
      setScheduleSummary(CANONICAL_KFS.repayment_schedule_summary);
      setFileSha256(
        "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
      );
    } else {
      setPrincipalInr("50000");
      setAprPercent("");
      setInterestRatePercent("18.5");
      setProcessingFeeInr("999");
      setTenureMonths("12");
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setStubNotice(false);

    const parsedPrincipal = Math.round((Number(principalInr) || 0) * 100);
    const parsedFee = Math.round((Number(processingFeeInr) || 0) * 100);
    const parsedOther = Math.round((Number(otherChargesInr) || 0) * 100);
    const parsedTenure = Number(tenureMonths) || 0;
    const parsedEmi = Math.round((Number(emiInr) || 0) * 100);
    const hasMissing = !aprPercent.trim() || !principalInr.trim() || !tenureMonths.trim();

    try {
      const terms: NormalizedTerms = {
        principal_paise: Math.max(parsedPrincipal, 100),
        apr_percent: aprPercent.trim() ? Number(aprPercent) : "MISSING",
        interest_rate_percent: interestRatePercent.trim()
          ? Number(interestRatePercent)
          : "MISSING",
        rate_type: rateType,
        processing_fee_paise: Math.max(parsedFee, 0),
        other_disclosed_charges_paise: Math.max(parsedOther, 0),
        tenure_months: Math.max(parsedTenure, 1),
        emi_paise: Math.max(parsedEmi, 100),
        penal_charges_percent: Number(penalPercent) || 0,
        repayment_frequency: frequency || "MONTHLY",
        repayment_schedule_summary: scheduleSummary || "Monthly",
      };

      await lendingApi.uploadAgreement(loanId, {
        file_name: fileName,
        file_sha256: fileSha256,
        terms,
      });

      const verifyRes = await lendingApi.verifyLoan(loanId);
      const raw = verifyRes as unknown as { status?: string };

      if (raw.status === "stub") {
        setStubNotice(true);
        const diffs: FieldDiff[] = [
          {
            field: "principal_paise",
            label: "Sanctioned Principal",
            expected: formatINRFromPaise(CANONICAL_KFS.principal_paise),
            observed: formatINRFromPaise(parsedPrincipal),
            match: parsedPrincipal === CANONICAL_KFS.principal_paise,
          },
          {
            field: "apr_percent",
            label: "Annual Percentage Rate (APR)",
            expected: `${CANONICAL_KFS.apr_percent}%`,
            observed: aprPercent.trim() ? `${Number(aprPercent)}%` : null,
            match:
              aprPercent.trim() !== "" && Number(aprPercent) === CANONICAL_KFS.apr_percent,
          },
          {
            field: "processing_fee_paise",
            label: "Processing Fee",
            expected: formatINRFromPaise(CANONICAL_KFS.processing_fee_paise),
            observed: formatINRFromPaise(parsedFee),
            match: parsedFee === CANONICAL_KFS.processing_fee_paise,
          },
          {
            field: "tenure_months",
            label: "Tenure (Months)",
            expected: `${CANONICAL_KFS.tenure_months} months`,
            observed: `${parsedTenure} months`,
            match: parsedTenure === CANONICAL_KFS.tenure_months,
          },
          {
            field: "emi_paise",
            label: "Monthly EMI",
            expected: formatINRFromPaise(CANONICAL_KFS.emi_paise),
            observed: formatINRFromPaise(parsedEmi),
            match: Math.abs(parsedEmi - CANONICAL_KFS.emi_paise) <= 100,
          },
        ];

        const mismatches = diffs
          .filter((d) => !d.match)
          .map((d) => `${d.label}: expected ${d.expected}, got ${d.observed ?? "MISSING"}`);

        const computedStatus = hasMissing
          ? "REVIEW_REQUIRED"
          : mismatches.length > 0
          ? "BLOCKED"
          : "PASS";

        setVerification({
          verification_id: `ver_${loanId}_001`,
          loan_id: loanId,
          status: computedStatus,
          mismatches,
          field_diffs: diffs,
          kfs_hash: CANONICAL_KFS.kfs_hash,
          agreement_hash: fileSha256,
          disbursement_allowed: computedStatus === "PASS",
          verified_at: new Date().toISOString(),
        });
      } else {
        setVerification(verifyRes);
      }
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setErrorMsg(`Access denied (${err.status}): ${err.detail}.`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Verification failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const normalized = verification ? normalizeStatus(verification.status) : null;

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
              Screen 05 • Agreement Upload &amp; 3-Way Verification
            </span>
            <h1 className="mt-1 text-3xl font-bold text-white">
              Verify Final Agreement: <span className="font-mono text-cyan-300">{loanId}</span>
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Upload final agreement + confirm fields manually (prevents OCR errors) via{" "}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-cyan-300">
                POST /loans/{loanId}/agreement
              </code>{" "}
              and{" "}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-cyan-300">
                POST /loans/{loanId}/verify
              </code>
              .
            </p>
          </div>
        </div>

        {/* Demo Presets */}
        <div className="glass-card flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <span>Quick Demo Scenarios:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyPreset("match")}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
            >
              Match KFS v1 (PASS)
            </button>
            <button
              type="button"
              onClick={() => applyPreset("tamper")}
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              Tamper 21% APR &amp; ₹1,499 Fee (BLOCK)
            </button>
            <button
              type="button"
              onClick={() => applyPreset("missing")}
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
            >
              Missing APR Field (REVIEW_REQUIRED)
            </button>
          </div>
        </div>

        {stubNotice && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 px-4 py-2.5 text-xs text-blue-200">
            Backend returned <code className="font-mono">status: &quot;stub&quot;</code> —
            running deterministic client-side 3-way diff preview against canonical KFS v1.
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleVerify} className="glass-card p-6">
          {/* File Upload */}
          <div className="rounded-xl border border-dashed border-cyan-500/35 bg-[#050816]/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <UploadCloud className="h-6 w-6 text-cyan-400" />
                <div>
                  <div className="text-sm font-semibold text-white">
                    Upload Final Agreement Document (PDF / JSON)
                  </div>
                  <div className="font-mono text-xs text-slate-400">
                    Active file: {fileName} • SHA-256: {truncateHash(fileSha256, 14, 10)}
                  </div>
                </div>
              </div>
              <label className="btn-secondary cursor-pointer text-xs">
                Choose File
                <input
                  type="file"
                  accept=".pdf,.json,.txt"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Manual Field-Confirmation Form */}
          <h2 className="mt-6 text-sm font-semibold uppercase tracking-wider text-slate-300">
            Manual Field-Confirmation Form (Normalized Terms)
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Principal (INR)</label>
              <input
                type="number"
                value={principalInr}
                onChange={(e) => setPrincipalInr(e.target.value)}
                className="glass-input tabular-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">APR (%)</label>
              <input
                type="text"
                value={aprPercent}
                onChange={(e) => setAprPercent(e.target.value)}
                placeholder="18.5"
                className="glass-input tabular-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Interest Rate (%)</label>
              <input
                type="text"
                value={interestRatePercent}
                onChange={(e) => setInterestRatePercent(e.target.value)}
                className="glass-input tabular-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Rate Type</label>
              <select
                value={rateType}
                onChange={(e) => setRateType(e.target.value as RateType)}
                className="glass-input"
              >
                <option value="reducing">reducing</option>
                <option value="fixed">fixed</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Processing Fee (INR)</label>
              <input
                type="number"
                value={processingFeeInr}
                onChange={(e) => setProcessingFeeInr(e.target.value)}
                className="glass-input tabular-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Other Charges (INR)</label>
              <input
                type="number"
                value={otherChargesInr}
                onChange={(e) => setOtherChargesInr(e.target.value)}
                className="glass-input tabular-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Tenure (Months)</label>
              <input
                type="number"
                value={tenureMonths}
                onChange={(e) => setTenureMonths(e.target.value)}
                className="glass-input tabular-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Monthly EMI (INR)</label>
              <input
                type="number"
                value={emiInr}
                onChange={(e) => setEmiInr(e.target.value)}
                className="glass-input tabular-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Penal Charges (%)</label>
              <input
                type="text"
                value={penalPercent}
                onChange={(e) => setPenalPercent(e.target.value)}
                className="glass-input tabular-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Repayment Frequency</label>
              <input
                type="text"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="glass-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">
                Repayment Schedule Summary
              </label>
              <input
                type="text"
                value={scheduleSummary}
                onChange={(e) => setScheduleSummary(e.target.value)}
                className="glass-input"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-slate-800 pt-4">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {loading ? "Running 3-Way Verifier..." : "Upload & Run 3-Way Verification"}
            </button>
          </div>
        </form>

        {/* Verification Theatre */}
        {verification && (
          <>
            <ThreeWayVerificationTheatre
              verification={verification}
              kfsHash={verification.kfs_hash}
              acceptedHash={verification.kfs_hash}
              agreementHash={verification.agreement_hash}
            />

            <div className="glass-card flex flex-wrap items-center justify-between gap-4 p-5">
              {normalized === "PASS" ? (
                <>
                  <div className="text-sm text-emerald-300">
                    Verification <strong>PASS</strong> — Smart-contract{" "}
                    <code className="font-mono">disburse()</code> gate is unlocked.
                  </div>
                  <Link
                    href={`/borrower/dashboard/${loanId}`}
                    className="btn-primary !py-2 text-xs"
                  >
                    Proceed to Disbursement &amp; Dashboard
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-sm text-rose-300">
                    <Lock className="h-4 w-4" />
                    Disbursement is strictly <strong>BLOCKED</strong> until final agreement
                    matches KFS v1.
                  </div>
                  <Link href={`/audit/${loanId}`} className="btn-secondary !py-2 text-xs">
                    Inspect Audit Timeline
                  </Link>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </ProtectedRoute>
  );
}
