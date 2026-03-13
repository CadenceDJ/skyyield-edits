// lib/partners/create-partner.ts
// Universal partner record creation — SINGLE SOURCE OF TRUTH for inserts.
// All pipeline routes and form submissions call this instead of their own insert logic.

import { createClient } from '@supabase/supabase-js'
import { resolveFields, DEFAULT_FIELD_MAPPINGS, ensureContactName, splitName } from '@/lib/utils/field-resolver'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Table name mapping
const TABLE_MAP: Record<string, string> = {
  location_partner: 'location_partners',
  referral_partner: 'referral_partners',
  channel_partner: 'channel_partners',
  relationship_partner: 'relationship_partners',
  contractor: 'contractors',
  employee: 'employees',
}

// Partner ID prefix mapping
const ID_PREFIX: Record<string, string> = {
  location_partner: 'LP',
  referral_partner: 'RP',
  channel_partner: 'CP',
  relationship_partner: 'REL',
  contractor: 'CON',
  employee: 'EMP',
}

export interface CreatePartnerOptions {
  partnerType: string
  data: Record<string, any>        // Raw form data (any field names)
  fieldMapping?: Record<string, string[]>  // Optional custom mapping from forms table
  submissionId?: string            // Link to form_submissions record
  referredByPartnerId?: string     // Pre-resolved referrer UUID
  skipNotifications?: boolean      // For admin-created records
}

export interface CreatePartnerResult {
  success: boolean
  partner?: any
  partnerId?: string
  error?: string
  existingRecordToUpdate?: string  // UUID of existing record to update with form data
}

/**
 * Universal partner record creation.
 * Resolves form fields to DB columns, validates required fields, generates IDs, and inserts.
 * Call this from ANY route that needs to create a partner record.
 */
