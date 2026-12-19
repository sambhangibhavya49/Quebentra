import axios, { AxiosError, AxiosInstance } from "axios";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import type {
  AcceptanceRequest,
  AgreementUploadRequest,
  ApplicationCreateRequest,
  ApplicationResponse,
  AuditTimelineResponse,
  BorrowerAcceptance,
  DemoRoleRequest,
  DemoRoleResponse,
  DisburseRequest,
  DisburseResponse,
  FinalAgreement,
  IPFSDocumentResponse,
  KFSGenerateRequest,
  KFSRecord,
  LoanDecisionRequest,
  LoanDecisionResponse,
  RepayRequest,
  RepayResponse,
  RiskPredictRequest,
  RiskPrediction,
  UserRole,
  VerificationResult,
} from "@/types/lending";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export const NormalizedTermsSchema = z.object({
  principal_paise: z.number().int().positive(),
  apr_percent: z.union([z.number(), z.string()]),
  interest_rate_percent: z.union([z.number(), z.string()]),
  rate_type: z.enum(["fixed", "reducing"]),
  processing_fee_paise: z.number().int().nonnegative(),
  other_disclosed_charges_paise: z.number().int().nonnegative(),
  tenure_months: z.number().int().positive(),
  emi_paise: z.number().int().positive(),
  penal_charges_percent: z.union([z.number(), z.string()]),
  repayment_frequency: z.string().min(1),
  repayment_schedule_summary: z.string().min(1),
});

export class ApiError extends Error {
  status: number;
  detail: string;
  isAuthError: boolean;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.isAuthError = status === 401 || status === 403;
  }
}

const DEMO_STORAGE_KEY = "finforge_demo_session";

export interface StoredDemoSession {
  role: UserRole;
  user_id: string;
  email: string;
  access_token?: string;
}

export function getStoredDemoSession(): StoredDemoSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredDemoSession) : null;
  } catch {
    return null;
  }
}

export function setStoredDemoSession(session: StoredDemoSession | null): void {
  if (typeof window === "undefined") return;
  if (!session) {
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(session));
}

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(async (config) => {
  let hasSupabaseToken = false;
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      hasSupabaseToken = true;
    }
  }

  if (!hasSupabaseToken) {
    const demo = getStoredDemoSession();
    if (demo) {
      if (!config.headers.Authorization && demo.access_token) {
        config.headers.Authorization = `Bearer ${demo.access_token}`;
      }
      config.headers["X-Demo-Role"] = demo.role;
      config.headers["X-Demo-User-Id"] = demo.user_id;
    }
  }

  return config;
});

function formatApiErrorDetail(rawDetail: unknown, fallback: string): string {
  if (typeof rawDetail === "string" && rawDetail.trim()) {
    return rawDetail;
  }
  if (Array.isArray(rawDetail)) {
    const parts = rawDetail.map((item) => {
      if (item && typeof item === "object") {
        const rec = item as { loc?: unknown[]; msg?: string };
        const field = Array.isArray(rec.loc) ? rec.loc.join(".") : "field";
        const msg = rec.msg || "Invalid value";
        return `${field}: ${msg}`;
      }
      return String(item);
    });
    if (parts.length > 0) return parts.join("; ");
  }
  if (rawDetail && typeof rawDetail === "object") {
    return JSON.stringify(rawDetail);
  }
  return fallback;
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ detail?: unknown; message?: string }>) => {
    const status = error.response?.status ?? 500;
    const detail = formatApiErrorDetail(
      error.response?.data?.detail,
      error.response?.data?.message || error.message || "Unexpected API error"
    );
    return Promise.reject(new ApiError(status, detail));
  }
);

