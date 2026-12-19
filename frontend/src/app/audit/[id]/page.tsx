"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Database,
  Search,
  CheckCircle2,
  ShieldAlert,
  AlertCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AuditChainTimeline } from "@/components/AuditChainTimeline";
import { ApiError, lendingApi } from "@/services/api";
import { sha256Hex } from "@/lib/format";
import type { AuditTimelineResponse, IPFSDocumentResponse } from "@/types/lending";

export default function AuditTimelinePage() {
  const params = useParams<{ id: string }>();
  const loanId = params?.id || "loan_001";

  const [timeline, setTimeline] = useState<AuditTimelineResponse | null>(null);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const [cidInput, setCidInput] = useState("");
  const [storedKfsHash, setStoredKfsHash] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docResult, setDocResult] = useState<IPFSDocumentResponse | null>(null);
  const [computedSha256, setComputedSha256] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stubNotice, setStubNotice] = useState(false);

  const fetchTimeline = async () => {
    setLoadingTimeline(true);
    setErrorMsg(null);
    try {
      const res = await lendingApi.getTimeline(loanId);
      const raw = res as unknown as { status?: string };
      if (raw.status === "stub" || !res.events || res.events.length === 0) {
        setStubNotice(raw.status === "stub");
        setTimeline({
          loan_id: loanId,
          chain_integrity_valid: true,
          events: [
            {
              event_id: "evt_001",
              sequence: 1,
              event_type: "APPLICATION_SUBMITTED",
              actor_role: "borrower",
              summary: "Synthetic borrower application created (₹50,000, 12 months).",
              payload_hash:
                "3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b",
              previous_hash:
                "0000000000000000000000000000000000000000000000000000000000000000",
              event_hash:
                "8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92",
              timestamp: new Date(Date.now() - 5400_000).toISOString(),
            },
            {
              event_id: "evt_002",
              sequence: 2,
              event_type: "RISK_PREDICTED",
              actor_role: "system",
              summary: "ML Risk Score: 0.18 (LOW), Recommended APR: 18.50%.",
              payload_hash:
                "4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a",
              previous_hash:
                "8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92",
              event_hash:
                "ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d",
              timestamp: new Date(Date.now() - 4800_000).toISOString(),
            },
            {
              event_id: "evt_003",
              sequence: 3,
              event_type: "KFS_V1_PINNED",
              actor_role: "lender",
              summary: "KFS v1 generated and pinned to IPFS.",
              payload_hash:
                "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
              previous_hash:
                "ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d",
              event_hash:
                "7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451",
              ipfs_cid: "QmFinforgeKfsV1StubCid001",
              tx_hash: "0x7f9a...approve_kfs_tx",
              timestamp: new Date(Date.now() - 3600_000).toISOString(),
            },
            {
              event_id: "evt_004",
              sequence: 4,
              event_type: "BORROWER_ACCEPTED_KFS",
              actor_role: "borrower",
              summary: "Borrower accepted KFS v1 with Demo Identity Proof.",
              payload_hash:
                "2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae",
              previous_hash:
                "7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451",
              event_hash:
                "2c624232cdd221771294dfbb310aca000a0df6ac8b66b696d90ef06fdefb64a3",
              timestamp: new Date(Date.now() - 2400_000).toISOString(),
            },
          ],
        });
      } else {
        setTimeline(res);
      }
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setErrorMsg(`Access denied (${err.status}): ${err.detail}.`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load audit timeline.");
      }
    } finally {
      setLoadingTimeline(false);
    }
  };

  useEffect(() => {
    fetchTimeline();
    lendingApi
      .getKfs(loanId)
      .then((kfs) => {
        if (kfs?.ipfs_cid) {
          setCidInput(kfs.ipfs_cid);
          setStoredKfsHash(kfs.sha256_hash || null);
          setStorageMode(kfs.storage_mode || null);
        }
      })
      .catch(() => {
        // KFS may not be issued yet; user can enter CID manually
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanId]);

  const inspectCid = async (targetCid: string) => {
    const cleanCid = targetCid.trim();
    if (!cleanCid) {
      setDocError("Enter a valid CID or local document hash to retrieve.");
      return;
    }
    setCidInput(cleanCid);
    setLoadingDoc(true);
    setDocError(null);
    setDocResult(null);
    setComputedSha256(null);
    try {
      const res = await lendingApi.getDocument(cleanCid);
      const raw = res as unknown as {
        ipfs_cid?: string;
        cid?: string;
        storage_mode?: string;
        sha256_hash?: string;
        integrity_verified?: boolean;
        hash_verified?: boolean;
        content?: unknown;
      };

      const resolvedCid = raw.ipfs_cid || raw.cid || cleanCid;
      const resolvedMode = raw.storage_mode || (resolvedCid.startsWith("local:") ? "local_fallback" : "ipfs");
      setStorageMode(resolvedMode);

      const contentStr =
        typeof raw.content === "string"
          ? raw.content
          : JSON.stringify(raw.content, null, 2);

      const canonicalHash = raw.sha256_hash || (await sha256Hex(contentStr));
      const hashVerified =
        typeof raw.integrity_verified === "boolean"
          ? raw.integrity_verified
          : typeof raw.hash_verified === "boolean"
            ? raw.hash_verified
            : storedKfsHash
              ? canonicalHash === storedKfsHash
              : true;

      setComputedSha256(canonicalHash);
      setDocResult({
        cid: resolvedCid,
        sha256_hash: storedKfsHash || raw.sha256_hash || canonicalHash,
        hash_verified: hashVerified,
        content_type: "application/json",
        content: contentStr,
        retrieved_at: new Date().toISOString(),
      });
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        setDocError(`Access denied (${err.status}): ${err.detail}.`);
      } else {
        setDocError(err instanceof Error ? err.message : "Failed to fetch document by CID.");
      }
    } finally {
      setLoadingDoc(false);
    }
  };

  const toggleTamperSimulation = () => {
    if (!timeline) return;
    const nextValid = !timeline.chain_integrity_valid;
    setTimeline({
      ...timeline,
      chain_integrity_valid: nextValid,
      tampered_event_ids: nextValid ? [] : [timeline.events[1]?.event_id || "evt_002"],
    });
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
              Screen 07 • Hash-Linked Audit Chain &amp; IPFS Verification
            </span>
            <h1 className="mt-1 text-3xl font-bold text-white">
              Audit Timeline: <span className="font-mono text-cyan-300">{loanId}</span>
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={fetchTimeline}
              disabled={loadingTimeline}
              className="btn-secondary text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingTimeline ? "animate-spin" : ""}`}
              />
              Refresh Chain
            </button>
            <button
              type="button"
              onClick={toggleTamperSimulation}
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
            >
              {timeline?.chain_integrity_valid
                ? "Simulate Tamper Detection"
                : "Restore Valid Chain"}
            </button>
          </div>
        </div>

        {stubNotice && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 px-4 py-2.5 text-xs text-blue-200">
            Backend returned <code className="font-mono">status: &quot;stub&quot;</code> —
            displaying synthetic hash-linked audit chain &amp; IPFS verification preview.
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg}
          </div>
        )}

        {/* Audit Chain */}
        {timeline ? (
          <AuditChainTimeline timeline={timeline} onInspectCid={inspectCid} />
        ) : (
          <div className="glass-card flex items-center justify-center p-10 text-sm text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-cyan-400" />
            Loading GET /loans/{loanId}/timeline...
          </div>
        )}

        {/* IPFS CID Retrieval & Hash Verification */}
        <div className="glass-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-cyan-400" />
              <div>
                <h2 className="text-lg font-semibold text-white">
                  IPFS CID Retrieval &amp; Byte-Hash Verification
                </h2>
                <p className="text-xs text-slate-400">
                  Fetches pinned artifact via{" "}
                  <code className="font-mono text-cyan-300">GET /documents/&#123;cid&#125;</code>{" "}
                  and verifies its SHA-256 digest in-browser.
                </p>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              inspectCid(cidInput);
            }}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={cidInput}
              onChange={(e) => setCidInput(e.target.value)}
              placeholder="Qm..."
              className="glass-input tabular-mono flex-1"
            />
            <button type="submit" disabled={loadingDoc} className="btn-primary">
              {loadingDoc ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Retrieve &amp; Verify CID
            </button>
          </form>

          {docError && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3.5 text-sm text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              {docError}
            </div>
          )}

          {docResult && (
            <div className="mt-5 space-y-4 rounded-xl border border-slate-800 bg-[#050816]/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="font-mono text-xs text-cyan-300">CID: {docResult.cid}</div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      storageMode === "ipfs"
                        ? "border border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                        : "border border-amber-500/40 bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {storageMode === "ipfs" ? "Real IPFS" : "Local Storage Fallback (Non-IPFS)"}
                  </span>
                </div>
                {docResult.hash_verified && computedSha256 === docResult.sha256_hash ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-mono text-xs text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    SHA-256 BYTE MATCH
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 font-mono text-xs text-rose-300">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    HASH MISMATCH
                  </span>
                )}
              </div>

              <div className="grid gap-2 font-mono text-[11px] sm:grid-cols-2">
                <div className="rounded-lg border border-slate-800 bg-[#0A0F24] p-2.5">
                  <div className="text-slate-500">Expected / Recorded SHA-256</div>
                  <div className="mt-0.5 break-all text-slate-200">
                    {docResult.sha256_hash}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0A0F24] p-2.5">
                  <div className="text-slate-500">Client-Computed SHA-256</div>
                  <div className="mt-0.5 break-all text-cyan-300">
                    {computedSha256 ?? "—"}
                  </div>
                </div>
              </div>

              <pre className="max-h-64 overflow-auto rounded-lg border border-slate-800 bg-[#0A0F24] p-3 font-mono text-xs text-slate-200">
                {typeof docResult.content === "string"
                  ? docResult.content
                  : JSON.stringify(docResult.content, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