export async function createPartnerRecord(options: CreatePartnerOptions): Promise<CreatePartnerResult> {
  const { partnerType, data, fieldMapping, submissionId, referredByPartnerId } = options

  const table = TABLE_MAP[partnerType]
  if (!table) {
    return { success: false, error: `Unknown partner type: ${partnerType}` }
  }

  // Step 1: Resolve field names using mapping (DB field_mapping > default mapping)
  const mapping = fieldMapping && Object.keys(fieldMapping).length > 0
    ? fieldMapping
    : DEFAULT_FIELD_MAPPINGS[partnerType] || {}

  const resolved = resolveFields(data, mapping)

  // Step 2: Also check raw data keys directly (handles cases where data already uses correct DB column names)
  // This ensures that if someone sends { contact_email: "x" } directly, it still works
  // even if the resolver didn't find it through the mapping
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined && value !== null && value !== '' && !resolved[key]) {
      // Only set if the key looks like a real DB column (snake_case) and wasn't already resolved
      if (key.includes('_') || ['city', 'state', 'zip', 'country', 'notes', 'ein', 'availability'].includes(key)) {
        resolved[key] = value
      }
    }
  }

  // Step 2b: Check for duplicate email in same partner type
  const emailColumn = partnerType === 'employee' ? 'email' : 'contact_email'
  const resolvedEmail = partnerType === 'employee'
    ? (resolved.email || resolved.contact_email)
    : resolved.contact_email

  if (resolvedEmail) {
    const idCol = partnerType === 'contractor' ? 'contractor_id' :
                  partnerType === 'employee' ? 'employee_id' : 'partner_id'
    // Employees use 'status' column; all other partner types use 'pipeline_stage'
    const stageCol = partnerType === 'employee' ? 'status' : 'pipeline_stage'

    const { data: existing, error: dupCheckError } = await supabase
      .from(table)
      .select(`id, ${idCol}, ${stageCol}, form_completed_at`)
      .eq(emailColumn, resolvedEmail)
      .limit(1)
      .maybeSingle()

    if (dupCheckError) {
      console.error(`[createPartnerRecord] Duplicate check query error for ${table}:`, dupCheckError)
    }

    if (existing) {
      const rec = existing as Record<string, any>
      const currentStage = rec[stageCol]

      // "Admin adds user → user fills out form" flow:
      // If the existing record was admin-created (status='active') and has no form submission yet,
      // UPDATE the existing record with the form data instead of blocking.
      const isAdminCreatedEmployee = partnerType === 'employee'
        && currentStage === 'active'
        && !rec.form_completed_at

      if (isAdminCreatedEmployee) {
        console.log(`[createPartnerRecord] Admin-created employee found for ${resolvedEmail} (${rec[idCol]}). Updating with form data.`)
        // Will be handled after field resolution — flag for update instead of insert
        return {
          success: true,
          partner: rec,
          partnerId: rec[idCol],
          existingRecordToUpdate: rec.id,
        }
      }

      console.log(`[createPartnerRecord] Duplicate found: ${resolvedEmail} already exists in ${table} as ${rec[idCol]}`)
      return {
        success: false,
        error: `A ${partnerType.replace('_', ' ')} record already exists for ${resolvedEmail}. If you were invited by an administrator, please contact them for assistance.`,
        partner: rec,
        partnerId: rec[idCol],
      }
    }
  }

  // Step 3: Build contact name
  const contactName = ensureContactName(resolved)
  const { firstName, lastName } = splitName(contactName)

  // Step 4: Generate partner ID
  const prefix = ID_PREFIX[partnerType]
  const idColumn = partnerType === 'contractor' ? 'contractor_id' :
                   partnerType === 'employee' ? 'employee_id' : 'partner_id'

  const year = new Date().getFullYear()
  const { count } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true })
    .ilike(idColumn, `${prefix}-${year}-%`)

  const nextNum = (count || 0) + 1
  const generatedId = `${prefix}-${year}-${String(nextNum).padStart(4, '0')}`

  // Step 5: Build insert record based on partner type
  let insertData: Record<string, any> = {
    [idColumn]: generatedId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  if (partnerType === 'location_partner') {
    const contactEmail = resolved.contact_email
    if (!contactEmail) return { success: false, error: 'Contact email is required (could not resolve from form data)' }
    if (!contactName) return { success: false, error: 'Contact name is required' }

    insertData = {
      ...insertData,
      contact_first_name: resolved.contact_first_name || firstName,
      contact_last_name: resolved.contact_last_name || lastName,
      contact_email: contactEmail,
      contact_phone: resolved.contact_phone || null,
      contact_title: resolved.contact_title || null,
      company_legal_name: resolved.company_legal_name || resolved.company_name || null,
      dba_name: resolved.dba_name || null,
      company_type: resolved.company_type || null,
      address_line_1: resolved.address_line_1 || null,
      address_line_2: resolved.address_line_2 || null,
      city: resolved.city || null,
      state: resolved.state || null,
      zip: resolved.zip || null,
      country: resolved.country || 'US',
      referred_by_partner_id: referredByPartnerId || null,
      referral_code_used: data.referral_code_used || data.referred_by_code || data.ref || null,
      referral_source: referredByPartnerId ? 'referral' : (resolved.referral_source || 'website'),
      pipeline_stage: 'application',
      portal_access: false,
      form_submission_id: submissionId || null,
      notes: resolved.notes || null,
      first_name: resolved.first_name || firstName,
      last_name: resolved.last_name || lastName,
    }
  } else if (partnerType === 'referral_partner') {
    const contactEmail = resolved.contact_email
    if (!contactEmail) return { success: false, error: 'Contact email is required (could not resolve from form data)' }
    if (!contactName) return { success: false, error: 'Contact name is required' }

    const referralCode = `REF-${Math.random().toString(36).substring(2, 8).toUpperCase()}`

    insertData = {
      ...insertData,
      contact_name: contactName,
      first_name: resolved.first_name || firstName,
      last_name: resolved.last_name || lastName,
      contact_email: contactEmail,
      contact_phone: resolved.contact_phone || null,
      contact_title: resolved.contact_title || null,
      company_name: resolved.company_name || null,
      address_line_1: resolved.address_line_1 || null,
      address_line_2: resolved.address_line_2 || null,
      city: resolved.city || null,
      state: resolved.state || null,
      zip: resolved.zip || null,
      country: resolved.country || 'US',
      referral_code: referralCode,
      commission_rate: 0.15,
      pipeline_stage: 'application',
      agreement_status: 'not_sent',
      form_submission_id: submissionId || null,
      notes: resolved.notes || data.network_description || data.networkDescription || null,
      metadata: {
        entity_type: resolved.entity_type || data.entity_type || data.entityType || 'individual',
        company_type: resolved.company_type || data.company_type || data.companyType || null,
        network_description: resolved.network_description || data.network_description || data.networkDescription || null,
        estimated_referrals: resolved.estimated_referrals || data.estimated_referrals || data.estimatedReferrals || null,
        referral_source: resolved.referral_source || data.referral_source || data.howDidYouHear || 'website',
        referred_by_code: resolved.referred_by_code || data.referred_by_code || data.referredByCode || null,
        linkedin_profile: resolved.linkedin_profile || data.linkedin_profile || data.linkedInProfile || null,
      },
      application_date: new Date().toISOString(),
    }
  } else if (partnerType === 'channel_partner') {
    const contactEmail = resolved.contact_email
    if (!contactEmail) return { success: false, error: 'Contact email is required' }
    if (!contactName) return { success: false, error: 'Contact name is required' }
    const companyName = resolved.company_name || contactName

    insertData = {
      ...insertData,
      contact_name: contactName,
      first_name: resolved.first_name || firstName,
      last_name: resolved.last_name || lastName,
      contact_email: contactEmail,
      contact_phone: resolved.contact_phone || null,
      company_name: companyName,
      address_line_1: resolved.address_line_1 || null,
      city: resolved.city || null,
      state: resolved.state || null,
      zip: resolved.zip || null,
      pipeline_stage: 'application',
      portal_access: false,
      notes: resolved.notes || null,
      metadata: {
        entity_type: resolved.entity_type || data.entity_type || data.entityType || 'individual',
        referral_source: resolved.referral_source || data.referral_source || 'website',
      },
    }
  } else if (partnerType === 'relationship_partner') {
    const contactEmail = resolved.contact_email
    if (!contactEmail) return { success: false, error: 'Contact email is required' }
    if (!contactName) return { success: false, error: 'Contact name is required' }

    insertData = {
      ...insertData,
      contact_name: contactName,
      first_name: resolved.first_name || firstName,
      last_name: resolved.last_name || lastName,
      contact_email: contactEmail,
      contact_phone: resolved.contact_phone || null,
      company_name: resolved.company_name || null,
      address_line_1: resolved.address_line_1 || null,
      city: resolved.city || null,
      state: resolved.state || null,
      zip: resolved.zip || null,
      pipeline_stage: 'application',
      portal_access: false,
      notes: resolved.notes || null,
      metadata: {
        entity_type: resolved.entity_type || data.entity_type || data.entityType || 'individual',
        network_description: resolved.network_description || data.network_description || null,
        referral_source: resolved.referral_source || data.referral_source || 'website',
      },
    }
  } else if (partnerType === 'contractor') {
    const contactEmail = resolved.contact_email
    if (!contactEmail) return { success: false, error: 'Contact email is required' }
    const legalName = resolved.legal_name || contactName
    if (!legalName) return { success: false, error: 'Legal name is required' }

    insertData = {
      ...insertData,
      legal_name: legalName,
      first_name: resolved.first_name || firstName,
      last_name: resolved.last_name || lastName,
      contact_email: contactEmail,
      contact_phone: resolved.contact_phone || null,
      dba_name: resolved.dba_name || null,
      entity_type: resolved.entity_type || data.entity_type || 'individual',
      ein: resolved.ein || data.ein || null,
      address_line_1: resolved.address_line_1 || null,
      city: resolved.city || null,
      state: resolved.state || null,
      zip: resolved.zip || null,
      skills: resolved.skills || null,
      service_area: resolved.service_area || null,
      pipeline_stage: 'application',
      form_submission_id: submissionId || null,
      notes: resolved.notes || null,
      metadata: {
        referral_source: resolved.referral_source || data.referral_source || 'website',
      },
    }
  } else if (partnerType === 'employee') {
    insertData = {
      ...insertData,
      first_name: resolved.first_name || firstName,
      last_name: resolved.last_name || lastName,
      email: resolved.email || resolved.contact_email || null,
      phone: resolved.phone || resolved.contact_phone || null,
      job_title: data.job_title || data.position || null,
      department: data.department || null,
      employment_type: data.employment_type || 'full_time',
      status: 'application',
    }
  }

  // Step 6: Insert
  try {
    const { data: newRecord, error } = await supabase
      .from(table)
      .insert(insertData)
      .select()
      .single()

    if (error) {
      console.error(`[createPartnerRecord] Failed to insert into ${table}:`, error)
      return { success: false, error: error.message }
    }

    return { success: true, partner: newRecord, partnerId: generatedId }
  } catch (err: any) {
    console.error(`[createPartnerRecord] Exception inserting into ${table}:`, err)
    return { success: false, error: err.message }
  }
}

