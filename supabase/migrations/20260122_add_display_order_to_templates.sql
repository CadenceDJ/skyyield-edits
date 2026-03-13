-- Add display_order column to notification_templates for drag-and-drop reordering
-- Run this migration to enable template ordering in the admin UI

-- Add display_order column if it doesn't exist
ALTER TABLE notification_templates
ADD COLUMN IF NOT EXISTS display_order INTEGER;

-- Add comment
COMMENT ON COLUMN notification_templates.display_order IS 'Display order for templates within their category (lower numbers appear first)';
