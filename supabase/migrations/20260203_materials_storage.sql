-- Migration: Add storage fields to materials table
-- Date: 2026-02-03
-- Description: Adds file_path, file_type, file_size, and thumbnail_url columns
--              for Supabase Storage integration

-- Add storage-related columns to materials table
ALTER TABLE materials ADD COLUMN IF NOT EXISTS file_path TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS file_type TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS file_size BIGINT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;

-- Create index for file_path lookups
CREATE INDEX IF NOT EXISTS idx_materials_file_path ON materials(file_path);

-- Add comments for documentation
COMMENT ON COLUMN materials.file_path IS 'Path to file in Supabase Storage (partner-materials bucket)';
COMMENT ON COLUMN materials.file_type IS 'MIME type of the uploaded file';
COMMENT ON COLUMN materials.file_size IS 'File size in bytes';
COMMENT ON COLUMN materials.thumbnail_url IS 'URL to thumbnail image for previews';
