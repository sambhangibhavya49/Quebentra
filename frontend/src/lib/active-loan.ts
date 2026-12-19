const ACTIVE_LOAN_KEY = "finforge_active_loan_id";

export function getActiveLoanId(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(ACTIVE_LOAN_KEY) || "";
  } catch {
    return "";
  }
}

export function setActiveLoanId(loanId: string): void {
  if (typeof window === "undefined") return;
  const clean = loanId.trim();
  if (!clean) return;
  try {
    window.localStorage.setItem(ACTIVE_LOAN_KEY, clean);
  } catch {
    // ignore storage quota errors
  }
}
