"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Link2,
  ShieldCheck,
  ShieldAlert,
  Clock,
  FileCode2,
  ExternalLink,
} from "lucide-react";
import { truncateHash } from "@/lib/format";
import type { AuditEvent, AuditTimelineResponse } from "@/types/lending";

interface AuditChainTimelineProps {
  timeline: AuditTimelineResponse;
  onInspectCid?: (cid: string) => void;
}

export function AuditChainTimeline({
  timeline,
  onInspectCid,
}: AuditChainTimelineProps) {
  const valid = timeline.chain_integrity_valid;

  return (
    <div className="space-y-6">
      {/* Integrity Banner */}
      <div
        className={`glass-card flex flex-wrap items-center justify-between gap-4 p-5 ${
          valid
            ? "border-emerald-500/40 bg-emerald-950/15"
            : "border-rose-500/60 bg-rose-950/20"
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${
              valid ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
            }`}
          >
            {valid ? (
              <ShieldCheck className="h-6 w-6" />
            ) : (
              <ShieldAlert className="h-6 w-6" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-white">
                {valid
                  ? "Hash-Linked Audit Chain Verified"
                  : "Tamper Detected in Audit Chain!"}
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                  valid
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                chain_integrity_valid: {String(valid)}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              {valid
                ? "Every event_hash deterministically links to its previous_hash without mutation."
                : "One or more historical event payloads no longer match their recorded event_hash."}
            </p>
          </div>
        </div>
        <div className="tabular-mono text-xs text-slate-400">
          Events: <span className="font-semibold text-white">{timeline.events.length}</span>
        </div>
      </div>

      {/* Sequential Nodes */}
      {timeline.events.length === 0 ? (
        <div className="glass-card p-8 text-center text-sm text-slate-400">
          No audit events recorded for this loan yet.
        </div>
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:bottom-4 before:left-[11px] before:top-4 before:w-0.5 before:bg-gradient-to-b before:from-cyan-500/60 before:via-blue-600/40 before:to-slate-800">
          {timeline.events.map((ev: AuditEvent, idx: number) => {
            const isTampered =
              ev.tampered ||
              timeline.tampered_event_ids?.includes(ev.event_id) ||
              false;

            return (
              <motion.div
                key={ev.event_id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.06 }}
                className={`relative glass-card p-5 ${
                  isTampered
                    ? "border-rose-500/60 bg-rose-950/20"
                    : valid
                    ? "border-emerald-500/25 hover:border-emerald-400/40"
                    : "border-slate-700/80"
                }`}
              >
                {/* Timeline node dot */}
                <span
                  className={`absolute -left-[21px] top-6 flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                    isTampered
                      ? "border-rose-400 bg-rose-500"
                      : valid
                      ? "border-emerald-400 bg-emerald-500"
                      : "border-cyan-400 bg-cyan-500"
                  }`}
                />

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-blue-600/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-300">
                        #{ev.sequence}
                      </span>
                      <span className="text-sm font-semibold text-white">
                        {ev.event_type}
                      </span>
                      {ev.actor_role && (
                        <span className="rounded-full border border-slate-700 bg-slate-900/80 px-2 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                          {ev.actor_role}
                        </span>
                      )}
                      {isTampered && (
                        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                          HASH MISMATCH
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300">{ev.summary}</p>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    <span className="tabular-mono">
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
                </div>

                <div className="mt-4 grid gap-2 rounded-xl border border-slate-800/80 bg-[#050816]/75 p-3 text-[11px] sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <div className="text-slate-500">previous_hash</div>
                    <div className="tabular-mono text-slate-300">
                      {truncateHash(ev.previous_hash, 12, 8)}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-slate-500">
                      <Link2 className="h-3 w-3 text-cyan-400" />
                      event_hash
                    </div>
                    <div
                      className={`tabular-mono ${
                        isTampered ? "text-rose-300" : "text-emerald-300"
                      }`}
                    >
                      {truncateHash(ev.event_hash, 12, 8)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">payload_hash</div>
                    <div className="tabular-mono text-slate-300">
                      {truncateHash(ev.payload_hash, 12, 8)}
                    </div>
                  </div>
                </div>

                {(ev.ipfs_cid || ev.tx_hash) && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                    {ev.ipfs_cid && (
                      <button
                        type="button"
                        onClick={() => onInspectCid?.(ev.ipfs_cid!)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] text-cyan-300 transition hover:bg-cyan-500/20"
                      >
                        <FileCode2 className="h-3.5 w-3.5" />
                        IPFS: {truncateHash(ev.ipfs_cid, 10, 6)}
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                    {ev.tx_hash && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                        TX: {truncateHash(ev.tx_hash, 10, 6)}
                      </span>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
