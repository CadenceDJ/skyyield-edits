-- Investors Migration
-- Run this in Supabase SQL Editor
-- Creates tables for investor management and investments tracking

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- investors table (follows partner pattern)
-- ============================================
CREATE TABLE IF NOT EXISTS investors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  investor_id TEXT UNIQUE NOT NULL,

  -- User link
  user_id UUID REFERENCES users(id),

  -- Contact info
  contact_first_name TEXT,
  contact_last_name TEXT,
  contact_email TEXT UNIQUE,
  contact_phone TEXT,
  company_name TEXT,
  entity_type TEXT DEFAULT 'individual', -- individual, llc, corporation, trust

  -- Address
  address_line_1 TEXT,
  address_line_2 TEXT,
  city TEXT,
  state TEXT,
  zip TEXT,
  country TEXT DEFAULT 'US',

  -- Status
  pipeline_stage TEXT DEFAULT 'lead', -- lead, qualified, due_diligence, committed, funded, active
  status TEXT DEFAULT 'active', -- active, inactive, churned
  accredited_investor BOOLEAN DEFAULT FALSE,
  accreditation_verified_at TIMESTAMPTZ,
  accreditation_expires_at TIMESTAMPTZ,

  -- Financials
  total_invested DECIMAL(12,2) DEFAULT 0,
  total_earned DECIMAL(12,2) DEFAULT 0,
  commission_percentage DECIMAL(5,2) DEFAULT 0,

  -- Trolley
  trolley_recipient_id TEXT,
  trolley_status TEXT DEFAULT 'not_started', -- not_started, pending, active, inactive
  trolley_invite_sent BOOLEAN DEFAULT FALSE,
  trolley_invite_sent_at TIMESTAMPTZ,

  -- Portal
  portal_invite_sent BOOLEAN DEFAULT FALSE,
  portal_invite_sent_at TIMESTAMPTZ,
  portal_activated BOOLEAN DEFAULT FALSE,
  portal_activated_at TIMESTAMPTZ,

  -- Agreement/Contract
  agreement_status TEXT DEFAULT 'not_sent', -- not_sent, sent, signed
  agreement_signed_at TIMESTAMPTZ,
  agreement_docuseal_id TEXT,

  -- Metadata
  notes TEXT,
  tags TEXT[],
  metadata JSONB DEFAULT '{}',
  source TEXT, -- website, referral, direct, event
  referred_by TEXT,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- investments table (purchases)
-- ============================================
CREATE TABLE IF NOT EXISTS investments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  investment_id TEXT UNIQUE NOT NULL,
  investor_id UUID REFERENCES investors(id) ON DELETE CASCADE,

  -- What they bought
  venue_id UUID REFERENCES venues(id),
  location_partner_id UUID REFERENCES location_partners(id),
  device_id UUID REFERENCES devices(id),

  -- Purchase details
  investment_type TEXT DEFAULT 'venue', -- venue, device, network_share
  investment_name TEXT, -- Description of what was purchased
  purchase_amount DECIMAL(12,2) NOT NULL,
  ownership_percentage DECIMAL(5,2) NOT NULL,

  -- Payment
  stripe_payment_intent_id TEXT,
  stripe_checkout_session_id TEXT,
  payment_status TEXT DEFAULT 'pending', -- pending, processing, completed, failed, refunded
  paid_at TIMESTAMPTZ,

  -- Earnings tracking
  total_earned DECIMAL(12,2) DEFAULT 0,
  last_earning_at TIMESTAMPTZ,

  -- Status
  status TEXT DEFAULT 'pending', -- pending, active, paused, terminated

  -- Terms
  term_months INTEGER, -- Investment term length
  start_date DATE,
  end_date DATE,
  expected_roi_percentage DECIMAL(5,2),

  -- Documents
  agreement_url TEXT,
  certificate_url TEXT,

  -- Notes
  notes TEXT,
  metadata JSONB DEFAULT '{}',

  -- Timestamps
  purchased_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- investor_earnings table (payment history)
-- ============================================
CREATE TABLE IF NOT EXISTS investor_earnings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  earning_id TEXT UNIQUE NOT NULL,
  investor_id UUID REFERENCES investors(id) ON DELETE CASCADE,
  investment_id UUID REFERENCES investments(id) ON DELETE SET NULL,

  -- Period
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,

  -- Amounts
  gross_revenue DECIMAL(12,2) DEFAULT 0,
  investor_share DECIMAL(12,2) DEFAULT 0,
  net_payout DECIMAL(12,2) DEFAULT 0,

  -- Status
  status TEXT DEFAULT 'pending', -- pending, approved, paid, cancelled

  -- Payment
  trolley_payment_id TEXT,
  paid_at TIMESTAMPTZ,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- Add investor_id to users table
-- ============================================
ALTER TABLE users ADD COLUMN IF NOT EXISTS investor_id UUID REFERENCES investors(id);

