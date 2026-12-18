import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-bold tracking-tight">FINFORGE</h1>
      <p className="mt-2 text-slate-600">
        Pre-Disbursement Loan Terms Integrity Verification
      </p>
      <nav className="mt-6 grid gap-3 sm:grid-cols-2">
        <Link href="/login" className="rounded-lg border bg-white p-4 hover:border-slate-400">
          Role-Aware Sign In
        </Link>
        <Link href="/borrower/apply" className="rounded-lg border bg-white p-4 hover:border-slate-400">
          Borrower Application
        </Link>
        <Link href="/borrower/loans/loan_001" className="rounded-lg border bg-white p-4 hover:border-slate-400">
          Borrower Loan & KFS Review
        </Link>
        <Link href="/lender/review" className="rounded-lg border bg-white p-4 hover:border-slate-400">
          Lender Review Queue
        </Link>
        <Link href="/lender/loans/loan_001/verify" className="rounded-lg border bg-white p-4 hover:border-slate-400">
          Lender Agreement & Verify
        </Link>
        <Link href="/loans/loan_001/timeline" className="rounded-lg border bg-white p-4 hover:border-slate-400">
          Audit Timeline
        </Link>
      </nav>
    </main>
  );
}
