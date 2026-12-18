export type UserRole = "borrower" | "lender";

export type VerificationStatus = "PASS" | "BLOCK" | "BLOCKED" | "REVIEW_REQUIRED";

export type RiskBand = "LOW" | "MEDIUM" | "HIGH";

export type RateType = "fixed" | "reducing";

export interface NormalizedTerms {
  principal_paise: number;
  apr_percent: number | string;
  interest_rate_percent: number | string;
  rate_type: RateType;
  processing_fee_paise: number;
  other_disclosed_charges_paise: number;
  tenure_months: number;
  emi_paise: number;
  penal_charges_percent: number | string;
  repayment_frequency: string;
  repayment_schedule_summary: string;
}

export interface DemoRoleRequest {
  role: UserRole;
  email?: string;
}

export interface DemoRoleResponse {
  status: string;
  role: UserRole;
  user_id: string;
  email?: string;
  access_token?: string;
  is_demo?: boolean;
}

export interface ApplicationCreateRequest {
  loan_id: string;
  requested_amount: number;
  tenure_months: number;
  monthly_income: number;
  monthly_obligations: number;
  repayment_history_ratio: number;
}

export interface ApplicationResponse {
  application_id?: string;
  loan_id: string;
  borrower_id?: string;
  requested_amount_paise?: number;
  tenure_months?: number;
  purpose?: string;
  monthly_income_paise?: number;
  monthly_obligations_paise?: number;
  repayment_history_ratio?: number;
  status?: string;
  risk_assessment?: {
    loan_id: string;
    model_version: string;
    risk_probability: number;
    risk_band: RiskBand;
    explanation_json: Array<{ feature: string; impact: number; direction: string }>;
    evaluated_at: string;
  };
  created_at?: string;
}

export interface FeatureContribution {
  feature: string;
  label?: string;
  value: number;
  impact: number; // positive increases risk, negative lowers risk
}

export interface RiskPredictRequest {
  loan_id: string;
  requested_amount: number;
  tenure_months: number;
  monthly_income: number;
  monthly_obligations: number;
  repayment_history_ratio: number;
}

export interface RiskPrediction {
  application_id?: string;
  loan_id?: string;
  risk_score: number; // 0 to 1
  risk_probability?: number;
  risk_band: RiskBand;
  recommended_apr_percent?: number | string;
  model_version: string;
  model_type?: string;
  test_metric?: string | Record<string, number>;
  top_features?: FeatureContribution[];
  explanation?: Array<{ feature: string; impact: number; direction: string }>;
  disclaimer?: string;
  predicted_at: string;
}

export interface LoanDecisionRequest {
  decision: "APPROVED" | "REJECTED";
  reason: string;
  approved_principal_paise?: number;
  approved_apr_percent?: number;
  approved_tenure_months?: number;
}

export interface LoanDecisionResponse {
  loan_id: string;
  decision: "APPROVED" | "REJECTED";
  reason: string;
  decided_by?: string;
  decided_at: string;
  tx_hash?: string;
}

export interface KFSGenerateRequest {
  principal_paise?: number;
  apr_percent?: number;
  interest_rate_percent?: number;
  rate_type?: RateType;
  processing_fee_paise?: number;
  other_disclosed_charges_paise?: number;
  tenure_months?: number;
  penal_charges_percent?: number;
  repayment_frequency?: string;
}

export interface KFSRecord {
  kfs_id: string;
  loan_id: string;
  version: number;
  principal_paise: number;
  apr_percent: number | string;
  interest_rate_percent?: number | string;
  rate_type?: RateType;
  tenure_months: number;
  emi_paise: number;
  processing_fee_paise: number;
  other_disclosed_charges_paise?: number;
  penal_charges_percent?: number | string;
  repayment_frequency?: string;
  repayment_schedule_summary?: string;
  total_repayable_paise: number;
  ipfs_cid: string;
  sha256_hash: string;
  created_at?: string;
}

export interface AcceptanceRequest {
  kfs_id: string;
  kfs_version: number;
  sha256_hash: string;
  accepted: boolean;
  proof_type: "wallet_signature" | "demo_identity_proof";
  signature_hash: string;
  signer_address?: string;
}

export interface BorrowerAcceptance {
  acceptance_id: string;
  loan_id: string;
  kfs_id: string;
  borrower_id: string;
  accepted: boolean;
  proof_type?: "wallet_signature" | "demo_identity_proof";
  signature_hash: string;
  accepted_at: string;
}

export interface AgreementUploadRequest {
  file_name?: string;
  file_sha256?: string;
  terms: NormalizedTerms;
}

export interface FinalAgreement {
  agreement_id: string;
  loan_id: string;
  principal_paise: number;
  apr_percent: number | string;
  interest_rate_percent?: number | string;
  rate_type?: RateType;
  tenure_months: number;
  emi_paise: number;
  processing_fee_paise: number;
  other_disclosed_charges_paise?: number;
  penal_charges_percent?: number | string;
  repayment_frequency?: string;
  repayment_schedule_summary?: string;
  ipfs_cid: string;
  sha256_hash: string;
  uploaded_at: string;
}

export interface FieldDiff {
  field: string;
  label?: string;
  expected: string | number | null;
  observed: string | number | null;
  match: boolean;
  severity?: "critical" | "warning" | "ok";
}

export interface VerificationResult {
  verification_id: string;
  loan_id: string;
  status: VerificationStatus;
  mismatches: string[];
  field_diffs?: FieldDiff[];
  kfs_hash: string;
  agreement_hash: string;
  disbursement_allowed?: boolean;
  tx_hash?: string;
  verified_at: string;
}

export interface DisburseRequest {
  confirm?: boolean;
}

export interface DisburseResponse {
  loan_id: string;
  status: string;
  disbursed_amount_paise: number;
  tx_hash: string;
  disbursed_at: string;
}

export interface RepayRequest {
  amount_paise: number;
}

export interface RepayResponse {
  repayment_id: string;
  loan_id: string;
  amount_paise: number;
  total_repaid_paise: number;
  remaining_balance_paise: number;
  tx_hash: string;
  repaid_at: string;
}

export interface AuditEvent {
  event_id: string;
  sequence: number;
  event_type: string;
  actor_role?: string;
  actor_id?: string;
  summary: string;
  payload_hash: string;
  previous_hash: string;
  event_hash: string;
  ipfs_cid?: string;
  tx_hash?: string;
  timestamp: string;
  tampered?: boolean;
}

export interface AuditTimelineResponse {
  loan_id: string;
  chain_integrity_valid: boolean;
  tampered_event_ids?: string[];
  events: AuditEvent[];
}

export interface IPFSDocumentResponse {
  cid: string;
  sha256_hash: string;
  hash_verified?: boolean;
  content_type?: string;
  content: Record<string, unknown> | string;
  retrieved_at?: string;
}
