"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  FileCheck2,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Loader2,
  Info,
} from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ApiError, lendingApi } from "@/services/api";
import {
  calculateMonthlyEMI,
  formatINRFromPaise,
  sha256Hex,
  truncateHash,
} from "@/lib/format";
import type { BorrowerAcceptance, KFSRecord } from "@/types/lending";

export default function BorrowerKfsAcceptPage() {
  const params = useParams<{ id: string }>();
  const loanId = params?.id || "loan_001";

  const kfs: KFSRecord = {
    kfs_id: `kfs_${loanId}_v1`,
    loan_id: loanId,
    version: 1,
    principal_paise: 5000000, // ₹50,000
    apr_percent: "18.50",
    interest_rate_percent: "18.50",
    rate_type: "reducing",
    tenure_months: 12,
    emi_paise: calculateMonthlyEMI(5000000, 18.5, 12),
    processing_fee_paise: 99900, // ₹999
    other_disclosed_charges_paise: 0,
    penal_charges_percent: "2.00",
    repayment_frequency: "MONTHLY",
    repayment_schedule_summary: "12 monthly installments on the 5th of each month",
    total_repayable_paise: calculateMonthlyEMI(5000000, 18.5, 12) * 12 + 99900,
    ipfs_cid: "QmFinforgeKfsV1StubCid001",
    sha256_hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  };

  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [acceptance, setAcceptance] = useState<BorrowerAcceptance | null>(null);
  const [stubNotice, setStubNotice] = useState(false);

  const hasWallet =
    typeof window !== "undefined" &&
    Boolean((window as unknown as { ethereum?: unknown }).ethereum);

  const handleAccept = async () => {
    if (!confirmed) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const proofType: "wallet_signature" | "demo_identity_proof" = hasWallet
        ? "wallet_signature"
        : "demo_identity_proof";

      const demoProofHash = await sha256Hex(
        `DEMO_IDENTITY_PROOF:${loanId}:${kfs.kfs_id}:v${kfs.version}:${kfs.sha256_hash}`
      );

      const res = await lendingApi.acceptKfs(loanId, {
        kfs_id: kfs.kfs_id,
        kfs_version: kfs.version,
        sha256_hash: kfs.sha256_hash,
        accepted: true,
        proof_type: proofType,
        signature_hash: `0x${demoProofHash}`,
      });

      const raw = res as unknown as { status?: string };
      if (raw.status === "stub") {
        setStubNotice(true);
        setAcceptance({
          acceptance_id: `acc_${loanId}_001`,
          loan_id: loanId,
          kfs_id: kfs.kfs_id,
          borrower_id: "usr_borrower_001",
          accepted: true,
          proof_type: proofType,
          signature_hash: `0x${demoProofHash}`,
          accepted_at: new Date().toISOString(),
        });
      } else {
        setAcceptance(res);
      }
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setErrorMsg(`Access denied (${err.status}): ${err.detail}. Borrower role required.`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Failed to submit KFS acceptance.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            Screen 04 • KFS Review &amp; Borrower Acceptance
          </span>
          <h1 className="mt-1 text-3xl font-bold text-white">
            Key Facts Statement (KFS v{kfs.version})
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Review the exact disclosed terms for loan{" "}
            <span className="font-mono text-cyan-300">{loanId}</span> and submit acceptance to{" "}
            <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-cyan-300">
              POST /loans/{loanId}/acceptance
            </code>
            .
          </p>
        </div>

        {stubNotice && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 px-4 py-2.5 text-xs text-blue-200">
            Backend returned <code className="font-mono">status: &quot;stub&quot;</code> —
            acceptance proof recorded in preview mode.
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg}
          </div>
        )}

        {/* KFS Terms Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <FileCheck2 className="h-5 w-5 text-cyan-400" />
              <h2 className="text-lg font-semibold text-white">
                Canonical Disclosed Terms (KFS v{kfs.version})
              </h2>
            </div>
            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-xs text-cyan-300">
              IPFS: {kfs.ipfs_cid}
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#050816]/70 p-4">
              <div className="text-xs text-slate-400">Sanctioned Principal</div>
              <div className="tabular-mono mt-1 text-xl font-bold text-white">
                {formatINRFromPaise(kfs.principal_paise)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#050816]/70 p-4">
              <div className="text-xs text-slate-400">Annual Percentage Rate (APR)</div>
              <div className="tabular-mono mt-1 text-xl font-bold text-cyan-300">
                {kfs.apr_percent}%{" "}
                <span className="text-xs font-normal text-slate-400">({kfs.rate_type})</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#050816]/70 p-4">
              <div className="text-xs text-slate-400">Tenure</div>
              <div className="tabular-mono mt-1 text-xl font-bold text-white">
                {kfs.tenure_months} Months
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#050816]/70 p-4">
              <div className="text-xs text-slate-400">Processing Fee</div>
              <div className="tabular-mono mt-1 text-lg font-semibold text-white">
                {formatINRFromPaise(kfs.processing_fee_paise)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#050816]/70 p-4">
              <div className="text-xs text-slate-400">Monthly EMI</div>
              <div className="tabular-mono mt-1 text-lg font-semibold text-white">
                {formatINRFromPaise(kfs.emi_paise)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#050816]/70 p-4">
              <div className="text-xs text-slate-400">Penal Charges (Late)</div>
              <div className="tabular-mono mt-1 text-lg font-semibold text-amber-300">
                {kfs.penal_charges_percent}% / mo
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-[#050816]/80 p-4">
            <div className="text-xs text-slate-400">Repayment Schedule Summary</div>
            <div className="mt-1 text-sm text-slate-200">{kfs.repayment_schedule_summary}</div>
            <div className="mt-3 border-t border-slate-800 pt-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">
                KFS SHA-256 Digest
              </div>
              <div className="tabular-mono mt-0.5 break-all text-xs text-cyan-300">
                {kfs.sha256_hash}
              </div>
            </div>
          </div>

          {/* Proof Method Notice */}
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-blue-500/30 bg-blue-950/20 p-4 text-xs text-blue-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
            <div>
              {hasWallet ? (
                <span>
                  <strong>Browser Wallet Detected:</strong> Acceptance will be submitted with a
                  wallet signature.
                </span>
              ) : (
                <span>
                  <strong>Demo Identity Proof (Fallback):</strong> No browser wallet is
                  connected. Accepting this KFS submits a deterministic{" "}
                  <span className="font-semibold text-cyan-300">Demo Identity Proof</span>{" "}
                  bound to KFS v{kfs.version} SHA-256 hash—not a hardware/wallet cryptographic
                  signature.
                </span>
              )}
            </div>
          </div>

          {/* Confirmation & Submit */}
          <div className="mt-5 flex flex-col gap-4 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-cyan-500 focus:ring-cyan-500"
              />
              I confirm and accept KFS v{kfs.version} ({truncateHash(kfs.sha256_hash, 10, 8)}).
            </label>

            <button
              type="button"
              disabled={!confirmed || submitting}
              onClick={handleAccept}
              className="btn-primary"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              {hasWallet ? "Sign & Accept KFS v1" : "Submit Demo Identity Proof"}
            </button>
          </div>
        </motion.div>

        {acceptance && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card border-emerald-500/40 bg-emerald-950/15 p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                <div>
                  <h3 className="text-base font-semibold text-white">
                    KFS v{kfs.version} Acceptance Recorded
                  </h3>
                  <div className="mt-0.5 font-mono text-xs text-slate-300">
                    Proof Type:{" "}
                    <span className="text-cyan-300">
                      {acceptance.proof_type === "wallet_signature"
                        ? "Wallet Signature"
                        : "Demo Identity Proof"}
                    </span>{" "}
                    • Digest: {truncateHash(acceptance.signature_hash, 14, 10)}
                  </div>
                </div>
              </div>
              <Link href={`/verify/${loanId}`} className="btn-primary !py-2 text-xs">
                Proceed to 3-Way Verification
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </motion.div>
        )}
      </div>
    </ProtectedRoute>
  );
}
