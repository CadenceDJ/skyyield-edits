-- Add admin_recipients column to notification_templates
ALTER TABLE notification_templates
ADD COLUMN IF NOT EXISTS admin_recipients JSONB DEFAULT '["all"]'::jsonb;

-- Options for admin_recipients:
-- ["all"] - Send to all admins
-- ["ops_team"] - Send to ops team
-- ["sales_team"] - Send to sales team
-- ["assigned"] - Send to assigned admin only
-- ["user_id_1", "user_id_2"] - Specific admin user IDs

-- Add comment for documentation
COMMENT ON COLUMN notification_templates.admin_recipients IS
'JSON array specifying which admins receive this notification. Options: ["all"], ["ops_team"], ["sales_team"], ["assigned"], or specific user IDs';

-- Create admin_teams table for team-based routing
CREATE TABLE IF NOT EXISTS admin_teams (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  team_code TEXT UNIQUE NOT NULL, -- 'ops', 'sales', 'support', 'leadership'
  team_name TEXT NOT NULL,
  description TEXT,
  member_user_ids TEXT[] DEFAULT '{}', -- Array of user IDs
  team_email TEXT, -- Optional team email alias
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default teams
INSERT INTO admin_teams (team_code, team_name, description) VALUES
  ('ops', 'Operations', 'Device installations, support, maintenance'),
  ('sales', 'Sales', 'Partner acquisition, pipeline management'),
  ('support', 'Support', 'Customer and partner support'),
  ('leadership', 'Leadership', 'Executive notifications')
ON CONFLICT (team_code) DO NOTHING;

-- Add index for JSONB queries
CREATE INDEX IF NOT EXISTS idx_notification_templates_admin_recipients
ON notification_templates USING GIN (admin_recipients);

-- Add index for team lookups
CREATE INDEX IF NOT EXISTS idx_admin_teams_team_code ON admin_teams(team_code);
CREATE INDEX IF NOT EXISTS idx_admin_teams_is_active ON admin_teams(is_active);
