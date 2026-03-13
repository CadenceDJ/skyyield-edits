-- Migration: Add pipeline_stage column to forms table
-- This allows forms to be linked to specific pipeline stages for stage-specific data collection

-- Add pipeline_stage column to forms table
-- NULL means it's the main application form, otherwise it's stage-specific
ALTER TABLE forms ADD COLUMN IF NOT EXISTS pipeline_stage TEXT;

-- Add comment explaining the column
COMMENT ON COLUMN forms.pipeline_stage IS 'Pipeline stage this form is associated with. NULL = main application form, otherwise stage-specific (e.g., venues_setup, loi_sent)';

-- Add index for faster lookups when querying forms by type and stage
CREATE INDEX IF NOT EXISTS idx_forms_pipeline_stage ON forms(pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_forms_type_stage ON forms(form_type, pipeline_stage);

-- Update existing forms with their stages based on naming conventions
-- Location Partner forms
UPDATE forms SET pipeline_stage = NULL
WHERE form_type = 'location_partner'
  AND pipeline_stage IS NULL
  AND (slug ILIKE '%application%' OR slug ILIKE '%sign-up%' OR slug ILIKE '%signup%' OR name ILIKE '%application%');

UPDATE forms SET pipeline_stage = 'venues_setup'
WHERE form_type = 'location_partner'
  AND pipeline_stage IS NULL
  AND (slug ILIKE '%venue%' OR name ILIKE '%venue%');

-- Referral Partner forms
UPDATE forms SET pipeline_stage = NULL
WHERE form_type = 'referral_partner'
  AND pipeline_stage IS NULL
  AND (slug ILIKE '%application%' OR slug ILIKE '%sign-up%' OR name ILIKE '%application%');

-- Contractor forms
UPDATE forms SET pipeline_stage = NULL
WHERE form_type = 'contractor'
  AND pipeline_stage IS NULL
  AND (slug ILIKE '%application%' OR name ILIKE '%application%');

-- Employee forms
UPDATE forms SET pipeline_stage = NULL
WHERE form_type = 'employee'
  AND pipeline_stage IS NULL
  AND (slug ILIKE '%application%' OR name ILIKE '%application%');
