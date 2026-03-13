// =============================================================================
// app/api/admin/documents/route.ts
// Documents Library API - Admin sees ALL, Partners see only their documents
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Partner type to table name mapping
const PARTNER_TABLES: Record<string, string> = {
  location_partner: 'location_partners',
  referral_partner: 'referral_partners',
  channel_partner: 'channel_partners',
  relationship_partner: 'relationship_partners',
  contractor: 'contractors',
  employee: 'employees',
}

// Document type labels
const DOCUMENT_LABELS: Record<string, string> = {
  loi: 'Letter of Intent',
  contract: 'Location Contract',
  agreement: 'Partner Agreement',
  partner_agreement: 'Partner Agreement',
  contractor_agreement: 'Contractor Agreement',
  offer_letter: 'Offer Letter',
  noncompete: 'Non-Compete Agreement',
  nda: 'Non-Disclosure Agreement',
  writeup: 'Employee Write-Up',
  termination: 'Termination Letter',
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    // Filter parameters
    const partnerId = searchParams.get('partnerId')
    const partnerType = searchParams.get('partnerType')
    const isAdmin = searchParams.get('isAdmin') === 'true'
    const documentType = searchParams.get('documentType')
    const status = searchParams.get('status')
    const dateFrom = searchParams.get('dateFrom')
    const dateTo = searchParams.get('dateTo')
    const search = searchParams.get('search')

    // Build query
    let query = supabase
      .from('signed_documents')
      .select('*')
      .order('signed_at', { ascending: false })

    // Partner filter - for partner view, only show their documents
    if (!isAdmin && partnerId) {
      query = query.eq('partner_id', partnerId)
    }

    // Additional filters
    if (partnerType) {
      query = query.eq('partner_type', partnerType)
    }
    if (documentType) {
      query = query.eq('document_type', documentType)
    }
    if (status) {
      query = query.eq('status', status)
    }
    if (dateFrom) {
      query = query.gte('signed_at', dateFrom)
    }
    if (dateTo) {
      query = query.lte('signed_at', dateTo)
    }

    const { data: documents, error } = await query.limit(500)

    if (error) {
      console.error('Documents fetch error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // For admin view, enrich with partner names
    let enrichedDocuments = documents || []

    if (isAdmin && documents && documents.length > 0) {
      // Group documents by partner type for batch queries
      const partnerGroups = new Map<string, Set<string>>()
      documents.forEach(doc => {
        const existing = partnerGroups.get(doc.partner_type) || new Set()
        existing.add(doc.partner_id)
        partnerGroups.set(doc.partner_type, existing)
      })

      // Fetch partner names
      const partnerNames = new Map<string, string>()

      for (const [pType, partnerIds] of partnerGroups.entries()) {
        const tableName = PARTNER_TABLES[pType]
        if (!tableName) continue

        const { data: partners } = await supabase
          .from(tableName)
          .select('id, company_legal_name, company_name, dba_name, legal_name, contact_full_name, full_name, contact_name')
          .in('id', Array.from(partnerIds))

        partners?.forEach(p => {
          const name = p.company_legal_name || p.company_name || p.dba_name ||
            p.legal_name || p.contact_full_name || p.full_name || p.contact_name || 'Unknown'
          partnerNames.set(p.id, name)
        })
      }

      // Enrich documents with partner names
      enrichedDocuments = documents.map(doc => ({
        ...doc,
        partner_name: partnerNames.get(doc.partner_id) || 'Unknown',
        document_label: DOCUMENT_LABELS[doc.document_type] || doc.document_type,
        partner_type_label: doc.partner_type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())
      }))
    } else {
      // Partner view - just add labels
      enrichedDocuments = (documents || []).map(doc => ({
        ...doc,
        document_label: DOCUMENT_LABELS[doc.document_type] || doc.document_type,
        partner_type_label: doc.partner_type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())
      }))
    }

    // Apply search filter (client-side for now)
    if (search) {
      const term = search.toLowerCase()
      enrichedDocuments = enrichedDocuments.filter(doc =>
        doc.document_name?.toLowerCase().includes(term) ||
        doc.partner_name?.toLowerCase().includes(term) ||
        doc.signer_email?.toLowerCase().includes(term)
      )
    }

    // Calculate stats
    const stats = {
      total: enrichedDocuments.length,
      byType: {} as Record<string, number>,
      byPartnerType: {} as Record<string, number>,
      byStatus: {} as Record<string, number>,
    }

    enrichedDocuments.forEach(doc => {
      stats.byType[doc.document_type] = (stats.byType[doc.document_type] || 0) + 1
      stats.byPartnerType[doc.partner_type] = (stats.byPartnerType[doc.partner_type] || 0) + 1
      stats.byStatus[doc.status] = (stats.byStatus[doc.status] || 0) + 1
    })

    return NextResponse.json({
      success: true,
      documents: enrichedDocuments,
      stats,
      labels: DOCUMENT_LABELS
    })

  } catch (error) {
    console.error('GET /api/admin/documents error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create a signed document record (called from webhook or admin)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const documentData = {
      partner_id: body.partner_id,
      partner_type: body.partner_type,
      document_type: body.document_type,
      document_name: body.document_name || DOCUMENT_LABELS[body.document_type] || body.document_type,
      docuseal_submission_id: body.docuseal_submission_id,
      docuseal_slug: body.docuseal_slug,
      status: body.status || 'completed',
      sent_at: body.sent_at,
      viewed_at: body.viewed_at,
      signed_at: body.signed_at || new Date().toISOString(),
      download_url: body.download_url,
      view_url: body.view_url,
      signer_email: body.signer_email,
      signer_name: body.signer_name,
      signer_ip: body.signer_ip,
      metadata: body.metadata || {},
    }

    const { data: document, error } = await supabase
      .from('signed_documents')
      .insert(documentData)
      .select()
      .single()

    if (error) {
      console.error('Document create error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, document })

  } catch (error) {
    console.error('POST /api/admin/documents error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
