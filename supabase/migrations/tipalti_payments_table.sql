-- Tipalti Payments Table Migration
-- Stores payment history synced from Tipalti API
-- Run this in Supabase SQL Editor

-- ============================================
-- CREATE TIPALTI_PAYMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS tipalti_payments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- Payee reference (matches tipalti_payee_id in partner tables)
  payee_id TEXT NOT NULL,

  -- Payment details
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  currency TEXT DEFAULT 'USD',
  status TEXT DEFAULT 'pending',

  -- Tipalti reference
  tipalti_payment_id TEXT UNIQUE,

  -- Timestamps
  payment_date TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Additional metadata from Tipalti
  metadata JSONB DEFAULT '{}'
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_tipalti_payments_payee_id ON tipalti_payments(payee_id);
CREATE INDEX IF NOT EXISTS idx_tipalti_payments_status ON tipalti_payments(status);
CREATE INDEX IF NOT EXISTS idx_tipalti_payments_payment_date ON tipalti_payments(payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_tipalti_payments_paid_at ON tipalti_payments(paid_at DESC);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_tipalti_payments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tipalti_payments_updated_at ON tipalti_payments;
CREATE TRIGGER tipalti_payments_updated_at
  BEFORE UPDATE ON tipalti_payments
  FOR EACH ROW
  EXECUTE FUNCTION update_tipalti_payments_updated_at();

-- ============================================
-- RLS POLICIES (Optional - for direct access)
-- ============================================
-- ALTER TABLE tipalti_payments ENABLE ROW LEVEL SECURITY;
-- Note: API routes use service_role key which bypasses RLS

-- ============================================
-- UPDATE LOCATION_PARTNERS WITH TIPALTI PAYEE IDS
-- This populates the tipalti_payee_id field so the API can fetch payments
-- ============================================
UPDATE location_partners SET tipalti_payee_id = 'LP-PHENIX-EV' WHERE partner_id = 'LP-2025-0008';
UPDATE location_partners SET tipalti_payee_id = 'LP-PHENIX-SBV' WHERE partner_id = 'LP-2025-0009';
UPDATE location_partners SET tipalti_payee_id = 'LP-PHENIX-WH' WHERE partner_id = 'LP-2025-0010';
UPDATE location_partners SET tipalti_payee_id = 'LP-PHENIX-CE' WHERE partner_id = 'LP-2025-0011';
UPDATE location_partners SET tipalti_payee_id = 'LP-PHENIX-TC' WHERE partner_id = 'LP-2025-0012';

-- ============================================
-- DONE!
-- ============================================
-- After running this migration:
-- 1. The tipalti_payments table will be created
-- 2. Location partners will have their tipalti_payee_id populated
-- 3. The location-partner API will fetch payments via SOAP using these IDs
