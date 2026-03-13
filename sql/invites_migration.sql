-- =============================================================================
-- Invites Table Migration
-- Tracks invitations sent by admins and partners to associate invitees
-- =============================================================================

-- Create the invites table
CREATE TABLE IF NOT EXISTS invites (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- Inviter (who sent the invite)
  inviter_id UUID,                    -- Partner UUID (null for admin invites)
  inviter_type TEXT,                  -- 'admin', 'location_partner', 'referral_partner', etc.
  inviter_email TEXT,                 -- Email of inviter for reference
  inviter_name TEXT,                  -- Name of inviter for reference

  -- Invitee (who is being invited)
  invitee_email TEXT NOT NULL,
  invitee_first_name TEXT,
  invitee_last_name TEXT,
  invite_type TEXT NOT NULL,          -- Type being invited as: 'location_partner', 'referral_partner', etc.

  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending', 'sent', 'accepted', 'expired', 'revoked'
  )),

  -- Clerk/Auth tracking
  clerk_user_id TEXT,                 -- Clerk user ID once created
  clerk_invitation_id TEXT,           -- Clerk invitation ID

  -- Result tracking
  created_partner_id UUID,            -- UUID of partner created when accepted
  created_partner_type TEXT,          -- Type of partner created

  -- Metadata
  message TEXT,                       -- Optional custom message with invite
  metadata JSONB DEFAULT '{}',        -- Additional data

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  expired_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_invites_inviter_id ON invites(inviter_id);
CREATE INDEX IF NOT EXISTS idx_invites_invitee_email ON invites(invitee_email);
CREATE INDEX IF NOT EXISTS idx_invites_status ON invites(status);
CREATE INDEX IF NOT EXISTS idx_invites_invite_type ON invites(invite_type);
CREATE INDEX IF NOT EXISTS idx_invites_created_partner_id ON invites(created_partner_id);

-- Update trigger
CREATE OR REPLACE FUNCTION update_invites_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_invites_updated_at ON invites;
CREATE TRIGGER trigger_invites_updated_at
  BEFORE UPDATE ON invites
  FOR EACH ROW
  EXECUTE FUNCTION update_invites_updated_at();

-- =============================================================================
-- COMMENTS
-- =============================================================================
COMMENT ON TABLE invites IS 'Tracks invitations sent to potential partners for earnings association';
COMMENT ON COLUMN invites.inviter_id IS 'Partner UUID who sent invite (null for admin invites)';
COMMENT ON COLUMN invites.inviter_type IS 'Type of inviter: admin, location_partner, referral_partner, etc.';
COMMENT ON COLUMN invites.invite_type IS 'Type of partner being invited as';
COMMENT ON COLUMN invites.created_partner_id IS 'UUID of partner record created when invite was accepted';

-- =============================================================================
-- VERIFICATION
-- =============================================================================
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'invites'
ORDER BY ordinal_position;