-- ============================================
-- Create indexes for performance
-- ============================================
CREATE INDEX IF NOT EXISTS idx_investors_email ON investors(contact_email);
CREATE INDEX IF NOT EXISTS idx_investors_investor_id ON investors(investor_id);
CREATE INDEX IF NOT EXISTS idx_investors_status ON investors(status);
CREATE INDEX IF NOT EXISTS idx_investors_pipeline_stage ON investors(pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_investors_user_id ON investors(user_id);

CREATE INDEX IF NOT EXISTS idx_investments_investor ON investments(investor_id);
CREATE INDEX IF NOT EXISTS idx_investments_venue ON investments(venue_id);
CREATE INDEX IF NOT EXISTS idx_investments_status ON investments(status);
CREATE INDEX IF NOT EXISTS idx_investments_investment_id ON investments(investment_id);

CREATE INDEX IF NOT EXISTS idx_investor_earnings_investor ON investor_earnings(investor_id);
CREATE INDEX IF NOT EXISTS idx_investor_earnings_investment ON investor_earnings(investment_id);
CREATE INDEX IF NOT EXISTS idx_investor_earnings_period ON investor_earnings(period_start, period_end);

-- ============================================
-- Create updated_at trigger function if not exists
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_investors_updated_at ON investors;
CREATE TRIGGER update_investors_updated_at
    BEFORE UPDATE ON investors
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_investments_updated_at ON investments;
CREATE TRIGGER update_investments_updated_at
    BEFORE UPDATE ON investments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_investor_earnings_updated_at ON investor_earnings;
CREATE TRIGGER update_investor_earnings_updated_at
    BEFORE UPDATE ON investor_earnings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Row Level Security (RLS) Policies
-- ============================================

-- Enable RLS on tables
ALTER TABLE investors ENABLE ROW LEVEL SECURITY;
ALTER TABLE investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE investor_earnings ENABLE ROW LEVEL SECURITY;

-- Investors policies
CREATE POLICY "Admins can view all investors" ON investors
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE users.clerk_id = auth.uid()::text AND users.is_admin = true)
  );

CREATE POLICY "Admins can insert investors" ON investors
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE users.clerk_id = auth.uid()::text AND users.is_admin = true)
  );

CREATE POLICY "Admins can update investors" ON investors
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM users WHERE users.clerk_id = auth.uid()::text AND users.is_admin = true)
  );

CREATE POLICY "Investors can view own record" ON investors
  FOR SELECT USING (
    user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()::text)
  );

-- Investments policies
CREATE POLICY "Admins can view all investments" ON investments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE users.clerk_id = auth.uid()::text AND users.is_admin = true)
  );

CREATE POLICY "Admins can manage investments" ON investments
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE users.clerk_id = auth.uid()::text AND users.is_admin = true)
  );

CREATE POLICY "Investors can view own investments" ON investments
  FOR SELECT USING (
    investor_id IN (
      SELECT id FROM investors WHERE user_id IN (
        SELECT id FROM users WHERE clerk_id = auth.uid()::text
      )
    )
  );

-- Investor earnings policies
CREATE POLICY "Admins can view all investor earnings" ON investor_earnings
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE users.clerk_id = auth.uid()::text AND users.is_admin = true)
  );

CREATE POLICY "Admins can manage investor earnings" ON investor_earnings
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE users.clerk_id = auth.uid()::text AND users.is_admin = true)
  );

CREATE POLICY "Investors can view own earnings" ON investor_earnings
  FOR SELECT USING (
    investor_id IN (
      SELECT id FROM investors WHERE user_id IN (
        SELECT id FROM users WHERE clerk_id = auth.uid()::text
      )
    )
  );

-- ============================================
-- Helper function to generate investor_id
-- ============================================
CREATE OR REPLACE FUNCTION generate_investor_id()
RETURNS TEXT AS $$
DECLARE
  new_id TEXT;
  counter INTEGER := 0;
BEGIN
  LOOP
    new_id := 'INV-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM investors WHERE investor_id = new_id);
    counter := counter + 1;
    IF counter > 100 THEN
      RAISE EXCEPTION 'Could not generate unique investor_id after 100 attempts';
    END IF;
  END LOOP;
  RETURN new_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Helper function to generate investment_id
-- ============================================
CREATE OR REPLACE FUNCTION generate_investment_id()
RETURNS TEXT AS $$
DECLARE
  new_id TEXT;
  counter INTEGER := 0;
BEGIN
  LOOP
    new_id := 'INVEST-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM investments WHERE investment_id = new_id);
    counter := counter + 1;
    IF counter > 100 THEN
      RAISE EXCEPTION 'Could not generate unique investment_id after 100 attempts';
    END IF;
  END LOOP;
  RETURN new_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Add investor pipeline stages to dropdowns (optional)
-- ============================================
INSERT INTO dropdown_options (category, value, label, sort_order, is_active)
VALUES
  ('investor_pipeline_stage', 'lead', 'Lead', 1, true),
  ('investor_pipeline_stage', 'qualified', 'Qualified', 2, true),
  ('investor_pipeline_stage', 'due_diligence', 'Due Diligence', 3, true),
  ('investor_pipeline_stage', 'committed', 'Committed', 4, true),
  ('investor_pipeline_stage', 'funded', 'Funded', 5, true),
  ('investor_pipeline_stage', 'active', 'Active', 6, true)
ON CONFLICT DO NOTHING;

-- Add investor entity types to dropdowns
INSERT INTO dropdown_options (category, value, label, sort_order, is_active)
VALUES
  ('investor_entity_type', 'individual', 'Individual', 1, true),
  ('investor_entity_type', 'llc', 'LLC', 2, true),
  ('investor_entity_type', 'corporation', 'Corporation', 3, true),
  ('investor_entity_type', 'trust', 'Trust', 4, true),
  ('investor_entity_type', 'partnership', 'Partnership', 5, true),
  ('investor_entity_type', 'ira', 'Self-Directed IRA', 6, true)
ON CONFLICT DO NOTHING;

-- ============================================
-- Grant permissions (for service role)
-- ============================================
GRANT ALL ON investors TO service_role;
GRANT ALL ON investments TO service_role;
GRANT ALL ON investor_earnings TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Investors migration completed successfully!';
END $$;
