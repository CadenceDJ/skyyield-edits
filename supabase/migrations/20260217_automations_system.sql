-- ============================================================
-- SkyYield Automations System Migration
-- Created: 2026-02-17
-- Description: Complete automation workflow engine for partner onboarding
-- ============================================================

-- ============================================================
-- TABLE: automations
-- Core automation definitions with triggers, conditions, and actions
-- ============================================================
CREATE TABLE IF NOT EXISTS automations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    workflow TEXT NOT NULL CHECK (workflow IN (
        'location_partner',
        'referral_partner',
        'channel_partner',
        'relationship_partner',
        'contractor',
        'employee',
        'scheduled',
        'system'
    )),
    trigger_type TEXT NOT NULL CHECK (trigger_type IN (
        'manual',
        'form_submitted',
        'stage_change',
        'webhook',
        'schedule',
        'task_completed'
    )),
    trigger_config JSONB DEFAULT '{}',
    conditions JSONB DEFAULT '[]',
    actions JSONB DEFAULT '[]',
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    run_count INTEGER DEFAULT 0,
    last_run_at TIMESTAMPTZ,
    last_error TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID
);

-- ============================================================
-- TABLE: automation_log
-- Execution history for all automation runs
-- ============================================================
CREATE TABLE IF NOT EXISTS automation_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    automation_id UUID REFERENCES automations(id) ON DELETE SET NULL,
    automation_name TEXT,
    partner_id UUID,
    partner_type TEXT,
    trigger_type TEXT,
    trigger_data JSONB,
    actions_executed JSONB DEFAULT '[]',
    actions_count INTEGER DEFAULT 0,
    status TEXT CHECK (status IN (
        'pending',
        'running',
        'success',
        'partial',
        'failed',
        'skipped'
    )),
    error_message TEXT,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    duration_ms INTEGER,
    triggered_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABLE: automation_queue
-- Delayed/scheduled action execution queue
-- ============================================================
CREATE TABLE IF NOT EXISTS automation_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    automation_id UUID REFERENCES automations(id) ON DELETE CASCADE,
    log_id UUID REFERENCES automation_log(id) ON DELETE CASCADE,
    action JSONB NOT NULL,
    action_index INTEGER NOT NULL,
    partner_id UUID,
    partner_type TEXT,
    variables JSONB DEFAULT '{}',
    scheduled_for TIMESTAMPTZ NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN (
        'pending',
        'processing',
        'completed',
        'failed',
        'cancelled'
    )),
    attempts INTEGER DEFAULT 0,
    max_attempts INTEGER DEFAULT 3,
    last_attempt_at TIMESTAMPTZ,
    last_error TEXT,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================

-- automations indexes
CREATE INDEX IF NOT EXISTS idx_automations_workflow ON automations(workflow);
CREATE INDEX IF NOT EXISTS idx_automations_trigger_type ON automations(trigger_type);
CREATE INDEX IF NOT EXISTS idx_automations_is_active ON automations(is_active);
CREATE INDEX IF NOT EXISTS idx_automations_workflow_active ON automations(workflow, is_active) WHERE is_active = true;

-- automation_log indexes
CREATE INDEX IF NOT EXISTS idx_automation_log_automation_id ON automation_log(automation_id);
CREATE INDEX IF NOT EXISTS idx_automation_log_partner_id ON automation_log(partner_id);
CREATE INDEX IF NOT EXISTS idx_automation_log_status ON automation_log(status);
CREATE INDEX IF NOT EXISTS idx_automation_log_created_at ON automation_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_log_partner_status ON automation_log(partner_id, status);

-- automation_queue indexes
CREATE INDEX IF NOT EXISTS idx_automation_queue_automation_id ON automation_queue(automation_id);
CREATE INDEX IF NOT EXISTS idx_automation_queue_status ON automation_queue(status);
CREATE INDEX IF NOT EXISTS idx_automation_queue_scheduled_for ON automation_queue(scheduled_for);
CREATE INDEX IF NOT EXISTS idx_automation_queue_pending ON automation_queue(scheduled_for) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_automation_queue_partner_id ON automation_queue(partner_id);

