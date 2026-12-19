"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShieldCheck,
  LogOut,
  LogIn,
  Menu,
  X,
  UserCheck,
  Building2,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getActiveLoanId, setActiveLoanId } from "@/lib/active-loan";

export function Navbar() {
  const pathname = usePathname();
  const { isAuthenticated, role, email, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeLoanId, setActiveLoanIdState] = useState("");

  useEffect(() => {
    const match = pathname.match(
      /^\/(?:lender\/review|borrower\/kfs|verify|borrower\/dashboard|audit|loans)\/([^/]+)/
    );
    if (match?.[1]) {
      const decoded = decodeURIComponent(match[1]);
      setActiveLoanId(decoded);
      setActiveLoanIdState(decoded);
    } else {
      setActiveLoanIdState(getActiveLoanId());
    }
  }, [pathname]);

  const loanPath = (prefix: string) =>
    activeLoanId ? `${prefix}/${encodeURIComponent(activeLoanId)}` : "/lender/review";

  const navLinks = [
    { href: "/", label: "Overview" },
    { href: "/borrower/apply", label: "Apply" },
    { href: loanPath("/lender/review"), label: "Lender Review" },
    { href: loanPath("/borrower/kfs"), label: "KFS v1" },
    { href: loanPath("/verify"), label: "3-Way Verify" },
    { href: loanPath("/borrower/dashboard"), label: "Dashboard" },
    { href: loanPath("/audit"), label: "Audit Chain" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    const prefix = href.split("/").slice(0, 3).join("/");
    return pathname.startsWith(prefix);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-cyan-500/15 bg-[#050816]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 shadow-cyan-glow">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-white">
              FINFORGE
            </span>
            <span className="ml-2 hidden rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300 sm:inline-block">
              3-Way Integrity
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isActive(link.href)
                  ? "bg-blue-600/20 text-cyan-300 border border-cyan-500/30"
                  : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Auth Status */}
        <div className="hidden items-center gap-3 lg:flex">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#0A0F24]/90 px-3 py-1.5 text-xs">
                {role === "lender" ? (
                  <Building2 className="h-3.5 w-3.5 text-cyan-400" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5 text-blue-400" />
                )}
                <span className="font-mono uppercase text-cyan-300">{role ?? "user"}</span>
                {email && (
                  <span className="hidden max-w-[140px] truncate text-slate-400 xl:inline">
                    {email}
                  </span>
                )}
              </div>
              <button
                onClick={() => signOut()}
                className="btn-secondary !px-3 !py-1.5 text-xs"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <Link href="/login" className="btn-primary !px-4 !py-1.5 text-xs">
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-slate-700/80 p-2 text-slate-300 lg:hidden"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-cyan-500/15 bg-[#050816]/95 px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-1.5">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(link.href)
                    ? "bg-blue-600/20 text-cyan-300"
                    : "text-slate-300 hover:bg-slate-800/60"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-3 border-t border-slate-800 pt-3">
              {isAuthenticated ? (
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs uppercase text-cyan-300">
                    Role: {role ?? "user"}
                  </span>
                  <button
                    onClick={() => {
                      signOut();
                      setMobileOpen(false);
                    }}
                    className="btn-secondary !px-3 !py-1.5 text-xs"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full text-xs"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
