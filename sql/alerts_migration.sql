-- =============================================================================
-- Alerts System Migration
-- For Admin Alert Configuration and Notification Tracking
-- =============================================================================

-- Create the alert_settings table
CREATE TABLE IF NOT EXISTS alert_settings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- Alert type identifier
  alert_type TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'general', -- pipeline, forms, documents, payments, devices, subscriptions, custom

  -- Status
  enabled BOOLEAN DEFAULT TRUE,

  -- Channel configuration
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'both')),

  -- Recipients configuration
  recipients TEXT NOT NULL DEFAULT 'admin' CHECK (recipients IN ('admin', 'partner', 'both')),
  admin_emails TEXT[], -- Array of admin email addresses
  admin_phones TEXT[], -- Array of admin phone numbers for SMS

  -- Message templates
  email_subject_template TEXT,
  email_body_template TEXT,
  sms_template TEXT,

  -- Template variables available for this alert type (for UI reference)
  available_variables JSONB DEFAULT '[]',

  -- Trigger configuration
  trigger_conditions JSONB DEFAULT '{}', -- Optional conditions for when to trigger

  -- Rate limiting
  rate_limit_minutes INTEGER DEFAULT 0, -- 0 = no limit
  last_triggered_at TIMESTAMPTZ,

  -- Audit
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by TEXT,
  updated_by TEXT
);

-- Create the alert_logs table
CREATE TABLE IF NOT EXISTS alert_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- Alert reference
  alert_setting_id UUID REFERENCES alert_settings(id) ON DELETE SET NULL,
  alert_type TEXT NOT NULL,

  -- Recipient info
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('admin', 'partner')),
  recipient_id TEXT, -- Partner ID if partner, null if admin
  recipient_email TEXT,
  recipient_phone TEXT,
  recipient_name TEXT,

  -- Channel used
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),

  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'bounced')),
  error_message TEXT,

  -- Message content (for debugging/audit)
  subject TEXT,
  body TEXT,

  -- External service references
  external_id TEXT, -- Resend message ID or Twilio SID

  -- Context data that triggered the alert
  context_data JSONB DEFAULT '{}',

  -- Timestamps
  queued_at TIMESTAMPTZ DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,

  -- Audit
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_alert_settings_type ON alert_settings(alert_type);
CREATE INDEX IF NOT EXISTS idx_alert_settings_enabled ON alert_settings(enabled);
CREATE INDEX IF NOT EXISTS idx_alert_settings_category ON alert_settings(category);

CREATE INDEX IF NOT EXISTS idx_alert_logs_alert_type ON alert_logs(alert_type);
CREATE INDEX IF NOT EXISTS idx_alert_logs_status ON alert_logs(status);
CREATE INDEX IF NOT EXISTS idx_alert_logs_recipient_id ON alert_logs(recipient_id);
CREATE INDEX IF NOT EXISTS idx_alert_logs_created_at ON alert_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_alert_logs_channel ON alert_logs(channel);

-- Update trigger for alert_settings
CREATE OR REPLACE FUNCTION update_alert_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_alert_settings_updated_at ON alert_settings;
CREATE TRIGGER trigger_alert_settings_updated_at
  BEFORE UPDATE ON alert_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_alert_settings_updated_at();

-- =============================================================================
-- INSERT DEFAULT ALERT TYPES
-- =============================================================================