/**
 * Helper: Look up a referral code across all partner tables.
 * Returns the UUID of the referring partner if found.
 */
export async function resolveReferralCode(code: string): Promise<string | null> {
  if (!code) return null

  // Try referral_partners
  const { data: rp } = await supabase
    .from('referral_partners')
    .select('id')
    .eq('partner_id', code)
    .single()
  if (rp) return rp.id

  // Try channel_partners
  const { data: cp } = await supabase
    .from('channel_partners')
    .select('id')
    .eq('partner_id', code)
    .single()
  if (cp) return cp.id

  // Try relationship_partners
  const { data: relp } = await supabase
    .from('relationship_partners')
    .select('id')
    .eq('partner_id', code)
    .single()
  if (relp) return relp.id

  return null
}

/**
 * Helper: Fetch a form's field_mapping from the forms table.
 */
export async function getFormFieldMapping(formIdOrSlug: string): Promise<Record<string, string[]>> {
  const { data } = await supabase
    .from('forms')
    .select('field_mapping, form_type')
    .or(`id.eq.${formIdOrSlug},slug.eq.${formIdOrSlug}`)
    .single()

  if (data?.field_mapping && Object.keys(data.field_mapping).length > 0) {
    return data.field_mapping
  }

  return DEFAULT_FIELD_MAPPINGS[data?.form_type || ''] || {}
}
