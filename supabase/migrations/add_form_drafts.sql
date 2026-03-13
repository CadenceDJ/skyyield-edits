-- Migration: Add draft functionality to form_submissions
-- This allows forms to be saved as drafts and continued later

-- Add draft-related columns to form_submissions
ALTER TABLE form_submissions
ADD COLUMN IF NOT EXISTS is_draft BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS draft_saved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS draft_saved_by TEXT,
ADD COLUMN IF NOT EXISTS partner_id UUID,
ADD COLUMN IF NOT EXISTS partner_type TEXT;

-- Create index for finding drafts quickly
CREATE INDEX IF NOT EXISTS idx_form_submissions_draft
ON form_submissions(form_id, partner_id, is_draft)
WHERE is_draft = true;

-- Create index for form+partner lookup
CREATE INDEX IF NOT EXISTS idx_form_submissions_form_partner
ON form_submissions(form_id, partner_id);

-- Add comment explaining the columns
COMMENT ON COLUMN form_submissions.is_draft IS 'Whether this is a draft (incomplete) submission';
COMMENT ON COLUMN form_submissions.draft_saved_at IS 'When the draft was last saved';
COMMENT ON COLUMN form_submissions.draft_saved_by IS 'Who saved the draft (admin user ID or email)';
COMMENT ON COLUMN form_submissions.partner_id IS 'UUID of the partner this submission is for';
COMMENT ON COLUMN form_submissions.partner_type IS 'Type of partner (location_partner, referral_partner, etc.)';
