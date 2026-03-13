-- =============================================================================
-- User Preferences Table Migration
-- Stores user-specific settings like tab order, UI preferences, etc.
-- =============================================================================

-- Create the user_preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- User reference (Clerk user ID)
  user_id TEXT NOT NULL,

  -- Key-value storage
  preference_key TEXT NOT NULL,
  preference_value TEXT,              -- JSON stringified value

  -- Audit
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Unique constraint on user_id + key
  UNIQUE(user_id, preference_key)
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_key ON user_preferences(preference_key);

-- Update trigger
CREATE OR REPLACE FUNCTION update_user_preferences_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_user_preferences_updated_at ON user_preferences;
CREATE TRIGGER trigger_user_preferences_updated_at
  BEFORE UPDATE ON user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_user_preferences_updated_at();

-- =============================================================================
-- COMMENTS
-- =============================================================================
COMMENT ON TABLE user_preferences IS 'Stores user-specific preferences and settings';
COMMENT ON COLUMN user_preferences.user_id IS 'Clerk user ID';
COMMENT ON COLUMN user_preferences.preference_key IS 'Key for the preference (e.g., tabOrder_location)';
COMMENT ON COLUMN user_preferences.preference_value IS 'JSON stringified value';

-- =============================================================================
-- VERIFICATION
-- =============================================================================
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'user_preferences'
ORDER BY ordinal_position;
