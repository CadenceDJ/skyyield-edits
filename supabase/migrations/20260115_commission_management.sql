-- Commission Management Tables Migration
-- Created: 2026-01-15
-- Description: Tables for monthly commission calculation, approval workflow, and payout tracking

-- ============================================================================
-- ENUMS (with conflict handling)
-- ============================================================================

-- Commission run status enum
DO $$ BEGIN
  CREATE TYPE commission_run_status AS ENUM (
    'calculating',
    'pending_approval',
    'approved',
    'processing',
    'completed',
    'rejected',
    'failed'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Commission item status enum
DO $$ BEGIN
  CREATE TYPE commission_item_status AS ENUM (
    'calculated',
    'adjusted',
    'approved',
    'processing',
    'paid',
    'failed',
    'rejected',
    'on_hold'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Payout status enum
DO $$ BEGIN
  CREATE TYPE payout_status AS ENUM (
    'pending',
    'processing',
    'completed',
    'failed',
    'returned',
    'cancelled'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Partner type enum (for polymorphic references)
DO $$ BEGIN
  CREATE TYPE commission_partner_type AS ENUM (
    'location_partner',
    'referral_partner',
    'channel_partner',
    'relationship_partner',
    'contractor'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Commission type enum
DO $$ BEGIN
  CREATE TYPE commission_calculation_type AS ENUM (
    'percentage',
    'flat_fee',
    'per_gb',
    'per_device',
    'tiered'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Audit event category enum
DO $$ BEGIN
  CREATE TYPE audit_event_category AS ENUM (
    'calculation',
    'adjustment',
    'approval',
    'payment'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- COMMISSION RUNS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS commission_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Period information
  period VARCHAR(7) NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,

  -- Status tracking
  status commission_run_status NOT NULL DEFAULT 'calculating',

  -- Partner counts
  total_partners INTEGER DEFAULT 0,
  total_location_partners INTEGER DEFAULT 0,
  total_referral_partners INTEGER DEFAULT 0,
  total_channel_partners INTEGER DEFAULT 0,
  total_relationship_partners INTEGER DEFAULT 0,
  total_contractors INTEGER DEFAULT 0,

  -- Token totals
  total_syx_tokens DECIMAL(20, 8) DEFAULT 0,
  total_syh_tokens DECIMAL(20, 8) DEFAULT 0,

  -- Price snapshots used for calculation
  syx_price_used DECIMAL(12, 6),
  syh_price_used DECIMAL(12, 6),

  -- Financial totals
  total_earnings_usd DECIMAL(14, 2) DEFAULT 0,
  total_gross_commission DECIMAL(14, 2) DEFAULT 0,
  total_net_commission DECIMAL(14, 2) DEFAULT 0,
  total_fees DECIMAL(14, 2) DEFAULT 0,

  -- Calculation metadata
  calculation_details JSONB DEFAULT '{}',

  -- Created by
  created_by VARCHAR(255),
  created_by_name VARCHAR(255),

  -- Approval tracking
  approved_by VARCHAR(255),
  approved_by_name VARCHAR(255),
  approved_at TIMESTAMPTZ,

  -- Rejection tracking
  rejected_by VARCHAR(255),
  rejected_by_name VARCHAR(255),
  rejected_at TIMESTAMPTZ,
  rejection_reason TEXT,

  -- Processing tracking
  processing_started_at TIMESTAMPTZ,
  processing_completed_at TIMESTAMPTZ,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT unique_commission_run_period UNIQUE (period)
);

-- Indexes for commission_runs
CREATE INDEX IF NOT EXISTS idx_commission_runs_period ON commission_runs(period);
CREATE INDEX IF NOT EXISTS idx_commission_runs_status ON commission_runs(status);
CREATE INDEX IF NOT EXISTS idx_commission_runs_created_at ON commission_runs(created_at DESC);

-- ============================================================================
-- COMMISSION RUN ITEMS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS commission_run_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Run reference
  commission_run_id UUID NOT NULL REFERENCES commission_runs(id) ON DELETE CASCADE,

  -- Partner identification (polymorphic)
  partner_type commission_partner_type NOT NULL,
  partner_id UUID NOT NULL,
  partner_name VARCHAR(255),
  partner_company VARCHAR(255),
  partner_email VARCHAR(255),

  -- Commission calculation
  commission_rate DECIMAL(5, 4),
  commission_type commission_calculation_type DEFAULT 'percentage',

  -- Token earnings for the period
  syx_tokens_earned DECIMAL(20, 8) DEFAULT 0,
  syh_tokens_earned DECIMAL(20, 8) DEFAULT 0,
  syx_usd_value DECIMAL(14, 2) DEFAULT 0,
  syh_usd_value DECIMAL(14, 2) DEFAULT 0,
  total_earnings_usd DECIMAL(14, 2) DEFAULT 0,

  -- Device/venue counts
  device_count INTEGER DEFAULT 0,
  venue_count INTEGER DEFAULT 0,

  -- Detailed earnings breakdown
  earnings_breakdown JSONB DEFAULT '[]',

  -- Commission amounts
  calculated_amount DECIMAL(14, 2) NOT NULL,
  gross_amount DECIMAL(14, 2) NOT NULL,
  fee_amount DECIMAL(14, 2) DEFAULT 0,
  net_amount DECIMAL(14, 2) NOT NULL,

  -- Adjustment tracking
  was_adjusted BOOLEAN DEFAULT FALSE,
  original_amount DECIMAL(14, 2),
  adjustment_reason TEXT,
  adjusted_by VARCHAR(255),
  adjusted_by_name VARCHAR(255),
  adjusted_at TIMESTAMPTZ,

  -- Status tracking
  status commission_item_status NOT NULL DEFAULT 'calculated',
  status_changed_at TIMESTAMPTZ,

  -- Rejection tracking
  rejected_by VARCHAR(255),
  rejected_by_name VARCHAR(255),
  rejected_at TIMESTAMPTZ,
  rejection_reason TEXT,

  -- QuickBooks integration
  qbo_cogs_account VARCHAR(255),
  qbo_expense_id VARCHAR(255),
  qbo_synced_at TIMESTAMPTZ,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for commission_run_items
CREATE INDEX IF NOT EXISTS idx_commission_run_items_run_id ON commission_run_items(commission_run_id);
CREATE INDEX IF NOT EXISTS idx_commission_run_items_partner ON commission_run_items(partner_type, partner_id);
CREATE INDEX IF NOT EXISTS idx_commission_run_items_status ON commission_run_items(status);
CREATE INDEX IF NOT EXISTS idx_commission_run_items_gross_amount ON commission_run_items(gross_amount DESC);

-- ============================================================================
-- PARTNER PAYOUTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS partner_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Partner identification
  partner_type commission_partner_type NOT NULL,
  partner_id UUID NOT NULL,

  -- Commission references
  commission_run_id UUID REFERENCES commission_runs(id) ON DELETE SET NULL,
  commission_run_item_id UUID REFERENCES commission_run_items(id) ON DELETE SET NULL,

  -- Trolley integration
  trolley_recipient_id VARCHAR(255),
  trolley_payment_id VARCHAR(255),
  trolley_batch_id VARCHAR(255),

  -- Payment amounts
  gross_amount DECIMAL(14, 2) NOT NULL,
  fee_amount DECIMAL(14, 2) DEFAULT 0,
  net_amount DECIMAL(14, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',

  -- Payment method details
  payment_method VARCHAR(50),
  payment_method_details JSONB DEFAULT '{}',

  -- Status tracking
  status payout_status NOT NULL DEFAULT 'pending',
  status_changed_at TIMESTAMPTZ,

  -- Period reference
  period VARCHAR(7),
  memo TEXT,

  -- Processing timestamps
  submitted_at TIMESTAMPTZ,
  processed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,

  -- Error tracking
  error_message TEXT,
  error_code VARCHAR(50),
  retry_count INTEGER DEFAULT 0,
  last_retry_at TIMESTAMPTZ,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for partner_payouts
CREATE INDEX IF NOT EXISTS idx_partner_payouts_partner ON partner_payouts(partner_type, partner_id);
CREATE INDEX IF NOT EXISTS idx_partner_payouts_run_id ON partner_payouts(commission_run_id);
CREATE INDEX IF NOT EXISTS idx_partner_payouts_item_id ON partner_payouts(commission_run_item_id);
CREATE INDEX IF NOT EXISTS idx_partner_payouts_status ON partner_payouts(status);
CREATE INDEX IF NOT EXISTS idx_partner_payouts_period ON partner_payouts(period);
CREATE INDEX IF NOT EXISTS idx_partner_payouts_trolley_payment ON partner_payouts(trolley_payment_id);
CREATE INDEX IF NOT EXISTS idx_partner_payouts_created_at ON partner_payouts(created_at DESC);

-- ============================================================================
-- COMMISSION AUDIT LOG TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS commission_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Event identification
  event_type VARCHAR(100) NOT NULL,
  event_category audit_event_category NOT NULL,

  -- References (all optional to support various event types)
  commission_run_id UUID REFERENCES commission_runs(id) ON DELETE SET NULL,
  commission_run_item_id UUID REFERENCES commission_run_items(id) ON DELETE SET NULL,
  partner_payout_id UUID REFERENCES partner_payouts(id) ON DELETE SET NULL,

  -- Partner context
  partner_type commission_partner_type,
  partner_id UUID,
  partner_name VARCHAR(255),

  -- Event details
  description TEXT NOT NULL,
  old_values JSONB DEFAULT '{}',
  new_values JSONB DEFAULT '{}',
  metadata JSONB DEFAULT '{}',

  -- Actor information
  performed_by VARCHAR(255),
  performed_by_name VARCHAR(255),
  performed_by_type VARCHAR(50),

  -- IP and user agent for security
  ip_address INET,
  user_agent TEXT,

  -- Timestamp
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for commission_audit_log
CREATE INDEX IF NOT EXISTS idx_commission_audit_log_event_type ON commission_audit_log(event_type);
CREATE INDEX IF NOT EXISTS idx_commission_audit_log_category ON commission_audit_log(event_category);
CREATE INDEX IF NOT EXISTS idx_commission_audit_log_run_id ON commission_audit_log(commission_run_id);
CREATE INDEX IF NOT EXISTS idx_commission_audit_log_item_id ON commission_audit_log(commission_run_item_id);
CREATE INDEX IF NOT EXISTS idx_commission_audit_log_partner ON commission_audit_log(partner_type, partner_id);
CREATE INDEX IF NOT EXISTS idx_commission_audit_log_created_at ON commission_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commission_audit_log_performed_by ON commission_audit_log(performed_by);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE commission_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE commission_run_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE commission_audit_log ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for clean re-runs)
DROP POLICY IF EXISTS "Service role bypass for commission_runs" ON commission_runs;
DROP POLICY IF EXISTS "Admins can view all commission runs" ON commission_runs;
DROP POLICY IF EXISTS "Admins can insert commission runs" ON commission_runs;
DROP POLICY IF EXISTS "Admins can update commission runs" ON commission_runs;
DROP POLICY IF EXISTS "Admins can delete commission runs" ON commission_runs;

DROP POLICY IF EXISTS "Service role bypass for commission_run_items" ON commission_run_items;
DROP POLICY IF EXISTS "Admins can view all commission items" ON commission_run_items;
DROP POLICY IF EXISTS "Admins can manage commission items" ON commission_run_items;
DROP POLICY IF EXISTS "Partners can view their own commission items" ON commission_run_items;

DROP POLICY IF EXISTS "Service role bypass for partner_payouts" ON partner_payouts;
DROP POLICY IF EXISTS "Admins can view all payouts" ON partner_payouts;
DROP POLICY IF EXISTS "Admins can manage payouts" ON partner_payouts;
DROP POLICY IF EXISTS "Partners can view their own payouts" ON partner_payouts;

DROP POLICY IF EXISTS "Service role bypass for commission_audit_log" ON commission_audit_log;
DROP POLICY IF EXISTS "Admins can view audit logs" ON commission_audit_log;
DROP POLICY IF EXISTS "System can insert audit logs" ON commission_audit_log;

-- ============================================================================
-- SERVICE ROLE BYPASS POLICIES (for API routes using service role key)
-- ============================================================================

-- Service role has full access (bypasses RLS when using service_role key)
CREATE POLICY "Service role bypass for commission_runs" ON commission_runs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role bypass for commission_run_items" ON commission_run_items
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role bypass for partner_payouts" ON partner_payouts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role bypass for commission_audit_log" ON commission_audit_log
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- AUTHENTICATED USER POLICIES
-- ============================================================================

-- Commission Runs - Admin access
CREATE POLICY "Admins can view all commission runs" ON commission_runs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Admins can insert commission runs" ON commission_runs
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Admins can update commission runs" ON commission_runs
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Admins can delete commission runs" ON commission_runs
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  );

-- Commission Run Items - Admin and partner access
CREATE POLICY "Admins can manage commission items" ON commission_run_items
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Partners can view their own commission items" ON commission_run_items
  FOR SELECT TO authenticated
  USING (
    (partner_type = 'location_partner' AND EXISTS (
      SELECT 1 FROM location_partners lp
      JOIN users u ON u.id = lp.user_id
      WHERE lp.id = commission_run_items.partner_id
      AND u.clerk_id = auth.uid()::text
    ))
    OR
    (partner_type = 'referral_partner' AND EXISTS (
      SELECT 1 FROM referral_partners rp
      JOIN users u ON u.id = rp.user_id
      WHERE rp.id = commission_run_items.partner_id
      AND u.clerk_id = auth.uid()::text
    ))
    OR
    (partner_type = 'channel_partner' AND EXISTS (
      SELECT 1 FROM channel_partners cp
      JOIN users u ON u.id = cp.user_id
      WHERE cp.id = commission_run_items.partner_id
      AND u.clerk_id = auth.uid()::text
    ))
    OR
    (partner_type = 'relationship_partner' AND EXISTS (
      SELECT 1 FROM relationship_partners rp
      JOIN users u ON u.id = rp.user_id
      WHERE rp.id = commission_run_items.partner_id
      AND u.clerk_id = auth.uid()::text
    ))
  );

-- Partner Payouts - Admin and partner access
CREATE POLICY "Admins can manage payouts" ON partner_payouts
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Partners can view their own payouts" ON partner_payouts
  FOR SELECT TO authenticated
  USING (
    (partner_type = 'location_partner' AND EXISTS (
      SELECT 1 FROM location_partners lp
      JOIN users u ON u.id = lp.user_id
      WHERE lp.id = partner_payouts.partner_id
      AND u.clerk_id = auth.uid()::text
    ))
    OR
    (partner_type = 'referral_partner' AND EXISTS (
      SELECT 1 FROM referral_partners rp
      JOIN users u ON u.id = rp.user_id
      WHERE rp.id = partner_payouts.partner_id
      AND u.clerk_id = auth.uid()::text
    ))
    OR
    (partner_type = 'channel_partner' AND EXISTS (
      SELECT 1 FROM channel_partners cp
      JOIN users u ON u.id = cp.user_id
      WHERE cp.id = partner_payouts.partner_id
      AND u.clerk_id = auth.uid()::text
    ))
    OR
    (partner_type = 'relationship_partner' AND EXISTS (
      SELECT 1 FROM relationship_partners rp
      JOIN users u ON u.id = rp.user_id
      WHERE rp.id = partner_payouts.partner_id
      AND u.clerk_id = auth.uid()::text
    ))
  );

-- Audit Log - Admin read, system write
CREATE POLICY "Admins can view audit logs" ON commission_audit_log
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.clerk_id = auth.uid()::text
      AND users.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "System can insert audit logs" ON commission_audit_log
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================================

-- Function to update updated_at timestamp (create if not exists)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS update_commission_runs_updated_at ON commission_runs;
DROP TRIGGER IF EXISTS update_commission_run_items_updated_at ON commission_run_items;
DROP TRIGGER IF EXISTS update_partner_payouts_updated_at ON partner_payouts;

-- Create triggers
CREATE TRIGGER update_commission_runs_updated_at
  BEFORE UPDATE ON commission_runs
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_commission_run_items_updated_at
  BEFORE UPDATE ON commission_run_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_partner_payouts_updated_at
  BEFORE UPDATE ON partner_payouts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- HELPER VIEWS
-- ============================================================================

-- View for commission run summaries
CREATE OR REPLACE VIEW commission_run_summaries AS
SELECT
  cr.id,
  cr.period,
  cr.status,
  cr.total_partners,
  cr.total_gross_commission,
  cr.total_net_commission,
  cr.syx_price_used,
  cr.syh_price_used,
  cr.created_at,
  cr.approved_at,
  COUNT(CASE WHEN cri.status = 'calculated' THEN 1 END) as pending_items,
  COUNT(CASE WHEN cri.status = 'approved' THEN 1 END) as approved_items,
  COUNT(CASE WHEN cri.status = 'paid' THEN 1 END) as paid_items,
  COUNT(CASE WHEN cri.status = 'rejected' THEN 1 END) as rejected_items
FROM commission_runs cr
LEFT JOIN commission_run_items cri ON cri.commission_run_id = cr.id
GROUP BY cr.id;

-- View for partner commission history
CREATE OR REPLACE VIEW partner_commission_history AS
SELECT
  cri.partner_type,
  cri.partner_id,
  cri.partner_name,
  cri.partner_company,
  cr.period,
  cri.total_earnings_usd,
  cri.gross_amount,
  cri.net_amount,
  cri.status as item_status,
  pp.status as payout_status,
  pp.completed_at as paid_at
FROM commission_run_items cri
JOIN commission_runs cr ON cr.id = cri.commission_run_id
LEFT JOIN partner_payouts pp ON pp.commission_run_item_id = cri.id
ORDER BY cr.period DESC, cri.gross_amount DESC;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE commission_runs IS 'Monthly commission calculation runs with totals and approval status';
COMMENT ON TABLE commission_run_items IS 'Individual partner commission calculations for each run';
COMMENT ON TABLE partner_payouts IS 'Payment records for commission payouts via Trolley';
COMMENT ON TABLE commission_audit_log IS 'Audit trail for all commission-related actions';

COMMENT ON COLUMN commission_runs.period IS 'Month period in YYYY-MM format';
COMMENT ON COLUMN commission_runs.syx_price_used IS '30-day average SYX price used for calculation';
COMMENT ON COLUMN commission_runs.syh_price_used IS '30-day average SYH price used for calculation';
COMMENT ON COLUMN commission_run_items.earnings_breakdown IS 'JSON array of earnings by device/venue';
COMMENT ON COLUMN partner_payouts.trolley_recipient_id IS 'Trolley recipient ID for payment processing';
