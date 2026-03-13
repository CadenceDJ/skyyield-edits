-- Migration: Portal Invites System
-- Created: 2026-01-22
-- Description: Create portal_invites table for SkyYield-branded signup URLs
--              and add portal_account_created tracking to partner tables

-- Create portal_invites table
CREATE TABLE IF NOT EXISTS portal_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT UNIQUE NOT NULL,
  partner_type TEXT NOT NULL,
  partner_id UUID NOT NULL,
  email TEXT NOT NULL,
  name TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired', 'cancelled')),
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  resent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for portal_invites
CREATE INDEX IF NOT EXISTS idx_portal_invites_token ON portal_invites(token);
CREATE INDEX IF NOT EXISTS idx_portal_invites_email ON portal_invites(email);
CREATE INDEX IF NOT EXISTS idx_portal_invites_partner ON portal_invites(partner_type, partner_id);
CREATE INDEX IF NOT EXISTS idx_portal_invites_status ON portal_invites(status);
CREATE INDEX IF NOT EXISTS idx_portal_invites_expires_at ON portal_invites(expires_at);

-- Add portal_account_created tracking to location_partners
ALTER TABLE location_partners ADD COLUMN IF NOT EXISTS portal_account_created BOOLEAN DEFAULT FALSE;
ALTER TABLE location_partners ADD COLUMN IF NOT EXISTS portal_account_created_at TIMESTAMPTZ;

-- Add portal_account_created tracking to referral_partners
ALTER TABLE referral_partners ADD COLUMN IF NOT EXISTS portal_account_created BOOLEAN DEFAULT FALSE;
ALTER TABLE referral_partners ADD COLUMN IF NOT EXISTS portal_account_created_at TIMESTAMPTZ;

-- Add portal_account_created tracking to relationship_partners
ALTER TABLE relationship_partners ADD COLUMN IF NOT EXISTS portal_account_created BOOLEAN DEFAULT FALSE;
ALTER TABLE relationship_partners ADD COLUMN IF NOT EXISTS portal_account_created_at TIMESTAMPTZ;

-- Add portal_account_created tracking to channel_partners
ALTER TABLE channel_partners ADD COLUMN IF NOT EXISTS portal_account_created BOOLEAN DEFAULT FALSE;
ALTER TABLE channel_partners ADD COLUMN IF NOT EXISTS portal_account_created_at TIMESTAMPTZ;

-- Add portal_account_created tracking to contractors
ALTER TABLE contractors ADD COLUMN IF NOT EXISTS portal_account_created BOOLEAN DEFAULT FALSE;
ALTER TABLE contractors ADD COLUMN IF NOT EXISTS portal_account_created_at TIMESTAMPTZ;

-- Add portal_account_created tracking to employees
ALTER TABLE employees ADD COLUMN IF NOT EXISTS portal_account_created BOOLEAN DEFAULT FALSE;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS portal_account_created_at TIMESTAMPTZ;

-- Create trolley_setup_requests table for payment setup tokens
CREATE TABLE IF NOT EXISTS trolley_setup_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT UNIQUE NOT NULL,
  partner_type TEXT NOT NULL,
  partner_id UUID NOT NULL,
  email TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired', 'cancelled')),
  completed_at TIMESTAMPTZ,
  trolley_recipient_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for trolley_setup_requests
CREATE INDEX IF NOT EXISTS idx_trolley_setup_token ON trolley_setup_requests(token);
CREATE INDEX IF NOT EXISTS idx_trolley_setup_partner ON trolley_setup_requests(partner_type, partner_id);
CREATE INDEX IF NOT EXISTS idx_trolley_setup_status ON trolley_setup_requests(status);

-- Add RLS policies for portal_invites (service role only)
ALTER TABLE portal_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can manage portal_invites" ON portal_invites
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Add RLS policies for trolley_setup_requests (service role only)
ALTER TABLE trolley_setup_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can manage trolley_setup_requests" ON trolley_setup_requests
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Function to auto-expire old invites
CREATE OR REPLACE FUNCTION expire_old_portal_invites()
RETURNS void AS $$
BEGIN
  UPDATE portal_invites
  SET status = 'expired', updated_at = NOW()
  WHERE status = 'pending'
    AND expires_at < NOW();

  UPDATE trolley_setup_requests
  SET status = 'expired', updated_at = NOW()
  WHERE status = 'pending'
    AND expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Comment on tables
COMMENT ON TABLE portal_invites IS 'SkyYield-branded portal signup invites for partners';
COMMENT ON TABLE trolley_setup_requests IS 'Trolley payment setup requests for partners';
