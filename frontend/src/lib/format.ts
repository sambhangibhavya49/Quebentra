export function formatINRFromPaise(
  paise: number | undefined | null,
  options?: { decimals?: number }
): string {
  if (paise === undefined || paise === null || Number.isNaN(paise)) {
    return "₹0";
  }
  const rupees = paise / 100;
  const decimals = options?.decimals ?? (paise % 100 === 0 ? 0 : 2);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(rupees);
}

export function truncateHash(value: string | undefined | null, start = 10, end = 8): string {
  if (!value) return "—";
  if (value.length <= start + end + 3) return value;
  return `${value.slice(0, start)}...${value.slice(-end)}`;
}

export function normalizeStatus(status: string | undefined | null): "PASS" | "BLOCK" | "REVIEW_REQUIRED" {
  if (!status) return "REVIEW_REQUIRED";
  const upper = status.toUpperCase();
  if (upper === "PASS") return "PASS";
  if (upper === "BLOCK" || upper === "BLOCKED") return "BLOCK";
  return "REVIEW_REQUIRED";
}

export async function sha256Hex(input: string | ArrayBuffer): Promise<string> {
  const data =
    typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function calculateMonthlyEMI(
  principalPaise: number,
  aprPercent: number,
  tenureMonths: number
): number {
  if (principalPaise <= 0 || tenureMonths <= 0) return 0;
  const monthlyRate = aprPercent / 12 / 100;
  if (monthlyRate === 0) return Math.round(principalPaise / tenureMonths);
  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  return Math.round((principalPaise * monthlyRate * factor) / (factor - 1));
}
