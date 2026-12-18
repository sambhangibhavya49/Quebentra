"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  LogIn,
  UserCheck,
  Building2,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import type { UserRole } from "@/types/lending";

export default function LoginPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    role,
    email: activeEmail,
    userId,
    signInWithSupabase,
    signUpWithSupabase,
    selectDemoRole,
    signOut,
  } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [signupRole, setSignupRole] = useState<UserRole>("borrower");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSupabaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const res =
        mode === "signin"
          ? await signInWithSupabase(emailInput, passwordInput)
          : await signUpWithSupabase(emailInput, passwordInput, signupRole);

      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setStatusMsg(
          mode === "signin"
            ? "Signed in with Supabase Auth."
            : "Account created. Check your email or proceed if auto-confirmed."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSelect = async (selectedRole: UserRole) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      await selectDemoRole(selectedRole);
      setStatusMsg(`Demo session activated as ${selectedRole.toUpperCase()} via POST /auth/demo-role.`);
      router.push(selectedRole === "borrower" ? "/borrower/apply" : "/lender/review/loan_001");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Screen 01 • Authentication &amp; Role Context
        </span>
        <h1 className="mt-1 text-3xl font-bold text-white">Sign In to FINFORGE</h1>
        <p className="mt-2 text-sm text-slate-400">
          Authenticate with Supabase Auth or select a demo role wired to{" "}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-cyan-300">
            POST /auth/demo-role
          </code>
          . Server-side FastAPI/Supabase policies enforce actual permissions.
        </p>
      </motion.div>

      {isAuthenticated && (
        <div className="glass-card mb-8 flex flex-wrap items-center justify-between gap-4 border-emerald-500/30 bg-emerald-950/15 p-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <div>
              <div className="text-sm font-semibold text-white">
                Active Session:{" "}
                <span className="font-mono uppercase text-cyan-300">{role ?? "user"}</span>
              </div>
              <div className="font-mono text-xs text-slate-400">
                {activeEmail ?? "Demo User"} • ID: {userId ?? "—"}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                router.push(
                  role === "lender" ? "/lender/review/loan_001" : "/borrower/apply"
                )
              }
              className="btn-primary !py-2 text-xs"
            >
              Continue to Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => signOut()} className="btn-secondary !py-2 text-xs">
              Sign Out
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-cyan-500/40 bg-cyan-950/30 px-4 py-3 text-sm text-cyan-200">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Demo Role Selector */}
        <div className="glass-card flex flex-col justify-between p-6">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Demo Role Selector</h2>
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] text-cyan-300">
                POST /auth/demo-role
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Quickly switch between Borrower and Lender personas for the 5-minute verification
              demo. Sends authenticated role headers to FastAPI.
            </p>

            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoSelect("borrower")}
                className="flex w-full items-center justify-between rounded-xl border border-blue-500/30 bg-blue-950/25 p-4 text-left transition hover:border-cyan-400/60 hover:bg-blue-900/30 disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Continue as Borrower
                    </div>
                    <div className="text-xs text-slate-400">
                      Apply for synthetic loan, review KFS v1, submit acceptance &amp; repay
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-cyan-400" />
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoSelect("lender")}
                className="flex w-full items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-4 text-left transition hover:border-cyan-400/60 hover:bg-cyan-900/25 disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Continue as Lender
                    </div>
                    <div className="text-xs text-slate-400">
                      Inspect AI risk score, approve/reject, generate KFS v1 &amp; verify terms
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-cyan-400" />
              </button>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-slate-800 bg-[#050816]/70 p-3 text-[11px] text-slate-400">
            Note: Demo role selection is for hackathon evaluation. Real deployments enforce JWT
            claims via Supabase Row Level Security.
          </div>
        </div>

        {/* Supabase Auth Form */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Supabase Auth</h2>
            <div className="flex rounded-lg border border-slate-700 bg-[#050816] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode("signin")}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  mode === "signin" ? "bg-blue-600 text-white" : "text-slate-400"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  mode === "signup" ? "bg-blue-600 text-white" : "text-slate-400"
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>

          <form onSubmit={handleSupabaseSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="demo@finforge.local"
                className="glass-input"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="glass-input"
              />
            </div>

            {mode === "signup" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Account Role
                </label>
                <select
                  value={signupRole}
                  onChange={(e) => setSignupRole(e.target.value as UserRole)}
                  className="glass-input"
                >
                  <option value="borrower">Borrower</option>
                  <option value="lender">Lender</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full"
            >
              <LogIn className="h-4 w-4" />
              {loading
                ? "Authenticating..."
                : mode === "signin"
                ? "Sign In with Supabase"
                : "Create Supabase Account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
