-- ============================================================
-- SkyYield Automation Versioning Migration
-- Created: 2026-02-18
-- ============================================================

-- Versions table to store historical snapshots
CREATE TABLE IF NOT EXISTS automation_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    automation_id UUID NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    -- Snapshot of automation config at this version
    name TEXT NOT NULL,
    description TEXT,
    workflow TEXT NOT NULL,
    trigger_type TEXT NOT NULL,
    trigger_config JSONB DEFAULT '{}',
    conditions JSONB DEFAULT '[]',
    actions JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT true,
    -- Change tracking
    change_summary TEXT, -- Human-readable summary: "Updated actions, changed trigger"
    changes JSONB DEFAULT '{}', -- Detailed diff: { field: { old: ..., new: ... } }
    changed_by UUID,
    changed_by_name TEXT,
    changed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    -- Unique constraint: one version number per automation
    UNIQUE (automation_id, version_number)
);

-- Add version tracking to automations table
ALTER TABLE automations ADD COLUMN IF NOT EXISTS current_version INTEGER DEFAULT 1;

-- Add version to automation_log for debugging
ALTER TABLE automation_log ADD COLUMN IF NOT EXISTS automation_version INTEGER;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_automation_versions_automation_id ON automation_versions(automation_id);
CREATE INDEX IF NOT EXISTS idx_automation_versions_version_number ON automation_versions(automation_id, version_number DESC);

-- RLS
ALTER TABLE automation_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role has full access to automation_versions"
    ON automation_versions FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Authenticated users can read automation_versions"
    ON automation_versions FOR SELECT
    USING (auth.role() = 'authenticated');

GRANT ALL ON automation_versions TO authenticated;
GRANT ALL ON automation_versions TO service_role;

-- Create trigger function that auto-creates versions on update
CREATE OR REPLACE FUNCTION create_automation_version()
RETURNS TRIGGER AS $$
DECLARE
    new_version INTEGER;
    diff JSONB := '{}';
    summary_parts TEXT[] := ARRAY[]::TEXT[];
BEGIN
    -- Only create version if meaningful fields changed
    IF OLD.name IS DISTINCT FROM NEW.name
       OR OLD.description IS DISTINCT FROM NEW.description
       OR OLD.trigger_type IS DISTINCT FROM NEW.trigger_type
       OR OLD.trigger_config IS DISTINCT FROM NEW.trigger_config
       OR OLD.conditions IS DISTINCT FROM NEW.conditions
       OR OLD.actions IS DISTINCT FROM NEW.actions
       OR OLD.is_active IS DISTINCT FROM NEW.is_active
       OR OLD.workflow IS DISTINCT FROM NEW.workflow
    THEN
        -- Calculate next version number
        SELECT COALESCE(MAX(version_number), 0) + 1 INTO new_version
        FROM automation_versions WHERE automation_id = NEW.id;

        -- Build diff
        IF OLD.name IS DISTINCT FROM NEW.name THEN
            diff := diff || jsonb_build_object('name', jsonb_build_object('old', OLD.name, 'new', NEW.name));
            summary_parts := array_append(summary_parts, 'name');
        END IF;
        IF OLD.trigger_type IS DISTINCT FROM NEW.trigger_type THEN
            diff := diff || jsonb_build_object('trigger_type', jsonb_build_object('old', OLD.trigger_type, 'new', NEW.trigger_type));
            summary_parts := array_append(summary_parts, 'trigger');
        END IF;
        IF OLD.trigger_config IS DISTINCT FROM NEW.trigger_config THEN
            diff := diff || jsonb_build_object('trigger_config', jsonb_build_object('old', OLD.trigger_config, 'new', NEW.trigger_config));
            summary_parts := array_append(summary_parts, 'trigger config');
        END IF;
        IF OLD.conditions IS DISTINCT FROM NEW.conditions THEN
            diff := diff || jsonb_build_object('conditions', jsonb_build_object('old', OLD.conditions, 'new', NEW.conditions));
            summary_parts := array_append(summary_parts, 'conditions');
        END IF;
        IF OLD.actions IS DISTINCT FROM NEW.actions THEN
            diff := diff || jsonb_build_object('actions', jsonb_build_object('old', OLD.actions, 'new', NEW.actions));
            summary_parts := array_append(summary_parts, 'actions');
        END IF;
        IF OLD.is_active IS DISTINCT FROM NEW.is_active THEN
            diff := diff || jsonb_build_object('is_active', jsonb_build_object('old', OLD.is_active, 'new', NEW.is_active));
            summary_parts := array_append(summary_parts, CASE WHEN NEW.is_active THEN 'enabled' ELSE 'disabled' END);
        END IF;
        IF OLD.workflow IS DISTINCT FROM NEW.workflow THEN
            diff := diff || jsonb_build_object('workflow', jsonb_build_object('old', OLD.workflow, 'new', NEW.workflow));
            summary_parts := array_append(summary_parts, 'workflow');
        END IF;

        -- Insert version (snapshot of OLD state before change)
        INSERT INTO automation_versions (
            automation_id, version_number,
            name, description, workflow, trigger_type, trigger_config, conditions, actions, is_active,
            change_summary, changes, changed_at
        ) VALUES (
            NEW.id, new_version,
            OLD.name, OLD.description, OLD.workflow, OLD.trigger_type, OLD.trigger_config, OLD.conditions, OLD.actions, OLD.is_active,
            'Updated ' || array_to_string(summary_parts, ', '),
            diff,
            NOW()
        );

        -- Update current_version on the automation
        NEW.current_version := new_version;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger
DROP TRIGGER IF EXISTS trigger_create_automation_version ON automations;
CREATE TRIGGER trigger_create_automation_version
    BEFORE UPDATE ON automations
    FOR EACH ROW
    EXECUTE FUNCTION create_automation_version();

-- Create initial v1 for all existing automations
INSERT INTO automation_versions (
    automation_id, version_number,
    name, description, workflow, trigger_type, trigger_config, conditions, actions, is_active,
    change_summary, changes, changed_at
)
SELECT
    id, 1,
    name, description, workflow, trigger_type, trigger_config, conditions, actions, is_active,
    'Initial version',
    '{}',
    created_at
FROM automations
ON CONFLICT (automation_id, version_number) DO NOTHING;

-- Set current_version to 1 for existing automations
UPDATE automations SET current_version = 1 WHERE current_version IS NULL;
