"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  Cpu,
  FileCheck2,
  Lock,
  Link2,
  Sparkles,
  Building2,
  UserCheck,
} from "lucide-react";
import { HeroCanvasWrapper } from "@/components/HeroCanvasWrapper";

const screens = [
  {
    step: "01",
    title: "Login & Role Selection",
    desc: "Supabase Auth + Demo Role Selector (Borrower / Lender).",
    href: "/login",
  },
  {
    step: "02",
    title: "Borrower Application",
    desc: "Synthetic loan inputs only—no Aadhaar, PAN, or real bank data.",
    href: "/borrower/apply",
  },
  {
    step: "03",
    title: "Lender Review & KFS v1",
    desc: "ML risk gauge, feature contributions, approval & KFS IPFS pinning.",
    href: "/lender/review/loan_001",
  },
  {
    step: "04",
    title: "KFS Review & Accept",
    desc: "Exact KFS v1 terms, SHA-256 digest & Demo Identity Proof / signature.",
    href: "/borrower/kfs/loan_001",
  },
  {
    step: "05",
    title: "3-Way Agreement Verify",
    desc: "Upload + manual field confirmation with PASS / BLOCK / REVIEW_REQUIRED.",
    href: "/verify/loan_001",
  },
  {
    step: "06",
    title: "Borrower Dashboard",
    desc: "Loan status, IPFS CID, simulated disbursement & repayment.",
    href: "/borrower/dashboard/loan_001",
  },
  {
    step: "07",
    title: "Audit Chain & IPFS",
    desc: "Hash-linked event chain, tamper detection & CID hash verification.",
    href: "/audit/loan_001",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      {/* Hero Section */}
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="space-y-6 lg:col-span-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-medium text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            AI + Blockchain Smart Lending Verification
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Pre-Disbursement{" "}
            <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
              Loan Terms Integrity
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-300">
            FINFORGE deterministically verifies that the lender&apos;s disclosed{" "}
            <span className="font-semibold text-white">Key Facts Statement (KFS v1)</span>, the
            borrower&apos;s <span className="font-semibold text-white">accepted proof</span>, and
            the <span className="font-semibold text-white">final agreement</span> match 100%
            before smart-contract disbursement is unlocked.
          </p>

          <div className="flex flex-wrap gap-3">
            <Link href="/borrower/apply" className="btn-primary">
              <UserCheck className="h-4 w-4" />
              Enter Borrower Flow
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/lender/review/loan_001" className="btn-secondary">
              <Building2 className="h-4 w-4 text-cyan-400" />
              Enter Lender Review
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="glass-card p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-cyan-300">
                <Cpu className="h-3.5 w-3.5" />
                ML Risk
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Synthetic feature scoring
              </div>
            </div>
            <div className="glass-card p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-blue-300">
                <Lock className="h-3.5 w-3.5" />
                Hard Gate
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                BLOCK on any mismatch
              </div>
            </div>
            <div className="glass-card p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                <Link2 className="h-3.5 w-3.5" />
                IPFS + Hash
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Tamper-evident chain
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="lg:col-span-6"
        >
          <HeroCanvasWrapper />
        </motion.div>
      </section>

      {/* Synthetic Data Disclaimer */}
      <section className="mt-10">
        <div className="glass-card flex flex-wrap items-center justify-between gap-4 border-amber-500/30 bg-amber-950/10 px-5 py-3.5 text-xs text-amber-200">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>Synthetic Hackathon Prototype:</strong> Uses synthetic borrower inputs and
              simulated EVM/IPFS transactions only. Never enter real Aadhaar, PAN, or bank
              credentials.
            </span>
          </div>
          <Link
            href="/login"
            className="font-mono text-cyan-300 underline-offset-4 hover:underline"
          >
            Configure Session →
          </Link>
        </div>
      </section>

      {/* Seven-Screen Architecture Grid */}
      <section className="mt-12">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Seven-Screen Verification Flow</h2>
            <p className="text-sm text-slate-400">
              End-to-end borrower and lender workflow wired to FastAPI, Supabase, IPFS &amp; EVM.
            </p>
          </div>
          <FileCheck2 className="hidden h-6 w-6 text-cyan-400 sm:block" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {screens.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="glass-card-hover group flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-cyan-400">
                    SCREEN {item.step}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-cyan-300" />
                </div>
                <h3 className="mt-2.5 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.desc}</p>
              </div>
              <div className="mt-4 font-mono text-[11px] text-blue-300/90">{item.href}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