INSERT INTO alert_settings (alert_type, display_name, description, category, enabled, channel, recipients, email_subject_template, email_body_template, sms_template, available_variables)
VALUES
  -- Pipeline Stage Changes
  ('pipeline_stage_change', 'Pipeline Stage Change', 'Triggered when a partner moves to a new pipeline stage', 'pipeline', true, 'email', 'both',
   'Partner {{partner_name}} moved to {{new_stage}}',
   'Hello,\n\n{{partner_name}} has moved from {{old_stage}} to {{new_stage}} in the pipeline.\n\nPartner Type: {{partner_type}}\nDate: {{date}}\n\nBest regards,\nSkyYield',
   '{{partner_name}} moved to {{new_stage}} stage',
   '["partner_name", "partner_type", "old_stage", "new_stage", "date"]'),

  -- Form Submissions
  ('form_submission', 'Form Submission', 'Triggered when a partner submits a form', 'forms', true, 'email', 'admin',
   'New Form Submission: {{form_name}}',
   'Hello,\n\n{{partner_name}} has submitted the form "{{form_name}}".\n\nPartner Type: {{partner_type}}\nSubmitted: {{date}}\n\nView in admin portal to review.\n\nBest regards,\nSkyYield',
   'New form submission from {{partner_name}}: {{form_name}}',
   '["partner_name", "partner_type", "form_name", "date"]'),

  -- Document Signing
  ('document_signed', 'Document Signed', 'Triggered when a document is signed via DocuSeal', 'documents', true, 'email', 'both',
   'Document Signed: {{document_name}}',
   'Hello,\n\nThe document "{{document_name}}" has been signed by {{signer_name}}.\n\nPartner: {{partner_name}}\nSigned: {{date}}\n\nBest regards,\nSkyYield',
   '{{document_name}} signed by {{signer_name}}',
   '["partner_name", "document_name", "signer_name", "date"]'),

  -- Payment Processing
  ('payment_processed', 'Payment Processed', 'Triggered when a payment is processed', 'payments', true, 'email', 'partner',
   'Payment Processed: ${{amount}}',
   'Hello {{partner_name}},\n\nYour payment of ${{amount}} has been processed.\n\nPayment Method: {{payment_method}}\nReference: {{reference}}\nDate: {{date}}\n\nBest regards,\nSkyYield',
   'Payment of ${{amount}} processed. Ref: {{reference}}',
   '["partner_name", "amount", "payment_method", "reference", "date"]'),

  ('payment_failed', 'Payment Failed', 'Triggered when a payment fails', 'payments', true, 'both', 'both',
   'Payment Failed: ${{amount}}',
   'Hello,\n\nA payment of ${{amount}} for {{partner_name}} has failed.\n\nReason: {{reason}}\nDate: {{date}}\n\nPlease review and take action.\n\nBest regards,\nSkyYield',
   'Payment failed for {{partner_name}}: ${{amount}}. {{reason}}',
   '["partner_name", "amount", "reason", "date"]'),

  -- Device Status
  ('device_offline', 'Device Offline', 'Triggered when a device goes offline', 'devices', true, 'email', 'both',
   'Device Offline: {{device_name}}',
   'Hello,\n\nDevice "{{device_name}}" at {{venue_name}} has gone offline.\n\nLast seen: {{last_seen}}\nLocation: {{location}}\n\nPlease investigate.\n\nBest regards,\nSkyYield',
   'Device {{device_name}} offline at {{venue_name}}',
   '["device_name", "venue_name", "last_seen", "location"]'),

  ('device_online', 'Device Online', 'Triggered when a device comes back online', 'devices', false, 'email', 'admin',
   'Device Online: {{device_name}}',
   'Hello,\n\nDevice "{{device_name}}" at {{venue_name}} is back online.\n\nOnline since: {{date}}\n\nBest regards,\nSkyYield',
   'Device {{device_name}} is back online',
   '["device_name", "venue_name", "date"]'),

  -- Subscription Events
  ('subscription_created', 'New Subscription', 'Triggered when a new subscription is created', 'subscriptions', true, 'email', 'admin',
   'New Subscription: {{plan_name}}',
   'Hello,\n\nA new subscription has been created.\n\nUser: {{user_name}} ({{user_email}})\nPlan: {{plan_name}}\nAmount: ${{amount}}/{{interval}}\nDate: {{date}}\n\nBest regards,\nSkyYield',
   'New subscription: {{user_name}} - {{plan_name}}',
   '["user_name", "user_email", "plan_name", "amount", "interval", "date"]'),

  ('subscription_canceled', 'Subscription Canceled', 'Triggered when a subscription is canceled', 'subscriptions', true, 'email', 'admin',
   'Subscription Canceled: {{user_name}}',
   'Hello,\n\nA subscription has been canceled.\n\nUser: {{user_name}} ({{user_email}})\nPlan: {{plan_name}}\nReason: {{reason}}\nDate: {{date}}\n\nBest regards,\nSkyYield',
   'Subscription canceled: {{user_name}}',
   '["user_name", "user_email", "plan_name", "reason", "date"]'),

  ('subscription_past_due', 'Subscription Past Due', 'Triggered when a subscription payment is past due', 'subscriptions', true, 'both', 'both',
   'Subscription Past Due: {{user_name}}',
   'Hello,\n\nA subscription payment is past due.\n\nUser: {{user_name}} ({{user_email}})\nPlan: {{plan_name}}\nAmount Due: ${{amount}}\nDue Date: {{due_date}}\n\nPlease update payment method.\n\nBest regards,\nSkyYield',
   'Subscription past due for {{user_name}}: ${{amount}}',
   '["user_name", "user_email", "plan_name", "amount", "due_date"]'),

  -- Partner Onboarding
  ('partner_registered', 'New Partner Registration', 'Triggered when a new partner registers', 'pipeline', true, 'email', 'admin',
   'New Partner Registration: {{partner_name}}',
   'Hello,\n\nA new partner has registered.\n\nName: {{partner_name}}\nEmail: {{partner_email}}\nType: {{partner_type}}\nDate: {{date}}\n\nReview and approve in the admin portal.\n\nBest regards,\nSkyYield',
   'New partner: {{partner_name}} ({{partner_type}})',
   '["partner_name", "partner_email", "partner_type", "date"]'),

  ('partner_approved', 'Partner Approved', 'Triggered when a partner is approved', 'pipeline', true, 'email', 'partner',
   'Welcome to SkyYield - You''re Approved!',
   'Hello {{partner_name}},\n\nCongratulations! Your partner application has been approved.\n\nYou can now access your partner portal and start earning.\n\nPartner Type: {{partner_type}}\nApproved: {{date}}\n\nWelcome aboard!\n\nBest regards,\nThe SkyYield Team',
   'Congrats {{partner_name}}! Your SkyYield application is approved.',
   '["partner_name", "partner_type", "date"]'),

  -- Invite Flow
  ('invite_sent', 'Invite Sent', 'Triggered when an invite is sent', 'pipeline', false, 'email', 'admin',
   'Invite Sent to {{invite_email}}',
   'Hello,\n\nAn invite has been sent.\n\nTo: {{invite_email}}\nRole: {{invite_role}}\nSent by: {{inviter_name}}\nDate: {{date}}\n\nBest regards,\nSkyYield',
   'Invite sent to {{invite_email}}',
   '["invite_email", "invite_role", "inviter_name", "date"]'),

  ('invite_accepted', 'Invite Accepted', 'Triggered when an invite is accepted', 'pipeline', true, 'email', 'admin',
   'Invite Accepted: {{user_name}}',
   'Hello,\n\nAn invite has been accepted.\n\nUser: {{user_name}} ({{user_email}})\nRole: {{invite_role}}\nDate: {{date}}\n\nBest regards,\nSkyYield',
   '{{user_name}} accepted invite for {{invite_role}}',
   '["user_name", "user_email", "invite_role", "date"]')

ON CONFLICT (alert_type) DO NOTHING;

-- =============================================================================
-- COMMENTS
-- =============================================================================
COMMENT ON TABLE alert_settings IS 'Configuration for system alerts and notifications';
COMMENT ON TABLE alert_logs IS 'Log of all sent alerts for auditing and debugging';
COMMENT ON COLUMN alert_settings.available_variables IS 'JSON array of variable names available in templates';
COMMENT ON COLUMN alert_settings.rate_limit_minutes IS '0 means no rate limiting';
COMMENT ON COLUMN alert_logs.context_data IS 'JSON object with context that triggered the alert';

-- =============================================================================
-- VERIFICATION
-- =============================================================================
SELECT alert_type, display_name, enabled, channel, recipients
FROM alert_settings
ORDER BY category, display_name;