-- ============================================================
-- TRIGGER: updated_at for automations
-- ============================================================
CREATE OR REPLACE FUNCTION update_automations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_automations_updated_at ON automations;
CREATE TRIGGER trigger_automations_updated_at
    BEFORE UPDATE ON automations
    FOR EACH ROW
    EXECUTE FUNCTION update_automations_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

-- Enable RLS
ALTER TABLE automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_queue ENABLE ROW LEVEL SECURITY;

-- Service role bypass policies
CREATE POLICY "Service role has full access to automations"
    ON automations FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to automation_log"
    ON automation_log FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to automation_queue"
    ON automation_queue FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

-- Authenticated users can read automations (for admin UI)
CREATE POLICY "Authenticated users can read automations"
    ON automations FOR SELECT
    USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can read automation_log"
    ON automation_log FOR SELECT
    USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can read automation_queue"
    ON automation_queue FOR SELECT
    USING (auth.role() = 'authenticated');

-- ============================================================
-- GRANTS
-- ============================================================
GRANT ALL ON automations TO authenticated;
GRANT ALL ON automations TO service_role;
GRANT ALL ON automation_log TO authenticated;
GRANT ALL ON automation_log TO service_role;
GRANT ALL ON automation_queue TO authenticated;
GRANT ALL ON automation_queue TO service_role;

-- ============================================================
-- SEED DATA: Location Partner Workflow
-- ============================================================

INSERT INTO automations (name, description, workflow, trigger_type, trigger_config, conditions, actions, sort_order) VALUES

-- LP Invite Sent
(
    'LP Invite Sent',
    'Triggered when admin sends an invite to a potential location partner',
    'location_partner',
    'manual',
    '{"action": "send_invite"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "INVITE_SENT", "order": 1},
        {"type": "create_task", "title": "Follow up on invite: {{company_name}}", "assignee": "admin", "due_days": 3, "severity": "normal", "auto_complete_trigger": "APPLICATION_RECEIVED", "order": 2},
        {"type": "advance_stage", "to_stage": "invited", "order": 3}
    ]',
    10
),

-- LP Application Received
(
    'LP Application Received',
    'Triggered when a location partner submits their application form',
    'location_partner',
    'form_submitted',
    '{"form_id": "lp_application"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "APPLICATION_RECEIVED", "order": 1},
        {"type": "complete_task", "completion_trigger": "APPLICATION_RECEIVED", "order": 2},
        {"type": "create_task", "title": "Review application: {{company_name}}", "assignee": "admin", "due_days": 2, "severity": "high", "auto_complete_trigger": "STAGE_APPROVED", "order": 3},
        {"type": "advance_stage", "to_stage": "applied", "order": 4}
    ]',
    20
),

-- LP Application Approved
(
    'LP Application Approved',
    'Triggered when admin approves a location partner application',
    'location_partner',
    'stage_change',
    '{"to_stage": "approved"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "APPLICATION_APPROVED", "order": 1},
        {"type": "complete_task", "completion_trigger": "STAGE_APPROVED", "order": 2},
        {"type": "create_task", "title": "Awaiting discovery booking: {{company_name}}", "assignee": "partner", "due_days": 7, "severity": "normal", "auto_complete_trigger": "CALENDLY_BOOKED", "order": 3}
    ]',
    30
),

-- LP Discovery Scheduled
(
    'LP Discovery Scheduled',
    'Triggered when partner books a discovery call via Calendly',
    'location_partner',
    'webhook',
    '{"source": "calendly", "event": "invitee.created", "link_type": "discovery"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "DISCOVERY_SCHEDULED", "order": 1},
        {"type": "complete_task", "completion_trigger": "CALENDLY_BOOKED", "order": 2},
        {"type": "create_task", "title": "Conduct discovery call: {{company_name}}", "assignee": "admin", "due_days": 1, "severity": "high", "auto_complete_trigger": "DISCOVERY_COMPLETED", "order": 3},
        {"type": "advance_stage", "to_stage": "discovery_scheduled", "order": 4}
    ]',
    40
),

