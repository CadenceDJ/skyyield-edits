// app/api/pipeline/partners/prefill/route.ts
// Fetch partner data for pre-filling application forms when coming from an invite link
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Fetch partner data by ID for form pre-fill
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const ref = searchParams.get('ref')

  if (!ref) {
    return NextResponse.json({ error: 'ref parameter required' }, { status: 400 })
  }

  try {
    let partnerData = null
    let partnerType = null
    let dbFields: Record<string, any> | null = null
    let formDraftData: Record<string, any> | null = null

    // Check location_partners
    const { data: lp } = await supabase
      .from('location_partners')
      .select('id, contact_first_name, contact_last_name, contact_email, contact_phone, contact_title, company_legal_name, company_type, dba_name, address_line_1, address_line_2, city, state, zip, country, form_draft_data')
      .eq('id', ref)
      .single()

    if (lp) {
      partnerData = {
        firstName: lp.contact_first_name || '',
        lastName: lp.contact_last_name || '',
        email: lp.contact_email || '',
        phone: lp.contact_phone || '',
        contactTitle: lp.contact_title || '',
        companyName: lp.company_legal_name || '',
        companyType: lp.company_type || '',
        dbaName: lp.dba_name || '',
        address: lp.address_line_1 || '',
        addressLine2: lp.address_line_2 || '',
        city: lp.city || '',
        state: lp.state || '',
        zip: lp.zip || '',
        country: lp.country || '',
      }
      dbFields = {
        contact_first_name: lp.contact_first_name || '',
        contact_last_name: lp.contact_last_name || '',
        contact_email: lp.contact_email || '',
        contact_phone: lp.contact_phone || '',
        contact_title: lp.contact_title || '',
        company_legal_name: lp.company_legal_name || '',
        company_type: lp.company_type || '',
        dba_name: lp.dba_name || '',
        address_line_1: lp.address_line_1 || '',
        address_line_2: lp.address_line_2 || '',
        city: lp.city || '',
        state: lp.state || '',
        zip: lp.zip || '',
        country: lp.country || '',
      }
      partnerType = 'location_partner'
      formDraftData = lp.form_draft_data
    }

    // Check referral_partners
    if (!partnerData) {
      const { data: rp } = await supabase
        .from('referral_partners')
        .select('id, first_name, last_name, contact_name, contact_email, contact_phone, contact_title, company_name, address_line_1, address_line_2, city, state, zip, country, notes, form_draft_data')
        .eq('id', ref)
        .single()

      if (rp) {
        let firstName = rp.first_name || ''
        let lastName = rp.last_name || ''
        if (!firstName && !lastName && rp.contact_name) {
          const parts = rp.contact_name.trim().split(' ')
          firstName = parts[0] || ''
          lastName = parts.slice(1).join(' ') || ''
        }
        partnerData = {
          firstName,
          lastName,
          email: rp.contact_email || '',
          phone: rp.contact_phone || '',
          contactTitle: rp.contact_title || '',
          companyName: rp.company_name || '',
          address: rp.address_line_1 || '',
          addressLine2: rp.address_line_2 || '',
          city: rp.city || '',
          state: rp.state || '',
          zip: rp.zip || '',
          country: rp.country || '',
        }
        dbFields = {
          first_name: rp.first_name || '',
          last_name: rp.last_name || '',
          contact_name: rp.contact_name || '',
          contact_email: rp.contact_email || '',
          contact_phone: rp.contact_phone || '',
          contact_title: rp.contact_title || '',
          company_name: rp.company_name || '',
          address_line_1: rp.address_line_1 || '',
          address_line_2: rp.address_line_2 || '',
          city: rp.city || '',
          state: rp.state || '',
          zip: rp.zip || '',
          country: rp.country || '',
          notes: rp.notes || '',
        }
        partnerType = 'referral_partner'
        formDraftData = rp.form_draft_data
      }
    }

    // Check channel_partners
    if (!partnerData) {
      const { data: cp } = await supabase
        .from('channel_partners')
        .select('id, first_name, last_name, contact_name, contact_email, contact_phone, company_name, address_line_1, city, state, zip, form_draft_data')
        .eq('id', ref)
        .single()

      if (cp) {
        let firstName = cp.first_name || ''
        let lastName = cp.last_name || ''
        if (!firstName && !lastName && cp.contact_name) {
          const parts = cp.contact_name.trim().split(' ')
          firstName = parts[0] || ''
          lastName = parts.slice(1).join(' ') || ''
        }
        partnerData = {
          firstName,
          lastName,
          email: cp.contact_email || '',
          phone: cp.contact_phone || '',
          companyName: cp.company_name || '',
          address: cp.address_line_1 || '',
          city: cp.city || '',
          state: cp.state || '',
          zip: cp.zip || '',
        }
        dbFields = {
          first_name: cp.first_name || '',
          last_name: cp.last_name || '',
          contact_name: cp.contact_name || '',
          contact_email: cp.contact_email || '',
          contact_phone: cp.contact_phone || '',
          company_name: cp.company_name || '',
          address_line_1: cp.address_line_1 || '',
          city: cp.city || '',
          state: cp.state || '',
          zip: cp.zip || '',
        }
        partnerType = 'channel_partner'
        formDraftData = cp.form_draft_data
      }
    }

    // Check relationship_partners
    if (!partnerData) {
      const { data: relp } = await supabase
        .from('relationship_partners')
        .select('id, first_name, last_name, contact_name, contact_email, contact_phone, company_name, address_line_1, city, state, zip, form_draft_data')
        .eq('id', ref)
        .single()

      if (relp) {
        let firstName = relp.first_name || ''
        let lastName = relp.last_name || ''
        if (!firstName && !lastName && relp.contact_name) {
          const parts = relp.contact_name.trim().split(' ')
          firstName = parts[0] || ''
          lastName = parts.slice(1).join(' ') || ''
        }
        partnerData = {
          firstName,
          lastName,
          email: relp.contact_email || '',
          phone: relp.contact_phone || '',
          companyName: relp.company_name || '',
          address: relp.address_line_1 || '',
          city: relp.city || '',
          state: relp.state || '',
          zip: relp.zip || '',
        }
        dbFields = {
          first_name: relp.first_name || '',
          last_name: relp.last_name || '',
          contact_name: relp.contact_name || '',
          contact_email: relp.contact_email || '',
          contact_phone: relp.contact_phone || '',
          company_name: relp.company_name || '',
          address_line_1: relp.address_line_1 || '',
          city: relp.city || '',
          state: relp.state || '',
          zip: relp.zip || '',
        }
        partnerType = 'relationship_partner'
        formDraftData = relp.form_draft_data
      }
    }

    // Check contractors
    if (!partnerData) {
      const { data: con } = await supabase
        .from('contractors')
        .select('id, first_name, last_name, legal_name, dba_name, contact_email, contact_phone, address_line_1, city, state, zip, form_draft_data')
        .eq('id', ref)
        .single()

      if (con) {
        partnerData = {
          firstName: con.first_name || '',
          lastName: con.last_name || '',
          email: con.contact_email || '',
          phone: con.contact_phone || '',
          companyName: con.legal_name || '',
          dbaName: con.dba_name || '',
          address: con.address_line_1 || '',
          city: con.city || '',
          state: con.state || '',
          zip: con.zip || '',
        }
        dbFields = {
          first_name: con.first_name || '',
          last_name: con.last_name || '',
          legal_name: con.legal_name || '',
          dba_name: con.dba_name || '',
          contact_email: con.contact_email || '',
          contact_phone: con.contact_phone || '',
          address_line_1: con.address_line_1 || '',
          city: con.city || '',
          state: con.state || '',
          zip: con.zip || '',
        }
        partnerType = 'contractor'
        formDraftData = con.form_draft_data
      }
    }

    // Check employees
    if (!partnerData) {
      const { data: emp } = await supabase
        .from('employees')
        .select('id, first_name, last_name, email, phone, job_title, form_draft_data')
        .eq('id', ref)
        .single()

      if (emp) {
        partnerData = {
          firstName: emp.first_name || '',
          lastName: emp.last_name || '',
          email: emp.email || '',
          phone: emp.phone || '',
          jobTitle: emp.job_title || '',
        }
        dbFields = {
          first_name: emp.first_name || '',
          last_name: emp.last_name || '',
          email: emp.email || '',
          phone: emp.phone || '',
          job_title: emp.job_title || '',
        }
        partnerType = 'employee'
        formDraftData = emp.form_draft_data
      }
    }

    // Check prospects (CRM invites use prospect.id as ref)
    if (!partnerData) {
      const { data: prospect } = await supabase
        .from('prospects')
        .select('id, first_name, last_name, email, phone, title, company_name, company_type, city, state, prospect_type')
        .eq('id', ref)
        .single()

      if (prospect) {
        partnerData = {
          firstName: prospect.first_name || '',
          lastName: prospect.last_name || '',
          email: prospect.email || '',
          phone: prospect.phone || '',
          contactTitle: prospect.title || '',
          companyName: prospect.company_name || '',
          companyType: prospect.company_type || '',
          city: prospect.city || '',
          state: prospect.state || '',
        }
        dbFields = {
          first_name: prospect.first_name || '',
          last_name: prospect.last_name || '',
          contact_name: `${prospect.first_name || ''} ${prospect.last_name || ''}`.trim(),
          contact_email: prospect.email || '',
          contact_phone: prospect.phone || '',
          email: prospect.email || '',
          phone: prospect.phone || '',
          contact_title: prospect.title || '',
          company_name: prospect.company_name || '',
          company_legal_name: prospect.company_name || '',
          company_type: prospect.company_type || '',
          city: prospect.city || '',
          state: prospect.state || '',
        }
        partnerType = prospect.prospect_type || 'referral_partner'
        formDraftData = null
      }
    }

    if (!partnerData) {
      return NextResponse.json({
        found: false,
        message: 'No partner found with this reference ID'
      })
    }

    // Merge form draft data with partner data (draft takes precedence for partial saves)
    const mergedData = formDraftData
      ? { ...partnerData, ...formDraftData }
      : partnerData

    return NextResponse.json({
      found: true,
      partnerType,
      data: mergedData,
      db_fields: dbFields,
      hasDraft: !!formDraftData,
    })

  } catch (error: any) {
    console.error('[Partners Prefill] Error:', error)
    return NextResponse.json({
      error: 'Failed to fetch partner data',
      details: error.message
    }, { status: 500 })
  }
}
