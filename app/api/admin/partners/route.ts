import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')

    if (!type) {
      return NextResponse.json({ success: false, error: 'Type required' }, { status: 400 })
    }

    let partners: any[] = []

    switch (type) {
      case 'location':
        const { data: lps } = await supabase
          .from('location_partners')
          .select('id, partner_id, company_legal_name, dba_name, contact_email, pipeline_stage')
          .order('company_legal_name')
        partners = (lps || []).map(p => ({
          id: p.id,
          partner_id: p.partner_id,
          name: p.company_legal_name || p.dba_name || 'Unknown',
          email: p.contact_email,
          pipeline_stage: p.pipeline_stage
        }))
        break

      case 'referral':
        const { data: rps } = await supabase
          .from('referral_partners')
          .select('id, partner_id, company_name, contact_name, contact_email, pipeline_stage')
          .order('company_name')
        partners = (rps || []).map(p => ({
          id: p.id,
          partner_id: p.partner_id,
          name: p.company_name || p.contact_name || 'Unknown',
          email: p.contact_email,
          pipeline_stage: p.pipeline_stage
        }))
        break

      case 'channel':
        const { data: cps } = await supabase
          .from('channel_partners')
          .select('id, partner_id, company_name, contact_name, contact_email, pipeline_stage')
          .order('company_name')
        partners = (cps || []).map(p => ({
          id: p.id,
          partner_id: p.partner_id,
          name: p.company_name || p.contact_name || 'Unknown',
          email: p.contact_email,
          pipeline_stage: p.pipeline_stage
        }))
        break

      case 'relationship':
        const { data: relps } = await supabase
          .from('relationship_partners')
          .select('id, partner_id, company_name, contact_name, contact_email, pipeline_stage')
          .order('company_name')
        partners = (relps || []).map(p => ({
          id: p.id,
          partner_id: p.partner_id,
          name: p.company_name || p.contact_name || 'Unknown',
          email: p.contact_email,
          pipeline_stage: p.pipeline_stage
        }))
        break

      case 'contractor':
        const { data: cons } = await supabase
          .from('contractors')
          .select('id, contractor_id, legal_name, dba_name, contact_email, pipeline_stage')
          .order('legal_name')
        partners = (cons || []).map(p => ({
          id: p.id,
          partner_id: p.contractor_id,
          name: p.legal_name || p.dba_name || 'Unknown',
          email: p.contact_email,
          pipeline_stage: p.pipeline_stage || 'active'
        }))
        break

      case 'employee':
        const { data: emps } = await supabase
          .from('employees')
          .select('id, employee_id, first_name, last_name, email, status')
          .order('first_name')
        partners = (emps || []).map(p => ({
          id: p.id,
          partner_id: p.employee_id,
          name: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
          email: p.email,
          pipeline_stage: p.status || 'active'
        }))
        break

      case 'investor':
        const { data: invs } = await supabase
          .from('investors')
          .select('id, investor_id, company_name, contact_first_name, contact_last_name, contact_email, pipeline_stage')
          .order('company_name')
        partners = (invs || []).map(p => ({
          id: p.id,
          partner_id: p.investor_id,
          name: p.company_name || [p.contact_first_name, p.contact_last_name].filter(Boolean).join(' ') || 'Unknown',
          email: p.contact_email,
          pipeline_stage: p.pipeline_stage || 'lead'
        }))
        break
    }

    return NextResponse.json({ success: true, partners })
  } catch (error) {
    console.error('Partners API error:', error)
    return NextResponse.json({ success: false, error: 'Failed to fetch partners' }, { status: 500 })
  }
}
