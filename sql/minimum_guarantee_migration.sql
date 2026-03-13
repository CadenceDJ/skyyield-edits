-- =============================================================================
-- Minimum Guarantee Migration
-- Add minimum guarantee columns to partner tables and monthly_commissions
-- =============================================================================

-- =============================================================================
-- PARTNER TABLES - Add minimum guarantee columns
-- =============================================================================

-- Location Partners
ALTER TABLE location_partners
ADD COLUMN IF NOT EXISTS has_minimum_guarantee BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS minimum_guarantee_amount DECIMAL(10,2) DEFAULT 0;

-- Referral Partners
ALTER TABLE referral_partners
ADD COLUMN IF NOT EXISTS has_minimum_guarantee BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS minimum_guarantee_amount DECIMAL(10,2) DEFAULT 0;

-- Channel Partners
ALTER TABLE channel_partners
ADD COLUMN IF NOT EXISTS has_minimum_guarantee BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS minimum_guarantee_amount DECIMAL(10,2) DEFAULT 0;

-- Relationship Partners
ALTER TABLE relationship_partners
ADD COLUMN IF NOT EXISTS has_minimum_guarantee BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS minimum_guarantee_amount DECIMAL(10,2) DEFAULT 0;

-- =============================================================================
-- MONTHLY_COMMISSIONS TABLE - Add minimum guarantee tracking
-- =============================================================================

ALTER TABLE monthly_commissions
ADD COLUMN IF NOT EXISTS calculated_earnings DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS minimum_guarantee_applied BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS minimum_guarantee_amount DECIMAL(10,2) DEFAULT 0;

-- Add index for efficient queries on minimum guarantee payments
CREATE INDEX IF NOT EXISTS idx_monthly_commissions_minimum_applied
ON monthly_commissions(minimum_guarantee_applied)
WHERE minimum_guarantee_applied = true;

-- =============================================================================
-- COMMENTS
-- =============================================================================
COMMENT ON COLUMN location_partners.has_minimum_guarantee IS 'Whether partner has a minimum monthly guarantee';
COMMENT ON COLUMN location_partners.minimum_guarantee_amount IS 'Minimum monthly payout amount if guarantee is enabled';

COMMENT ON COLUMN monthly_commissions.calculated_earnings IS 'Base earnings before minimum guarantee applied';
COMMENT ON COLUMN monthly_commissions.minimum_guarantee_applied IS 'Whether minimum guarantee was triggered for this payment';
COMMENT ON COLUMN monthly_commissions.minimum_guarantee_amount IS 'The minimum guarantee amount (topup) that was applied';

-- =============================================================================
-- VERIFICATION
-- =============================================================================
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'monthly_commissions'
  AND column_name IN ('calculated_earnings', 'minimum_guarantee_applied', 'minimum_guarantee_amount')
ORDER BY column_name;
