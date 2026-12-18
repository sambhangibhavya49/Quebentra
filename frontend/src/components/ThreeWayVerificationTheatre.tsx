"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  FileCheck2,
  UserCheck,
  FileSignature,
  Lock,
  Unlock,
  ArrowLeftRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { VerificationBadge } from "@/components/StatusBadge";
import { normalizeStatus, truncateHash } from "@/lib/format";
import type { FieldDiff, VerificationResult } from "@/types/lending";

interface TheatreProps {
  verification: VerificationResult;
  kfsHash?: string;
  acceptedHash?: string;
  agreementHash?: string;
}

export function ThreeWayVerificationTheatre({
  verification,
  kfsHash,
  acceptedHash,
  agreementHash,
}: TheatreProps) {
  const status = normalizeStatus(verification.status);
  const isPass = status === "PASS";
  const isBlock = status === "BLOCK";

  const borderTheme = isPass
    ? "border-emerald-400/50 shadow-[0_0_32px_-8px_rgba(16,185,129,0.45)]"
    : isBlock
    ? "border-rose-500/60 shadow-[0_0_32px_-8px_rgba(244,63,94,0.45)]"
    : "border-amber-400/50 shadow-[0_0_32px_-8px_rgba(245,158,11,0.4)]";

  const pillars = [
    {
      title: "1. Disclosed KFS v1",
      subtitle: "Lender Canonical Terms",
      icon: FileCheck2,
      hash: kfsHash || verification.kfs_hash,
      ok: true,
    },
    {
      title: "2. Borrower Accepted",
      subtitle: "Exact KFS Version Proof",
      icon: UserCheck,
      hash: acceptedHash || verification.kfs_hash,
      ok: true,
    },
    {
      title: "3. Final Agreement",
      subtitle: "Submitted Execution Terms",
      icon: FileSignature,
      hash: agreementHash || verification.agreement_hash,
      ok: isPass,
    },
  ];

  const diffs: FieldDiff[] =
    verification.field_diffs && verification.field_diffs.length > 0
      ? verification.field_diffs
      : verification.mismatches.map((msg, idx) => ({
          field: `mismatch_${idx + 1}`,
          label: "Detected Term Mismatch",
          expected: "KFS v1 Canonical Value",
          observed: msg,
          match: false,
          severity: "critical",
        }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className={`glass-card p-6 transition-all ${borderTheme}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              isPass
                ? "bg-emerald-500/20 text-emerald-400"
                : isBlock
                ? "bg-rose-500/20 text-rose-400"
                : "bg-amber-500/20 text-amber-400"
            }`}
          >
            {isPass ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">
              Three-Way Deterministic Verification Theatre
            </h3>
            <p className="text-xs text-slate-400">
              {isPass
                ? "All 3 pillars match 100%. Smart-contract disbursement gate is unlocked."
                : isBlock
                ? "Discrepancy detected! Disbursement is strictly BLOCKED on-chain and off-chain."
                : "Ambiguous or missing fields require manual review before disbursement."}
            </p>
          </div>
        </div>
        <VerificationBadge status={verification.status} size="lg" />
      </div>

      {/* 3 Pillars */}
      <div className="mt-6 grid items-center gap-4 md:grid-cols-3">
        {pillars.map((pillar, index) => {
          const Icon = pillar.icon;
          const cardBorder =
            index === 2 && isBlock
              ? "border-rose-500/60 bg-rose-950/20"
              : index === 2 && !isPass
              ? "border-amber-500/50 bg-amber-950/20"
              : isPass
              ? "border-emerald-500/40 bg-emerald-950/15"
              : "border-cyan-500/30 bg-[#050816]/70";

          return (
            <motion.div
              key={pillar.title}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1 }}
              className={`relative rounded-xl border p-4 ${cardBorder}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon
                    className={`h-4 w-4 ${
                      index === 2 && isBlock
                        ? "text-rose-400"
                        : isPass
                        ? "text-emerald-400"
                        : "text-cyan-400"
                    }`}
                  />
                  <span className="text-sm font-semibold text-white">{pillar.title}</span>
                </div>
                {index < 2 && (
                  <ArrowLeftRight className="hidden h-4 w-4 text-slate-500 md:block" />
                )}
              </div>
              <p className="mt-1 text-xs text-slate-400">{pillar.subtitle}</p>
              <div className="mt-3 rounded-lg border border-slate-800/90 bg-[#050816]/80 px-2.5 py-1.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  SHA-256 Digest
                </div>
                <div className="tabular-mono text-xs text-slate-200">
                  {truncateHash(pillar.hash, 12, 10)}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Field-level Diff Table */}
      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-200">
            Field-Level Expected vs. Observed Comparison
          </h4>
          {isBlock && (
            <span className="flex items-center gap-1.5 font-mono text-xs text-rose-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              Disbursement Locked
            </span>
          )}
        </div>

        {diffs.length === 0 ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            Zero mismatches found across principal, APR, processing fee, EMI, and tenure.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#050816]/90 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Term Field</th>
                  <th className="px-4 py-3">Expected (KFS v1)</th>
                  <th className="px-4 py-3">Observed (Agreement)</th>
                  <th className="px-4 py-3 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-[#0A0F24]/50">
                {diffs.map((row) => (
                  <tr
                    key={row.field}
                    className={!row.match ? "bg-rose-950/20" : "hover:bg-slate-800/30"}
                  >
                    <td className="px-4 py-3 font-medium text-slate-200">
                      {row.label || row.field}
                    </td>
                    <td className="tabular-mono px-4 py-3 text-slate-300">
                      {row.expected ?? "—"}
                    </td>
                    <td
                      className={`tabular-mono px-4 py-3 ${
                        !row.match ? "font-semibold text-rose-300" : "text-slate-300"
                      }`}
                    >
                      {row.observed ?? "MISSING"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {row.match ? (
                        <span className="inline-flex items-center gap-1 font-mono text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          MATCH
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-rose-400">
                          <XCircle className="h-3.5 w-3.5" />
                          MISMATCH
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}