export const lendingApi = {
  // 1. POST /auth/demo-role
  async selectDemoRole(payload: DemoRoleRequest): Promise<DemoRoleResponse> {
    const { data } = await apiClient.post<DemoRoleResponse>("/auth/demo-role", payload);
    return data;
  },

  // 2. POST /applications
  async createApplication(payload: ApplicationCreateRequest): Promise<ApplicationResponse> {
    const { data } = await apiClient.post<ApplicationResponse>("/applications", payload);
    return data;
  },

  async getKfs(loanId: string) {
    const { data } = await apiClient.get<{
      kfs_id: string;
      loan_id: string;
      version: number;
      principal_paise: number;
      apr_percent: string;
      tenure_months: number;
      emi_paise: number;
      processing_fee_paise: number;
      total_repayable_paise: number;
      ipfs_cid: string;
      sha256_hash: string;
      storage_mode: string;
    }>(`/loans/${encodeURIComponent(loanId)}/kfs`);
    return data;
  },

  async getApplication(loanId: string): Promise<RiskPredictRequest> {
    const { data } = await apiClient.get<RiskPredictRequest>(
      `/applications/${encodeURIComponent(loanId)}`
    );
    return data;
  },

  async listApplications(): Promise<{ applications: RiskPredictRequest[] }> {
    const { data } = await apiClient.get<{ applications: RiskPredictRequest[] }>("/applications");
    return data;
  },

  // 3. POST /risk/predict
  async predictRisk(payload: RiskPredictRequest): Promise<RiskPrediction> {
    const { data } = await apiClient.post<RiskPrediction>("/risk/predict", payload);
    return data;
  },

  // 4. POST /loans/{id}/decision
  async submitLoanDecision(
    loanId: string,
    payload: LoanDecisionRequest
  ): Promise<LoanDecisionResponse> {
    const { data } = await apiClient.post<LoanDecisionResponse>(
      `/loans/${encodeURIComponent(loanId)}/decision`,
      payload
    );
    return data;
  },

  // 5. POST /loans/{id}/kfs
  async generateKfs(loanId: string, payload?: KFSGenerateRequest): Promise<KFSRecord> {
    const { data } = await apiClient.post<KFSRecord>(
      `/loans/${encodeURIComponent(loanId)}/kfs`,
      payload ?? {}
    );
    return data;
  },

  // 6. POST /loans/{id}/acceptance
  async acceptKfs(loanId: string, payload: AcceptanceRequest): Promise<BorrowerAcceptance> {
    const { data } = await apiClient.post<BorrowerAcceptance>(
      `/loans/${encodeURIComponent(loanId)}/acceptance`,
      payload
    );
    return data;
  },

  // 7. POST /loans/{id}/agreement
  async uploadAgreement(
    loanId: string,
    payload: AgreementUploadRequest
  ): Promise<FinalAgreement> {
    const validated = NormalizedTermsSchema.parse(payload.terms);
    const flatPayload = {
      principal_paise: Math.round(Number(validated.principal_paise)),
      apr_percent: String(validated.apr_percent),
      tenure_months: Math.round(Number(validated.tenure_months)),
      emi_paise: Math.round(Number(validated.emi_paise)),
      processing_fee_paise: Math.round(Number(validated.processing_fee_paise)),
    };
    const { data } = await apiClient.post<FinalAgreement>(
      `/loans/${encodeURIComponent(loanId)}/agreement`,
      flatPayload
    );
    return data;
  },

  // 8. POST /loans/{id}/verify
  async verifyLoan(loanId: string): Promise<VerificationResult> {
    const { data } = await apiClient.post<VerificationResult>(
      `/loans/${encodeURIComponent(loanId)}/verify`
    );
    return data;
  },

  // 9. POST /loans/{id}/disburse
  async disburseLoan(loanId: string, payload?: DisburseRequest): Promise<DisburseResponse> {
    const { data } = await apiClient.post<DisburseResponse>(
      `/loans/${encodeURIComponent(loanId)}/disburse`,
      payload ?? { confirm: true }
    );
    return data;
  },

  // 10. POST /loans/{id}/repay
  async repayLoan(loanId: string, payload: RepayRequest): Promise<RepayResponse> {
    const { data } = await apiClient.post<RepayResponse>(
      `/loans/${encodeURIComponent(loanId)}/repay`,
      payload
    );
    return data;
  },

  // 11. GET /loans/{id}/timeline
  async getTimeline(loanId: string): Promise<AuditTimelineResponse> {
    const { data } = await apiClient.get<AuditTimelineResponse>(
      `/loans/${encodeURIComponent(loanId)}/timeline`
    );
    return data;
  },

  // 12. GET /documents/{cid}
  async getDocument(cid: string): Promise<IPFSDocumentResponse> {
    const { data } = await apiClient.get<IPFSDocumentResponse>(
      `/documents/${encodeURIComponent(cid)}`
    );
    return data;
  },
};

export default apiClient;
