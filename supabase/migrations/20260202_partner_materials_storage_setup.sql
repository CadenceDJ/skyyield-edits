-- Migration: Partner Materials Storage Setup
-- Date: 2026-02-02
-- Description: Complete setup for materials table with Supabase Storage integration
--              Includes columns, indexes, RLS policies for materials and storage

-- ============================================================================
-- PART 1: Materials Table Schema Updates
-- ============================================================================

-- Add storage-related columns to materials table
ALTER TABLE materials ADD COLUMN IF NOT EXISTS file_path TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS file_type TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS file_size BIGINT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS is_required BOOLEAN DEFAULT false;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Update partner_types to be an array if it's not already
-- (This handles the case where it might be a single value or not exist)
DO $$
BEGIN
    -- Check if partner_types column exists and is not already an array type
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'materials' AND column_name = 'partner_types'
    ) THEN
        -- Column exists, ensure it can handle arrays
        NULL; -- Already exists, no action needed
    ELSE
        -- Add partner_types as text array
        ALTER TABLE materials ADD COLUMN partner_types TEXT[] DEFAULT '{}';
    END IF;
END $$;

-- Create indexes for common lookups
CREATE INDEX IF NOT EXISTS idx_materials_file_path ON materials(file_path);
CREATE INDEX IF NOT EXISTS idx_materials_is_active ON materials(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_materials_is_required ON materials(is_required) WHERE is_required = true;
CREATE INDEX IF NOT EXISTS idx_materials_type ON materials(type);
CREATE INDEX IF NOT EXISTS idx_materials_category ON materials(category);

-- Add comments for documentation
COMMENT ON COLUMN materials.file_path IS 'Path to file in Supabase Storage (partner-materials bucket)';
COMMENT ON COLUMN materials.file_type IS 'MIME type of the uploaded file';
COMMENT ON COLUMN materials.file_size IS 'File size in bytes';
COMMENT ON COLUMN materials.thumbnail_url IS 'URL to thumbnail image for previews';
COMMENT ON COLUMN materials.is_required IS 'Whether this material is required for partner onboarding';
COMMENT ON COLUMN materials.is_active IS 'Whether this material is visible to partners';
COMMENT ON COLUMN materials.partner_types IS 'Array of partner types that can access this material (empty = all)';

-- ============================================================================
-- PART 2: Materials Table RLS Policies
-- ============================================================================

-- Enable RLS on materials table if not already enabled
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Anyone can view active materials" ON materials;
DROP POLICY IF EXISTS "Admins can manage all materials" ON materials;
DROP POLICY IF EXISTS "Service role has full access to materials" ON materials;

-- Policy: Anyone authenticated can view active materials
CREATE POLICY "Anyone can view active materials" ON materials
    FOR SELECT
    USING (
        is_active = true
        OR EXISTS (
            SELECT 1 FROM users
            WHERE users.clerk_id = auth.uid()::text
            AND (users.is_admin = true OR 'admin' = ANY(users.user_roles))
        )
    );

-- Policy: Admins can insert, update, delete materials
CREATE POLICY "Admins can manage all materials" ON materials
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM users
            WHERE users.clerk_id = auth.uid()::text
            AND (users.is_admin = true OR 'admin' = ANY(users.user_roles))
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM users
            WHERE users.clerk_id = auth.uid()::text
            AND (users.is_admin = true OR 'admin' = ANY(users.user_roles))
        )
    );

-- Policy: Service role bypasses RLS (for API routes)
CREATE POLICY "Service role has full access to materials" ON materials
    FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

-- ============================================================================
-- PART 3: Storage Bucket Policies (Run after creating bucket via API/Dashboard)
-- ============================================================================
-- NOTE: The storage bucket 'partner-materials' must be created via:
--       1. Supabase Dashboard > Storage > New Bucket
--       2. Or via the admin API route: POST /api/admin/storage/setup
--
-- Once the bucket exists, run these policies:

-- Drop existing storage policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view materials" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload materials" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update materials" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete materials" ON storage.objects;
DROP POLICY IF EXISTS "Service role full access to materials storage" ON storage.objects;

-- Policy: Authenticated users can view/download files from partner-materials bucket
CREATE POLICY "Authenticated users can view materials" ON storage.objects
    FOR SELECT
    USING (
        bucket_id = 'partner-materials'
        AND auth.role() = 'authenticated'
    );

-- Policy: Admins can upload files to partner-materials bucket
CREATE POLICY "Admins can upload materials" ON storage.objects
    FOR INSERT
    WITH CHECK (
        bucket_id = 'partner-materials'
        AND (
            auth.role() = 'service_role'
            OR EXISTS (
                SELECT 1 FROM users
                WHERE users.clerk_id = auth.uid()::text
                AND (users.is_admin = true OR 'admin' = ANY(users.user_roles))
            )
        )
    );

-- Policy: Admins can update files in partner-materials bucket
CREATE POLICY "Admins can update materials" ON storage.objects
    FOR UPDATE
    USING (
        bucket_id = 'partner-materials'
        AND (
            auth.role() = 'service_role'
            OR EXISTS (
                SELECT 1 FROM users
                WHERE users.clerk_id = auth.uid()::text
                AND (users.is_admin = true OR 'admin' = ANY(users.user_roles))
            )
        )
    );

-- Policy: Admins can delete files from partner-materials bucket
CREATE POLICY "Admins can delete materials" ON storage.objects
    FOR DELETE
    USING (
        bucket_id = 'partner-materials'
        AND (
            auth.role() = 'service_role'
            OR EXISTS (
                SELECT 1 FROM users
                WHERE users.clerk_id = auth.uid()::text
                AND (users.is_admin = true OR 'admin' = ANY(users.user_roles))
            )
        )
    );

-- Policy: Service role has full access (for API routes using service key)
CREATE POLICY "Service role full access to materials storage" ON storage.objects
    FOR ALL
    USING (
        bucket_id = 'partner-materials'
        AND auth.role() = 'service_role'
    )
    WITH CHECK (
        bucket_id = 'partner-materials'
        AND auth.role() = 'service_role'
    );

-- ============================================================================
-- VERIFICATION QUERIES (Run these to verify setup)
-- ============================================================================
-- Check materials table columns:
-- SELECT column_name, data_type, is_nullable
-- FROM information_schema.columns
-- WHERE table_name = 'materials';

-- Check RLS policies on materials:
-- SELECT policyname, cmd, qual FROM pg_policies WHERE tablename = 'materials';

-- Check storage policies:
-- SELECT policyname, cmd, qual FROM pg_policies WHERE tablename = 'objects';

-- Check if bucket exists (run in Supabase Dashboard SQL Editor):
-- SELECT * FROM storage.buckets WHERE id = 'partner-materials';
