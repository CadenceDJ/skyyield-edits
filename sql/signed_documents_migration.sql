-- =============================================================================
-- Signed Documents Table Migration
-- For Documents Library Tab - tracks all signed DocuSeal documents
-- =============================================================================

-- Create the signed_documents table
CREATE TABLE IF NOT EXISTS signed_documents (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- Partner reference
  partner_id UUID NOT NULL,
  partner_type TEXT NOT NULL CHECK (partner_type IN (
    'location_partner', 'referral_partner', 'channel_partner',
    'relationship_partner', 'contractor', 'employee'
  )),

  -- Document details
  document_type TEXT NOT NULL, -- loi, contract, agreement, partner_agreement, contractor_agreement, offer_letter, noncompete, etc.
  document_name TEXT NOT NULL, -- Human-readable name

  -- DocuSeal reference
  docuseal_submission_id INTEGER,
  docuseal_slug TEXT,

  -- Status tracking
  status TEXT DEFAULT 'completed' CHECK (status IN ('sent', 'viewed', 'completed', 'voided')),

  -- Timestamps
  sent_at TIMESTAMPTZ,
  viewed_at TIMESTAMPTZ,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- URLs for viewing/downloading
  download_url TEXT,
  view_url TEXT,

  -- Signer info (from DocuSeal)
  signer_email TEXT,
  signer_name TEXT,
  signer_ip TEXT,

  -- Metadata
  metadata JSONB DEFAULT '{}',

  -- Audit
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_signed_documents_partner_id ON signed_documents(partner_id);
CREATE INDEX IF NOT EXISTS idx_signed_documents_partner_type ON signed_documents(partner_type);
CREATE INDEX IF NOT EXISTS idx_signed_documents_document_type ON signed_documents(document_type);
CREATE INDEX IF NOT EXISTS idx_signed_documents_signed_at ON signed_documents(signed_at);
CREATE INDEX IF NOT EXISTS idx_signed_documents_status ON signed_documents(status);
CREATE INDEX IF NOT EXISTS idx_signed_documents_docuseal_id ON signed_documents(docuseal_submission_id);

-- Composite index for common query patterns
CREATE INDEX IF NOT EXISTS idx_signed_documents_partner_lookup
  ON signed_documents(partner_id, partner_type, signed_at DESC);

-- Update trigger
CREATE OR REPLACE FUNCTION update_signed_documents_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_signed_documents_updated_at ON signed_documents;
CREATE TRIGGER trigger_signed_documents_updated_at
  BEFORE UPDATE ON signed_documents
  FOR EACH ROW
  EXECUTE FUNCTION update_signed_documents_updated_at();

-- Comments
COMMENT ON TABLE signed_documents IS 'Stores all signed documents from DocuSeal for the Documents Library';
COMMENT ON COLUMN signed_documents.partner_id IS 'UUID of the partner who signed (from respective partner table)';
COMMENT ON COLUMN signed_documents.partner_type IS 'Type of partner: location_partner, referral_partner, etc.';
COMMENT ON COLUMN signed_documents.document_type IS 'Document type code: loi, contract, agreement, etc.';
COMMENT ON COLUMN signed_documents.document_name IS 'Human-readable document name shown in UI';
COMMENT ON COLUMN signed_documents.docuseal_submission_id IS 'DocuSeal submission ID for API reference';

-- =============================================================================
-- VERIFICATION
-- =============================================================================
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'signed_documents'
ORDER BY ordinal_position;
