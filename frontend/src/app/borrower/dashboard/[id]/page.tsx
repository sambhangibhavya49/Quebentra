"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Wallet,
  Send,
  History,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Database,
} from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RiskBandBadge, VerificationBadge } from "@/components/StatusBadge";
import { ApiError, lendingApi } from "@/services/api";
import { formatINRFromPaise, truncateHash } from "@/lib/format";
import type {
  AuditEvent,
  DisburseResponse,
  RepayResponse,
} from "@/types/lending";

export default function BorrowerDashboardPage() {
  const params = useParams<{ id: string }>();
  const loanId = params?.id || "loan_001";

  const [loanStatus, setLoanStatus] = useState<string>("VERIFIED_PASS");
  const [principalPaise, setPrincipalPaise] = useState<number>(0);
  const [totalRepayablePaise, setTotalRepayablePaise] = useState<number>(0);
  const [totalRepaidPaise, setTotalRepaidPaise] = useState<number>(0);
  const [disbursed, setDisbursed] = useState<boolean>(false);
  const [repayAmountInr, setRepayAmountInr] = useState<string>("4596");
  const [kfsCid, setKfsCid] = useState<string>("");

  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loadingDisburse, setLoadingDisburse] = useState(false);
  const [loadingRepay, setLoadingRepay] = useState(false);
  const [disburseResult, setDisburseResult] = useState<DisburseResponse | null>(null);
  const [repayResult, setRepayResult] = useState<RepayResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stubNotice, setStubNotice] = useState(false);

  useEffect(() => {
    const loadLoanData = async () => {
      setErrorMsg(null);
      let loadedAny = false;

      try {
        const appRaw = (await lendingApi.getApplication(loanId)) as unknown as {
          requested_amount_paise?: number;
          requested_amount?: number;
          repaid_paise?: number;
          status?: string;
        };
        loadedAny = true;
        if (typeof appRaw.requested_amount_paise === "number" && appRaw.requested_amount_paise > 0) {
          setPrincipalPaise(appRaw.requested_amount_paise);
        } else if (typeof appRaw.requested_amount === "number" && appRaw.requested_amount > 0) {
          setPrincipalPaise(Math.round(appRaw.requested_amount * 100));
        }
        if (typeof appRaw.repaid_paise === "number") {
          setTotalRepaidPaise(appRaw.repaid_paise);
        }
        if (appRaw.status) {
          setLoanStatus(appRaw.status);
          if (appRaw.status === "DISBURSED" || appRaw.status === "REPAID") {
            setDisbursed(true);
          }
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setErrorMsg(`Access denied (${err.status}): ${err.detail}`);
        }
      }

      try {
        const kfs = await lendingApi.getKfs(loanId);
        loadedAny = true;
        setPrincipalPaise(kfs.principal_paise);
        setTotalRepayablePaise(kfs.total_repayable_paise);
        setKfsCid(kfs.ipfs_cid);
        if (kfs.emi_paise > 0) {
          setRepayAmountInr(String(Math.round(kfs.emi_paise / 100)));
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setErrorMsg(`Access denied (${err.status}): ${err.detail}`);
        }
      }

      try {
        const res = await lendingApi.getTimeline(loanId);
        loadedAny = true;
        const raw = res as unknown as { status?: string };
        if (raw.status === "stub" || !res.events || res.events.length === 0) {
          setStubNotice(raw.status === "stub");
          setEvents([]);
        } else {
          setEvents(res.events);
          if (res.events.some((ev) => ev.event_type === "LOAN_DISBURSED")) {
            setDisbursed(true);
            setLoanStatus("DISBURSED");
          }
        }
      } catch (err) {
        if (!loadedAny && err instanceof ApiError) {
          setErrorMsg(
            `Loan "${loanId}" was not found on the backend (${err.status}: ${err.detail}). Note: restarting the FastAPI server clears in-memory demo records—please submit a new application or select an active loan in Lender Review.`
          );
        }
      }
    };
    loadLoanData();
  }, [loanId]);

  const handleDisburse = async () => {
    setLoadingDisburse(true);
    setErrorMsg(null);
    try {
      const res = await lendingApi.disburseLoan(loanId, { confirm: true });
      const raw = res as unknown as { status?: string };
      if (raw.status === "stub") {
        setStubNotice(true);
      } else {
        setDisburseResult(res);
        if (typeof res.disbursed_amount_paise === "number" && res.disbursed_amount_paise > 0) {
          setPrincipalPaise(res.disbursed_amount_paise);
        }
      }
      setDisbursed(true);
      setLoanStatus("DISBURSED");
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setErrorMsg(`Access denied (${err.status}): ${err.detail}.`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Disbursement failed.");
      }
    } finally {
      setLoadingDisburse(false);
    }
  };

  const handleRepay = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = Math.round((Number(repayAmountInr) || 0) * 100);
    if (paise <= 0) {
      setErrorMsg("Repayment amount must be greater than ₹0.");
      return;
    }
    setLoadingRepay(true);
    setErrorMsg(null);
    try {
      const res = await lendingApi.repayLoan(loanId, { amount_paise: paise });
      const raw = res as unknown as { status?: string };
      if (raw.status === "stub") {
        setStubNotice(true);
        const nextTotal = totalRepaidPaise + paise;
        const stub: RepayResponse = {
          repayment_id: `rep_${Date.now()}`,
          loan_id: loanId,
          amount_paise: paise,
          total_repaid_paise: nextTotal,
          remaining_balance_paise: Math.max(0, principalPaise - nextTotal),
          tx_hash: "0x41a8b20c9911d3f220011223344556677889900aabbccddeeff445566778899",
          repaid_at: new Date().toISOString(),
        };
        setRepayResult(stub);
        setTotalRepaidPaise(nextTotal);
      } else {
        setRepayResult(res);
        setTotalRepaidPaise(res.total_repaid_paise);
      }
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setErrorMsg(`Access denied (${err.status}): ${err.detail}.`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Repayment failed.");
      }
    } finally {
      setLoadingRepay(false);
    }
  };

  const remainingPaise = Math.max(0, (totalRepayablePaise || principalPaise) - totalRepaidPaise);

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
              Screen 06 • Borrower Loan Dashboard
            </span>
            <h1 className="mt-1 text-3xl font-bold text-white">
              Loan Dashboard: <span className="font-mono text-cyan-300">{loanId}</span>
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RiskBandBadge band="LOW" />
            <VerificationBadge status="PASS" />
          </div>
        </div>

        {stubNotice && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 px-4 py-2.5 text-xs text-blue-200">
            Backend returned <code className="font-mono">status: &quot;stub&quot;</code> —
            simulated disbursement &amp; repayment state is tracked in preview mode.
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg}
          </div>
        )}

        {/* Top Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card p-5">
            <div className="text-xs text-slate-400">Loan Status</div>
            <div className="mt-1.5 font-mono text-lg font-bold text-cyan-300">
              {loanStatus}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">ML Risk: 0.18 (LOW)</div>
          </div>

          <div className="glass-card p-5">
            <div className="text-xs text-slate-400">Sanctioned Principal</div>
            <div className="tabular-mono mt-1.5 text-lg font-bold text-white">
              {formatINRFromPaise(principalPaise)}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">18.5% APR • 12 months</div>
          </div>

          <div className="glass-card p-5">
            <div className="text-xs text-slate-400">Total Repaid / Remaining</div>
            <div className="tabular-mono mt-1.5 text-lg font-bold text-emerald-300">
              {formatINRFromPaise(totalRepaidPaise)}
            </div>
            <div className="tabular-mono mt-1 text-[11px] text-slate-400">
              Remaining: {formatINRFromPaise(remainingPaise)}
            </div>
          </div>

          <div className="glass-card p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>KFS IPFS CID</span>
              <Database className="h-3.5 w-3.5 text-cyan-400" />
            </div>
            <div className="tabular-mono mt-1.5 truncate text-sm font-semibold text-white">
              {kfsCid}
            </div>
            <Link
              href={`/audit/${loanId}`}
              className="mt-1 inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
            >
              Verify in Audit Chain →
            </Link>
          </div>
        </div>

        {/* Disbursement + Repayment Actions */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Simulated Disbursement */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-cyan-400" />
                <h2 className="text-lg font-semibold text-white">Simulated Disbursement</h2>
              </div>
              <span className="font-mono text-[11px] text-cyan-300">
                POST /loans/{loanId}/disburse
              </span>
            </div>

            <p className="mt-3 text-xs text-slate-400">
              Smart-contract <code className="font-mono text-slate-200">disburse()</code>{" "}
              enforces <code className="font-mono text-emerald-300">PASS</code> verification
              before releasing synthetic funds.
            </p>

            <button
              type="button"
              disabled={loadingDisburse || disbursed}
              onClick={handleDisburse}
              className="btn-primary mt-5 w-full"
            >
              {loadingDisburse ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {disbursed
                ? "Disbursed (Simulated)"
                : loadingDisburse
                ? "Executing Disbursement..."
                : `Trigger Simulated Disbursement (${formatINRFromPaise(principalPaise)})`}
            </button>

            {disburseResult && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-950/15 p-3.5 text-xs"
              >
                <div className="font-semibold text-emerald-300">
                  Disbursed {formatINRFromPaise(disburseResult.disbursed_amount_paise)}
                </div>
                <div className="tabular-mono mt-1 text-slate-300">
                  TX: {truncateHash(disburseResult.tx_hash, 16, 12)}
                </div>
              </motion.div>
            )}
          </div>

          {/* Simulated Repayment */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Send className="h-5 w-5 text-blue-400" />
                <h2 className="text-lg font-semibold text-white">Simulated Repayment</h2>
              </div>
              <span className="font-mono text-[11px] text-cyan-300">
                POST /loans/{loanId}/repay
              </span>
            </div>

            <form onSubmit={handleRepay} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Repayment Amount (INR)
                </label>
                <input
                  type="number"
                  min="1"
                  value={repayAmountInr}
                  onChange={(e) => setRepayAmountInr(e.target.value)}
                  className="glass-input tabular-mono"
                />
              </div>
              <button
                type="submit"
                disabled={loadingRepay || !disbursed}
                className="btn-secondary w-full border-cyan-500/40 disabled:opacity-50"
              >
                {loadingRepay ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 text-cyan-400" />
                )}
                {loadingRepay ? "Recording Repayment..." : "Record Simulated Repayment"}
              </button>
            </form>

            {repayResult && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-xl border border-cyan-500/35 bg-cyan-950/15 p-3.5 text-xs"
              >
                <div className="font-semibold text-cyan-300">
                  Repaid {formatINRFromPaise(repayResult.amount_paise)} • Total Repaid:{" "}
                  {formatINRFromPaise(repayResult.total_repaid_paise)}
                </div>
                <div className="tabular-mono mt-1 text-slate-300">
                  TX: {repayResult.tx_hash ? truncateHash(repayResult.tx_hash, 16, 12) : "Off-chain / Simulated"}
                </div>
              </motion.div>
            )}
          </div>
        </div>

        {/* Recent Event History */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-cyan-400" />
              <h2 className="text-lg font-semibold text-white">Recent Loan Events</h2>
            </div>
            <Link href={`/audit/${loanId}`} className="btn-secondary !py-1.5 text-xs">
              Full Audit Timeline
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {events.map((ev) => (
              <div
                key={ev.event_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#050816]/60 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-cyan-300">
                    {ev.event_type}
                  </span>
                  <span className="ml-2 text-slate-300">{ev.summary}</span>
                </div>
                <span className="tabular-mono text-[11px] text-slate-400">
                  {(() => {
                    const rawTs =
                      ev.timestamp ||
                      (ev as unknown as { created_at?: string }).created_at;
                    if (!rawTs) return "—";
                    const d = new Date(rawTs);
                    return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString();
                  })()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
