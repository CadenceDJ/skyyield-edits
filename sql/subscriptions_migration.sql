-- =============================================================================
-- Subscriptions Table Migration
-- For Calculator Access Gating and Subscription Management
-- =============================================================================

-- Create the subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- User reference (links to Clerk user or calculator_users)
  user_id TEXT NOT NULL, -- Clerk user ID or UUID
  user_email TEXT,
  user_name TEXT,

  -- Stripe references
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT UNIQUE,
  stripe_price_id TEXT,

  -- Plan details
  plan_type TEXT NOT NULL DEFAULT 'basic' CHECK (plan_type IN ('free', 'basic', 'pro', 'enterprise')),
  plan_name TEXT,

  -- Pricing
  amount INTEGER DEFAULT 0, -- in cents
  currency TEXT DEFAULT 'usd',
  interval TEXT DEFAULT 'month' CHECK (interval IN ('month', 'year')),

  -- Status
  status TEXT NOT NULL DEFAULT 'trialing' CHECK (status IN (
    'trialing', 'active', 'paused', 'past_due', 'canceled', 'unpaid', 'incomplete'
  )),

  -- Pause handling
  paused_at TIMESTAMPTZ,
  paused_until TIMESTAMPTZ,
  pause_reason TEXT,

  -- Usage tracking
  calculations_used INTEGER DEFAULT 0,
  calculations_limit INTEGER DEFAULT 5, -- Free tier default

  -- Billing dates
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  trial_start TIMESTAMPTZ,
  trial_end TIMESTAMPTZ,
  canceled_at TIMESTAMPTZ,

  -- Cancellation info
  cancel_at_period_end BOOLEAN DEFAULT FALSE,
  cancellation_reason TEXT,

  -- Invoice history stored as JSONB
  billing_history JSONB DEFAULT '[]',

  -- Metadata
  metadata JSONB DEFAULT '{}',

  -- Audit
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_email ON subscriptions(user_email);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_type ON subscriptions(plan_type);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_subscription_id ON subscriptions(stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_customer_id ON subscriptions(stripe_customer_id);

-- Update trigger
CREATE OR REPLACE FUNCTION update_subscriptions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_subscriptions_updated_at ON subscriptions;
CREATE TRIGGER trigger_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_subscriptions_updated_at();

-- =============================================================================
-- SUBSCRIPTION PLANS REFERENCE TABLE (for pricing display)
-- =============================================================================
CREATE TABLE IF NOT EXISTS subscription_plans (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  plan_type TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  monthly_price INTEGER DEFAULT 0, -- in cents
  yearly_price INTEGER DEFAULT 0, -- in cents
  calculations_limit INTEGER DEFAULT 5,
  features JSONB DEFAULT '[]',
  stripe_price_id_monthly TEXT,
  stripe_price_id_yearly TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default plans
INSERT INTO subscription_plans (plan_type, name, description, monthly_price, yearly_price, calculations_limit, features, display_order)
VALUES
  ('free', 'Free', 'Basic access with limited calculations', 0, 0, 5, '["5 calculations/month", "Basic reports", "Email support"]', 0),
  ('basic', 'Basic', 'For individual users', 2900, 29000, 50, '["50 calculations/month", "Standard reports", "Email support", "Export to PDF"]', 1),
  ('pro', 'Pro', 'For power users', 7900, 79000, 200, '["200 calculations/month", "Advanced reports", "Priority support", "Export to PDF/Excel", "API access"]', 2),
  ('enterprise', 'Enterprise', 'For teams and businesses', 19900, 199000, -1, '["Unlimited calculations", "Custom reports", "Dedicated support", "White-label options", "API access", "Team management"]', 3)
ON CONFLICT (plan_type) DO NOTHING;

-- =============================================================================
-- COMMENTS
-- =============================================================================
COMMENT ON TABLE subscriptions IS 'Tracks calculator subscription status for access gating';
COMMENT ON COLUMN subscriptions.user_id IS 'Clerk user ID or internal UUID';
COMMENT ON COLUMN subscriptions.calculations_limit IS '-1 means unlimited';
COMMENT ON COLUMN subscriptions.paused_until IS 'If set, subscription is paused until this date';

-- =============================================================================
-- VERIFICATION
-- =============================================================================
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'subscriptions'
ORDER BY ordinal_position;
