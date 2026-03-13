import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json().catch(() => ({}))
    const forceCreate = body.forceCreate === true

    // Get prospect
    const { data: prospect, error: fetchError } = await supabase
      .from('prospects')
      .select('*')
      .eq('id', id)
      .single()

    if (fetchError || !prospect) {
      return NextResponse.json({ error: 'Prospect not found' }, { status: 404 })
    }

    // Check if already converted (prospect is archived)
    if (prospect.status === 'archived' && !forceCreate) {
      return NextResponse.json({
        error: 'Prospect already converted',
        alreadyConverted: true
      }, { status: 400 })
    }

    // Check if partner already exists with this email
    const { data: existingPartners } = await supabase
      .from('location_partners')
      .select('id, partner_id, contact_first_name, contact_last_name, contact_email, pipeline_stage, created_at')
      .eq('contact_email', prospect.email)

    if (existingPartners && existingPartners.length > 0 && !forceCreate) {
      // Return duplicate info for user to decide
      return NextResponse.json({
        success: false,
        duplicateFound: true,
        existingPartners: existingPartners.map(p => ({
          id: p.id,
          partnerId: p.partner_id,
          name: `${p.contact_first_name} ${p.contact_last_name}`,
          email: p.contact_email,
          stage: p.pipeline_stage,
          createdAt: p.created_at
        })),
        prospect: {
          id: prospect.id,
          name: `${prospect.first_name} ${prospect.last_name}`,
          email: prospect.email
        }
      })
    }

    // Generate partner_id
    const randomId = Math.random().toString(36).substring(2, 10).toUpperCase()
    const partnerId = `LP-${randomId}`

    // Create new location partner
    const { data: partner, error } = await supabase
      .from('location_partners')
      .insert({
        partner_id: partnerId,
        contact_first_name: prospect.first_name,
        contact_last_name: prospect.last_name,
        contact_email: prospect.email,
        contact_phone: prospect.phone || null,
        company_legal_name: prospect.company_name || `${prospect.first_name} ${prospect.last_name}`,
        dba_name: prospect.company_name || null,
        city: prospect.city || null,
        state: prospect.state || null,
        pipeline_stage: 'application',
        referral_source: prospect.source || 'CRM',
        lead_source: prospect.source || 'CRM',
        notes: prospect.notes || null,
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating location partner:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Archive the prospect
    await supabase
      .from('prospects')
      .update({ status: 'archived', updated_at: new Date().toISOString() })
      .eq('id', id)

    // Log activity
    await supabase.from('prospect_activities').insert({
      prospect_id: id,
      type: 'status_change',
      description: `Converted to Location Partner (${partnerId})`,
      created_by: 'Admin',
    })

    return NextResponse.json({
      success: true,
      partnerId: partner.id,
      partnerIdCode: partnerId
    })
  } catch (error: any) {
    console.error('Convert error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
