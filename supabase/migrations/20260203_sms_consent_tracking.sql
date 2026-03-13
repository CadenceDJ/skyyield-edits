-- Migration: Add SMS consent tracking fields to partner tables
-- Date: 2026-02-03
-- Description: Adds sms_opt_in, sms_opt_in_date, sms_opt_out_date, and sms_consent_source
--              to all partner tables for Twilio A2P 10DLC compliance

-- Create enum for consent source if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sms_consent_source_type') THEN
        CREATE TYPE sms_consent_source_type AS ENUM (
            'application_form',
            'docuseal',
            'text_start',
            'portal_settings',
            'admin_override'
        );
    END IF;
END $$;

-- Add SMS consent columns to pipeline_partners (location partners)
ALTER TABLE pipeline_partners
ADD COLUMN IF NOT EXISTS sms_opt_in BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS sms_opt_in_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_opt_out_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_consent_source TEXT;

-- Add SMS consent columns to referral_partners
ALTER TABLE referral_partners
ADD COLUMN IF NOT EXISTS sms_opt_in BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS sms_opt_in_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_opt_out_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_consent_source TEXT;

-- Add SMS consent columns to channel_partners
ALTER TABLE channel_partners
ADD COLUMN IF NOT EXISTS sms_opt_in BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS sms_opt_in_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_opt_out_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_consent_source TEXT;

-- Add SMS consent columns to relationship_partners
ALTER TABLE relationship_partners
ADD COLUMN IF NOT EXISTS sms_opt_in BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS sms_opt_in_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_opt_out_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_consent_source TEXT;

-- Add SMS consent columns to contractors
ALTER TABLE contractors
ADD COLUMN IF NOT EXISTS sms_opt_in BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS sms_opt_in_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_opt_out_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_consent_source TEXT;

-- Add SMS consent columns to users table (for general user SMS preferences)
ALTER TABLE users
ADD COLUMN IF NOT EXISTS sms_opt_in BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS sms_opt_in_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_opt_out_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_consent_source TEXT;

-- Create sms_interactions table for logging STOP/START/HELP messages
CREATE TABLE IF NOT EXISTS sms_interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_phone TEXT NOT NULL,
    to_phone TEXT,
    message_body TEXT,
    keyword_detected TEXT,
    action_taken TEXT CHECK (action_taken IN ('opt_out', 'opt_in', 'help', 'unknown')),
    partner_id UUID,
    partner_table TEXT,
    message_sid TEXT,
    twilio_account_sid TEXT,
    processed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for phone lookups
CREATE INDEX IF NOT EXISTS idx_sms_interactions_from_phone ON sms_interactions(from_phone);
CREATE INDEX IF NOT EXISTS idx_sms_interactions_created_at ON sms_interactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sms_interactions_action ON sms_interactions(action_taken);

-- Create indexes for SMS opt-in lookups on partner tables
CREATE INDEX IF NOT EXISTS idx_pipeline_partners_sms_opt_in ON pipeline_partners(sms_opt_in) WHERE sms_opt_in = true;
CREATE INDEX IF NOT EXISTS idx_referral_partners_sms_opt_in ON referral_partners(sms_opt_in) WHERE sms_opt_in = true;
CREATE INDEX IF NOT EXISTS idx_channel_partners_sms_opt_in ON channel_partners(sms_opt_in) WHERE sms_opt_in = true;
CREATE INDEX IF NOT EXISTS idx_relationship_partners_sms_opt_in ON relationship_partners(sms_opt_in) WHERE sms_opt_in = true;
CREATE INDEX IF NOT EXISTS idx_contractors_sms_opt_in ON contractors(sms_opt_in) WHERE sms_opt_in = true;
CREATE INDEX IF NOT EXISTS idx_users_sms_opt_in ON users(sms_opt_in) WHERE sms_opt_in = true;

-- Add comments for documentation
COMMENT ON COLUMN pipeline_partners.sms_opt_in IS 'Whether the partner has opted in to receive SMS messages';
COMMENT ON COLUMN pipeline_partners.sms_opt_in_date IS 'Timestamp when partner opted in to SMS';
COMMENT ON COLUMN pipeline_partners.sms_opt_out_date IS 'Timestamp when partner opted out of SMS';
COMMENT ON COLUMN pipeline_partners.sms_consent_source IS 'How consent was obtained: application_form, docuseal, text_start, portal_settings, admin_override';

COMMENT ON TABLE sms_interactions IS 'Log of all incoming SMS interactions (STOP/START/HELP keywords)';
COMMENT ON COLUMN sms_interactions.action_taken IS 'Action taken: opt_out, opt_in, help, or unknown';
COMMENT ON COLUMN sms_interactions.partner_table IS 'Which table the partner was found in';

-- Enable RLS on sms_interactions
ALTER TABLE sms_interactions ENABLE ROW LEVEL SECURITY;

-- Create policy for admin access to sms_interactions
CREATE POLICY "Admins can view all SMS interactions" ON sms_interactions
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM users
            WHERE users.clerk_id = auth.uid()::text
            AND (users.is_admin = true OR 'admin' = ANY(users.user_roles))
        )
    );

-- Create policy for insert (webhooks insert without auth)
CREATE POLICY "Allow webhook inserts" ON sms_interactions
    FOR INSERT
    WITH CHECK (true);