-- LP Agreement Signed
(
    'LP Agreement Signed',
    'Triggered when partner signs agreement via DocuSeal',
    'location_partner',
    'webhook',
    '{"source": "docuseal", "event": "form.completed"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "AGREEMENT_SIGNED", "order": 1},
        {"type": "complete_task", "completion_trigger": "DOCUMENT_SIGNED", "order": 2},
        {"type": "create_task", "title": "Schedule installation: {{company_name}}", "assignee": "admin", "due_days": 3, "severity": "high", "auto_complete_trigger": "INSTALL_SCHEDULED", "order": 3},
        {"type": "advance_stage", "to_stage": "agreement_signed", "order": 4},
        {"type": "send_notification", "template_key": "PORTAL_INVITE_SENT", "delay_hours": 1, "order": 5},
        {"type": "send_notification", "template_key": "PAYMENT_SETUP_INVITE", "delay_hours": 2, "order": 6}
    ]',
    50
),

-- LP Install Complete
(
    'LP Install Complete',
    'Triggered when installation is marked complete and partner goes active',
    'location_partner',
    'stage_change',
    '{"to_stage": "active"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "INSTALL_COMPLETE", "order": 1},
        {"type": "complete_task", "completion_trigger": "INSTALL_COMPLETE", "order": 2},
        {"type": "send_notification", "template_key": "WELCOME", "delay_hours": 24, "order": 3}
    ]',
    60
);

-- ============================================================
-- SEED DATA: Referral Partner Workflow
-- ============================================================

INSERT INTO automations (name, description, workflow, trigger_type, trigger_config, conditions, actions, sort_order) VALUES

-- RP Application Received
(
    'RP Application Received',
    'Triggered when a referral partner submits their application',
    'referral_partner',
    'form_submitted',
    '{"form_id": "rp_application"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "RP_APPLICATION_RECEIVED", "order": 1},
        {"type": "complete_task", "completion_trigger": "APPLICATION_RECEIVED", "order": 2},
        {"type": "create_task", "title": "Review referral application: {{contact_name}}", "assignee": "admin", "due_days": 2, "severity": "normal", "auto_complete_trigger": "STAGE_APPROVED", "order": 3},
        {"type": "advance_stage", "to_stage": "applied", "order": 4}
    ]',
    10
),

-- RP Application Approved
(
    'RP Application Approved',
    'Triggered when admin approves a referral partner application',
    'referral_partner',
    'stage_change',
    '{"to_stage": "approved"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "RP_APPLICATION_APPROVED", "order": 1},
        {"type": "complete_task", "completion_trigger": "STAGE_APPROVED", "order": 2},
        {"type": "create_task", "title": "Awaiting agreement signature: {{contact_name}}", "assignee": "partner", "due_days": 7, "severity": "normal", "auto_complete_trigger": "DOCUMENT_SIGNED", "order": 3},
        {"type": "send_notification", "template_key": "RP_AGREEMENT_SENT", "order": 4}
    ]',
    20
),

-- RP Agreement Signed
(
    'RP Agreement Signed',
    'Triggered when referral partner signs agreement via DocuSeal',
    'referral_partner',
    'webhook',
    '{"source": "docuseal", "event": "form.completed"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "RP_AGREEMENT_SIGNED", "order": 1},
        {"type": "complete_task", "completion_trigger": "DOCUMENT_SIGNED", "order": 2},
        {"type": "advance_stage", "to_stage": "agreement_signed", "order": 3},
        {"type": "send_notification", "template_key": "RP_PORTAL_INVITE", "delay_hours": 1, "order": 4},
        {"type": "send_notification", "template_key": "PAYMENT_SETUP_INVITE", "delay_hours": 2, "order": 5},
        {"type": "advance_stage", "to_stage": "active", "delay_hours": 4, "order": 6}
    ]',
    30
);

-- ============================================================
-- SEED DATA: System Workflow
-- ============================================================

INSERT INTO automations (name, description, workflow, trigger_type, trigger_config, conditions, actions, sort_order) VALUES

