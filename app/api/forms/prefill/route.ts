// app/api/forms/prefill/route.ts
// Fetches partner record data and maps it to form field IDs for pre-filling
// ==========================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// form_type → Supabase table
const TABLE_MAP: Record<string, string> = {
  employee: 'employees',
  contractor: 'contractors',
  location_partner: 'location_partners',
  referral_partner: 'referral_partners',
  channel_partner: 'channel_partners',
  relationship_partner: 'relationship_partners',
}

// Columns to SELECT per table (only what's needed for pre-fill, no sensitive data)
const SELECT_MAP: Record<string, string> = {
  employee: 'first_name, last_name, email, phone, job_title, address_street, address_street_2, address_city, address_state, address_zip',
  contractor: 'first_name, last_name, legal_name, dba_name, entity_type, contact_email, contact_phone, address_line_1, city, state, zip, state_of_residence, contract_signer_title, notes',
  location_partner: 'first_name, last_name, contact_first_name, contact_last_name, contact_email, contact_phone, contact_title, company_legal_name, dba_name, address_line_1, address_line_2, city, state, zip, country',
  referral_partner: 'first_name, last_name, contact_name, contact_email, contact_phone, contact_title, company_name, address_line_1, address_line_2, city, state, zip, country, notes',
  channel_partner: 'first_name, last_name, contact_name, contact_email, contact_phone, company_name, address_line_1, city, state, zip',
  relationship_partner: 'first_name, last_name, contact_name, contact_email, contact_phone, company_name, address_line_1, city, state, zip',
}

function joinName(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ').trim()
}

function joinAddress(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(', ')
}

// Maps a partner DB record to form field IDs based on form_type.
// Returns ALL possible field IDs for the type — the client only uses ones that match the form.
function mapPartnerToFormFields(formType: string, p: Record<string, any>): Record<string, string> {
  const result: Record<string, string> = {}

  // Helper: only set if value is truthy
  const set = (key: string, val: string | null | undefined) => {
    if (val) result[key] = val
  }

  switch (formType) {
    case 'employee': {
      const name = joinName(p.first_name, p.last_name)
      // employee-application fields
      set('full_name', name)
      set('email', p.email)
      set('phone', p.phone)
      set('address', p.address_street)
      set('address_line_2', p.address_street_2)
      set('city', p.address_city)
      set('state', p.address_state)
      set('zip', p.address_zip)
      // non-compete form fields
      set('employee_address_1', p.address_street)
      set('employee_address_2', p.address_street_2)
      set('employee_city', p.address_city)
      set('employee_state', p.address_state)
      set('employee_zip', p.address_zip)
      set('employee_email', p.email)
      // offer-letter / termination / writeup fields
      set('candidate_name', name)
      set('employee_name', name)
      set('job_title', p.job_title)
      set('employee_address', joinAddress(p.address_street, p.address_city, p.address_state, p.address_zip))
      break
    }

    case 'contractor': {
      const name = joinName(p.first_name, p.last_name)
      // contractor-application fields
      set('contact_name', name || p.legal_name)
      set('entity_type', p.entity_type)
      set('company_name', p.legal_name)
      set('dba_name', p.dba_name)
      set('address', p.address_line_1)
      set('city', p.city)
      set('state', p.state)
      set('zip', p.zip)
      set('email', p.contact_email)
      set('phone', p.contact_phone)
      set('notes', p.notes)
      // contractor-agreement fields
      set('contractor_name', p.legal_name || name)
      set('contractor_entity_type', p.entity_type)
      set('contractor_legal_name', p.legal_name)
      set('contractor_address_1', p.address_line_1)
      set('contractor_city', p.city)
      set('contractor_state', p.state)
      set('contractor_zip', p.zip)
      set('contractor_signer_title', p.contract_signer_title)
      set('contractor_state_residence', p.state_of_residence || p.state)
      break
    }

    case 'location_partner': {
      const name = joinName(p.contact_first_name, p.contact_last_name) || joinName(p.first_name, p.last_name)
      // location-partner-application fields
      set('contact_name', name)
      set('contact_title', p.contact_title)
      set('phone', p.contact_phone)
      set('email', p.contact_email)
      set('company_name', p.company_legal_name)
      set('dba_name', p.dba_name)
      set('address', p.address_line_1)
      set('address_line_2', p.address_line_2)
      set('city', p.city)
      set('state', p.state)
      set('zip', p.zip)
      set('country', p.country)
      // LOI form fields
      set('lp_name', name)
      set('lp_address_1', p.address_line_1)
      set('lp_address_2', p.address_line_2)
      set('lp_city', p.city)
      set('lp_state', p.state)
      set('lp_zip', p.zip)
      set('lp_contact_name', name)
      set('lp_contact_title', p.contact_title)
      set('lp_contact_email', p.contact_email)
      set('lp_company_name', p.company_legal_name)
      // deployment form fields
      set('lp_signer_name', name)
      set('lp_signer_title', p.contact_title)
      set('lp_address', joinAddress(p.address_line_1, p.city, p.state, p.zip))
      break
    }

    case 'referral_partner': {
      const name = p.contact_name || joinName(p.first_name, p.last_name)
      // referral-partner application fields
      set('contact_name', name)
      set('contact_title', p.contact_title)
      set('email', p.contact_email)
      set('phone', p.contact_phone)
      set('company_name', p.company_name)
      set('address', p.address_line_1)
      set('address_line_2', p.address_line_2)
      set('city', p.city)
      set('state', p.state)
      set('zip', p.zip)
      set('country', p.country)
      set('notes', p.notes)
      // referral-agreement fields
      set('partner_name', name)
      set('partner_company', p.company_name)
      set('partner_address', joinAddress(p.address_line_1, p.city, p.state, p.zip))
      set('partner_signer_name', name)
      set('partner_signer_title', p.contact_title)
      break
    }

    case 'channel_partner':
    case 'relationship_partner': {
      const name = p.contact_name || joinName(p.first_name, p.last_name)
      set('contact_name', name)
      set('email', p.contact_email)
      set('phone', p.contact_phone)
      set('company_name', p.company_name)
      set('address', p.address_line_1)
      set('city', p.city)
      set('state', p.state)
      set('zip', p.zip)
      break
    }
  }

  return result
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const partnerId = searchParams.get('partner_id')
  const formType = searchParams.get('form_type')

  if (!partnerId || !formType) {
    return NextResponse.json(
      { error: 'Missing required params: partner_id, form_type' },
      { status: 400 }
    )
  }

  const table = TABLE_MAP[formType]
  if (!table) {
    return NextResponse.json(
      { error: `Unknown form_type: ${formType}` },
      { status: 400 }
    )
  }

  const selectColumns = SELECT_MAP[formType]
  if (!selectColumns) {
    return NextResponse.json({ prefill: {} })
  }

  try {
    const { data: partner, error } = await supabase
      .from(table)
      .select(selectColumns)
      .eq('id', partnerId)
      .single()

    if (error || !partner) {
      // Not found is not an error — just return empty prefill
      return NextResponse.json({ prefill: {} })
    }

    const prefill = mapPartnerToFormFields(formType, partner)

    // Also return raw DB column values so forms with db-column-named field IDs get prefilled
    const db_fields: Record<string, string> = {}
    for (const [key, val] of Object.entries(partner)) {
      if (val !== null && val !== undefined && val !== '') {
        db_fields[key] = String(val)
      }
    }

    return NextResponse.json({ prefill, db_fields })
  } catch (err) {
    console.error('[Form Prefill] Error:', err)
    return NextResponse.json({ prefill: {} })
  }
}
