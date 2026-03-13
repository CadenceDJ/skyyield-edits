// app/api/admin/commissions/partners/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const partners: any[] = []

    // Location Partners - uses contact_first_name, contact_last_name, company_legal_name
    const { data: locationPartners } = await supabase
      .from('location_partners')
      .select('*')
      .order('contact_first_name')

    locationPartners?.forEach(p => {
      const contactName = [p.contact_first_name, p.contact_last_name].filter(Boolean).join(' ') || 'Unknown'
      partners.push({
        id: p.id,
        partner_id: p.partner_id,
        contact_name: contactName,
        email: p.contact_email,
        company_name: p.dba_name || p.company_legal_name || '',
        partner_type: 'location_partner',
        trolley_recipient_id: p.trolley_recipient_id,
        trolley_status: p.trolley_status,
        payment_setup_complete: p.payment_setup_complete || false,
        commission_type: p.commission_type || 'percentage',
        commission_rate: p.commission_rate || p.commission_percentage || 50,
        commission_percentage: p.commission_percentage || p.commission_rate || 50,
        minimum_payout: p.minimum_payout || 0,
        minimum_payout_enabled: p.minimum_payout_enabled || false,
        commission_notes: p.commission_notes,
        status: p.pipeline_stage || p.stage || 'unknown'
      })
    })

    // Referral Partners - uses contact_name
    const { data: referralPartners } = await supabase
      .from('referral_partners')
      .select('*')
      .order('contact_name')

    referralPartners?.forEach(p => {
      partners.push({
        id: p.id,
        partner_id: p.partner_id,
        contact_name: p.contact_name || 'Unknown',
        email: p.contact_email,
        company_name: p.company_name || '',
        partner_type: 'referral_partner',
        trolley_recipient_id: p.trolley_recipient_id,
        trolley_status: p.trolley_status,
        payment_setup_complete: p.payment_setup_complete || false,
        commission_type: p.commission_type || 'percentage',
        commission_rate: p.commission_rate || p.commission_percentage || 10,
        commission_percentage: p.commission_percentage || p.commission_rate || 10,
        minimum_payout: p.minimum_payout || 0,
        minimum_payout_enabled: p.minimum_payout_enabled || false,
        commission_notes: p.commission_notes,
        status: p.pipeline_stage || 'unknown'
      })
    })

    // Channel Partners
    const { data: channelPartners } = await supabase
      .from('channel_partners')
      .select('*')
      .order('contact_name')

    channelPartners?.forEach(p => {
      partners.push({
        id: p.id,
        partner_id: p.partner_id,
        contact_name: p.contact_name || 'Unknown',
        email: p.contact_email,
        company_name: p.company_name || '',
        partner_type: 'channel_partner',
        trolley_recipient_id: p.trolley_recipient_id,
        trolley_status: p.trolley_status,
        payment_setup_complete: p.payment_setup_complete || false,
        commission_type: p.commission_type || 'percentage',
        commission_rate: p.commission_rate || p.commission_percentage || 15,
        commission_percentage: p.commission_percentage || p.commission_rate || 15,
        minimum_payout: p.minimum_payout || 0,
        minimum_payout_enabled: p.minimum_payout_enabled || false,
        commission_notes: p.commission_notes,
        status: p.pipeline_stage || 'unknown'
      })
    })

    // Relationship Partners
    const { data: relationshipPartners } = await supabase
      .from('relationship_partners')
      .select('*')
      .order('contact_name')

    relationshipPartners?.forEach(p => {
      partners.push({
        id: p.id,
        partner_id: p.partner_id,
        contact_name: p.contact_name || 'Unknown',
        email: p.contact_email,
        company_name: p.company_name || '',
        partner_type: 'relationship_partner',
        trolley_recipient_id: p.trolley_recipient_id,
        trolley_status: p.trolley_status,
        payment_setup_complete: p.payment_setup_complete || false,
        commission_type: p.commission_type || 'percentage',
        commission_rate: p.commission_rate || p.commission_percentage || 12,
        commission_percentage: p.commission_percentage || p.commission_rate || 12,
        minimum_payout: p.minimum_payout || 0,
        minimum_payout_enabled: p.minimum_payout_enabled || false,
        commission_notes: p.commission_notes,
        status: p.pipeline_stage || 'unknown'
      })
    })

    // Contractors
    const { data: contractors } = await supabase
      .from('contractors')
      .select('*')
      .order('full_name')

    contractors?.forEach(p => {
      partners.push({
        id: p.id,
        partner_id: p.id,
        contact_name: p.full_name || 'Unknown',
        email: p.email,
        company_name: p.company_name || '',
        partner_type: 'contractor',
        trolley_recipient_id: p.trolley_recipient_id,
        trolley_status: p.trolley_status,
        payment_setup_complete: p.payment_setup_complete || false,
        commission_type: p.commission_type || 'flat',
        commission_rate: p.commission_rate || 50,
        commission_percentage: 0,
        minimum_payout: p.minimum_payout || 0,
        minimum_payout_enabled: p.minimum_payout_enabled || false,
        commission_notes: p.commission_notes,
        status: p.pipeline_stage || 'unknown'
      })
    })

    return NextResponse.json({
      success: true,
      partners,
      count: partners.length
    })

  } catch (error: any) {
    console.error('Error fetching partners:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, partner_type } = body

    if (!id || !partner_type) {
      return NextResponse.json({ success: false, error: 'Partner ID and type required' }, { status: 400 })
    }

    const tableMap: Record<string, string> = {
      location_partner: 'location_partners',
      referral_partner: 'referral_partners',
      channel_partner: 'channel_partners',
      relationship_partner: 'relationship_partners',
      contractor: 'contractors'
    }

    const tableName = tableMap[partner_type]
    if (!tableName) {
      return NextResponse.json({ success: false, error: 'Invalid partner type' }, { status: 400 })
    }

    const updateData: any = {
      commission_type: body.commission_type || 'percentage',
      commission_rate: body.commission_rate || 0,
      commission_percentage: body.commission_percentage || body.commission_rate || 0,
      minimum_payout: body.minimum_payout || 0,
      minimum_payout_enabled: body.minimum_payout_enabled || false,
      commission_notes: body.commission_notes || null,
      updated_at: new Date().toISOString()
    }

    const { data, error } = await supabase
      .from(tableName)
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, partner: data })

  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
