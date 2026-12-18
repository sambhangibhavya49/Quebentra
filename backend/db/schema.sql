-- FINFORGE Supabase Postgres Schema Stub (10 Core Tables with RLS)

CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('borrower', 'lender')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    borrower_id UUID REFERENCES profiles(id),
    requested_amount_paise BIGINT NOT NULL,
    tenure_months INT NOT NULL,
    purpose TEXT NOT NULL,
    monthly_income_paise BIGINT NOT NULL,
    monthly_obligations_paise BIGINT NOT NULL,
    repayment_history_ratio NUMERIC(5,4) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS risk_assessments (
    id TEXT PRIMARY KEY,
    application_id TEXT REFERENCES applications(id),
    risk_score NUMERIC(5,4) NOT NULL,
    risk_band TEXT NOT NULL,
    recommended_apr_percent NUMERIC(5,2) NOT NULL,
    model_version TEXT NOT NULL,
    predicted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loan_decisions (
    id TEXT PRIMARY KEY,
    application_id TEXT REFERENCES applications(id),
    approved BOOLEAN NOT NULL,
    approved_principal_paise BIGINT,
    approved_apr_percent NUMERIC(5,2),
    approved_tenure_months INT,
    decided_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kfs_versions (
    id TEXT PRIMARY KEY,
    loan_id TEXT NOT NULL,
    version INT NOT NULL,
    principal_paise BIGINT NOT NULL,
    apr_percent NUMERIC(5,2) NOT NULL,
    tenure_months INT NOT NULL,
    emi_paise BIGINT NOT NULL,
    processing_fee_paise BIGINT NOT NULL,
    ipfs_cid TEXT NOT NULL,
    sha256_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS borrower_acceptances (
    id TEXT PRIMARY KEY,
    loan_id TEXT NOT NULL,
    kfs_id TEXT REFERENCES kfs_versions(id),
    borrower_id UUID REFERENCES profiles(id),
    accepted BOOLEAN NOT NULL,
    signature_hash TEXT NOT NULL,
    accepted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agreements (
    id TEXT PRIMARY KEY,
    loan_id TEXT NOT NULL,
    principal_paise BIGINT NOT NULL,
    apr_percent NUMERIC(5,2) NOT NULL,
    tenure_months INT NOT NULL,
    emi_paise BIGINT NOT NULL,
    processing_fee_paise BIGINT NOT NULL,
    ipfs_cid TEXT NOT NULL,
    sha256_hash TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verifications (
    id TEXT PRIMARY KEY,
    loan_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('PASS', 'BLOCKED', 'REVIEW_REQUIRED')),
    mismatches JSONB DEFAULT '[]'::jsonb,
    kfs_hash TEXT NOT NULL,
    agreement_hash TEXT NOT NULL,
    verified_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loan_events (
    id TEXT PRIMARY KEY,
    loan_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS repayments (
    id TEXT PRIMARY KEY,
    loan_id TEXT NOT NULL,
    amount_paise BIGINT NOT NULL,
    tx_hash TEXT,
    repaid_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE loan_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE kfs_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE borrower_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE loan_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE repayments ENABLE ROW LEVEL SECURITY;