-- Payment Setup Complete
(
    'Payment Setup Complete',
    'Triggered when partner completes payment setup via Trolley',
    'system',
    'webhook',
    '{"source": "trolley", "event": "recipient.active"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "PAYMENT_SETUP_COMPLETE", "order": 1},
        {"type": "complete_task", "completion_trigger": "PAYMENT_SETUP_COMPLETE", "order": 2},
        {"type": "update_partner", "field": "payment_status", "value": "active", "order": 3}
    ]',
    10
),

-- Commission Calculated
(
    'Commission Calculated',
    'Triggered when commissions are calculated for a partner',
    'system',
    'webhook',
    '{"source": "internal", "event": "commission_calculated"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "COMMISSION_CALCULATED", "order": 1},
        {"type": "create_task", "title": "Review commission: {{partner_name}} - ${{amount}}", "assignee": "admin", "due_days": 1, "severity": "normal", "order": 2}
    ]',
    20
),

-- Payment Processed
(
    'Payment Processed',
    'Triggered when a payment is successfully processed via Trolley',
    'system',
    'webhook',
    '{"source": "trolley", "event": "payment.processed"}',
    '[]',
    '[
        {"type": "send_notification", "template_key": "PAYMENT_PROCESSED", "order": 1},
        {"type": "complete_task", "completion_trigger": "PAYMENT_PROCESSED", "order": 2}
    ]',
    30
);

-- ============================================================
-- SEED DATA: Scheduled Workflow
-- ============================================================

INSERT INTO automations (name, description, workflow, trigger_type, trigger_config, conditions, actions, sort_order) VALUES

-- Monthly Summary
(
    'Monthly Summary',
    'Send monthly summary email to all active partners',
    'scheduled',
    'schedule',
    '{"frequency": "monthly", "day_of_month": 1, "hour": 9, "timezone": "America/New_York"}',
    '[{"field": "status", "operator": "equals", "value": "active"}]',
    '[
        {"type": "send_notification", "template_key": "MONTHLY_SUMMARY", "order": 1}
    ]',
    10
),

-- 30 Day Inactivity Check
(
    '30 Day Inactivity Check',
    'Check for partners inactive for 30+ days and send re-engagement email',
    'scheduled',
    'schedule',
    '{"frequency": "daily", "hour": 10, "timezone": "America/New_York"}',
    '[{"field": "last_activity_at", "operator": "older_than_days", "value": 30}, {"field": "status", "operator": "equals", "value": "active"}]',
    '[
        {"type": "send_notification", "template_key": "INACTIVITY_WARNING", "order": 1},
        {"type": "create_task", "title": "Follow up inactive partner: {{partner_name}}", "assignee": "admin", "due_days": 3, "severity": "normal", "order": 2}
    ]',
    20
);

-- ============================================================
-- COMMENTS
-- ============================================================
COMMENT ON TABLE automations IS 'Workflow automation definitions with triggers, conditions, and actions';
COMMENT ON TABLE automation_log IS 'Execution history and audit trail for automation runs';
COMMENT ON TABLE automation_queue IS 'Queue for delayed/scheduled action execution';

COMMENT ON COLUMN automations.workflow IS 'The workflow this automation belongs to (partner type or system)';
COMMENT ON COLUMN automations.trigger_type IS 'What triggers this automation: manual, form_submitted, stage_change, webhook, schedule, task_completed';
COMMENT ON COLUMN automations.trigger_config IS 'Configuration specific to the trigger type (e.g., form_id, webhook source, schedule frequency)';
COMMENT ON COLUMN automations.conditions IS 'Array of conditions that must be met for automation to run';
COMMENT ON COLUMN automations.actions IS 'Array of actions to execute when automation is triggered';

COMMENT ON COLUMN automation_log.status IS 'Execution status: pending, running, success, partial (some actions failed), failed, skipped';
COMMENT ON COLUMN automation_log.duration_ms IS 'Total execution time in milliseconds';
COMMENT ON COLUMN automation_log.triggered_by IS 'Who/what triggered this run (user_id, webhook, cron, etc.)';

COMMENT ON COLUMN automation_queue.scheduled_for IS 'When this action should be executed (for delayed actions)';
COMMENT ON COLUMN automation_queue.attempts IS 'Number of execution attempts made';
COMMENT ON COLUMN automation_queue.max_attempts IS 'Maximum retry attempts before marking as failed';
