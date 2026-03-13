/**
 * Resolves form submission data to database column names using a field mapping.
 * The mapping format is: { "db_column": ["possible_field_1", "possible_field_2", ...] }
 * For each DB column, checks each possible field name in order and uses the first non-empty match.
 */
export function resolveFields(
  formData: Record<string, any>,
  fieldMapping: Record<string, string[]>
): Record<string, any> {
  const resolved: Record<string, any> = {}

  for (const [dbColumn, possibleFieldNames] of Object.entries(fieldMapping)) {
    for (const fieldName of possibleFieldNames) {
      const value = formData[fieldName]
      if (value !== undefined && value !== null && value !== '') {
        resolved[dbColumn] = value
        break
      }
    }
  }

  return resolved
}

export const DEFAULT_FIELD_MAPPINGS: Record<string, Record<string, string[]>> = {
  location_partner: {
    contact_name: ['contact_name', 'name', 'full_name', 'contact_full_name'],
    contact_first_name: ['contact_first_name', 'first_name', 'firstName'],
    contact_last_name: ['contact_last_name', 'last_name', 'lastName'],
    contact_email: ['contact_email', 'email', 'emailAddress', 'contact_email_address'],
    contact_phone: ['contact_phone', 'phone', 'phoneNumber', 'phone_number', 'contact_phone_number'],
    company_name: ['company_name', 'business_name', 'companyName', 'businessName'],
    company_legal_name: ['company_legal_name', 'companyLegalName', 'legal_name', 'legalName'],
    dba_name: ['dba_name', 'dba', 'companyDBA', 'doing_business_as'],
    address_line_1: ['address_line_1', 'address', 'addressLine1', 'street_address'],
    address_line_2: ['address_line_2', 'addressLine2', 'suite', 'apt'],
    city: ['city'],
    state: ['state', 'province', 'region'],
    zip: ['zip', 'zipCode', 'zip_code', 'postal_code', 'postalCode'],
    country: ['country'],
    entity_type: ['entity_type', 'entityType', 'individual_or_entity'],
    venue_type: ['venue_type', 'venueType', 'location_type'],
    square_footage: ['square_footage', 'squareFootage', 'sq_ft'],
    monthly_visitors: ['monthly_visitors', 'monthlyVisitors', 'foot_traffic'],
    current_isp: ['current_isp', 'currentISP', 'internet_provider'],
    current_bandwidth: ['current_bandwidth', 'currentBandwidth'],
    referral_source: ['referral_source', 'howDidYouHear', 'how_did_you_hear', 'source'],
    referred_by_code: ['referred_by_code', 'referredByCode', 'referral_code', 'ref'],
    notes: ['notes', 'additional_notes', 'comments'],
  },
  referral_partner: {
    contact_name: ['contact_name', 'name', 'full_name', 'contact_full_name'],
    first_name: ['first_name', 'firstName'],
    last_name: ['last_name', 'lastName'],
    contact_email: ['contact_email', 'email', 'emailAddress', 'contact_email_address'],
    contact_phone: ['contact_phone', 'phone', 'phoneNumber', 'phone_number'],
    company_name: ['company_name', 'business_name', 'companyName', 'businessName'],
    entity_type: ['entity_type', 'entityType', 'individual_or_entity'],
    address_line_1: ['address_line_1', 'address', 'addressLine1', 'street_address'],
    address_line_2: ['address_line_2', 'addressLine2', 'suite', 'apt'],
    city: ['city'],
    state: ['state', 'province'],
    zip: ['zip', 'zipCode', 'zip_code', 'postal_code'],
    country: ['country'],
    referral_source: ['referral_source', 'howDidYouHear', 'how_did_you_hear', 'source'],
    referred_by_code: ['referred_by_code', 'referredByCode', 'referral_code', 'ref'],
    network_description: ['network_description', 'networkDescription', 'network_info'],
    estimated_referrals: ['estimated_referrals', 'estimatedReferrals'],
    linkedin_profile: ['linkedin_profile', 'linkedInProfile', 'linkedin'],
    notes: ['notes', 'additional_notes', 'comments'],
  },
  channel_partner: {
    contact_name: ['contact_name', 'name', 'full_name', 'contact_full_name'],
    first_name: ['first_name', 'firstName'],
    last_name: ['last_name', 'lastName'],
    contact_email: ['contact_email', 'email', 'emailAddress'],
    contact_phone: ['contact_phone', 'phone', 'phoneNumber'],
    company_name: ['company_name', 'business_name', 'companyName'],
    address_line_1: ['address_line_1', 'address', 'addressLine1'],
    city: ['city'],
    state: ['state'],
    zip: ['zip', 'zipCode', 'zip_code'],
    notes: ['notes', 'additional_notes', 'comments'],
  },
  relationship_partner: {
    contact_name: ['contact_name', 'name', 'full_name', 'contact_full_name'],
    first_name: ['first_name', 'firstName'],
    last_name: ['last_name', 'lastName'],
    contact_email: ['contact_email', 'email', 'emailAddress'],
    contact_phone: ['contact_phone', 'phone', 'phoneNumber'],
    company_name: ['company_name', 'business_name', 'companyName'],
    address_line_1: ['address_line_1', 'address', 'addressLine1'],
    city: ['city'],
    state: ['state'],
    zip: ['zip', 'zipCode', 'zip_code'],
    notes: ['notes', 'additional_notes', 'comments'],
  },
  contractor: {
    contact_email: ['contact_email', 'email', 'emailAddress'],
    contact_phone: ['contact_phone', 'phone', 'phoneNumber'],
    first_name: ['first_name', 'firstName'],
    last_name: ['last_name', 'lastName'],
    legal_name: ['legal_name', 'legalName', 'full_name', 'name', 'contact_name'],
    dba_name: ['dba_name', 'dba', 'doing_business_as'],
    address_line_1: ['address_line_1', 'address', 'addressLine1'],
    city: ['city'],
    state: ['state'],
    zip: ['zip', 'zipCode', 'zip_code'],
    service_area: ['service_area', 'serviceArea', 'coverage_area'],
    skills: ['skills', 'specialties', 'certifications'],
    notes: ['notes', 'additional_notes', 'comments'],
  },
  employee: {
    email: ['email', 'contact_email', 'emailAddress'],
    phone: ['phone', 'contact_phone', 'phoneNumber'],
    first_name: ['first_name', 'firstName'],
    last_name: ['last_name', 'lastName'],
    full_name: ['full_name', 'name', 'contact_name'],
    notes: ['notes', 'additional_notes', 'comments'],
  },
}

export function ensureContactName(resolved: Record<string, any>): string {
  if (resolved.contact_name) return resolved.contact_name
  if (resolved.full_name) return resolved.full_name
  if (resolved.legal_name) return resolved.legal_name
  const first = resolved.first_name || resolved.contact_first_name || ''
  const last = resolved.last_name || resolved.contact_last_name || ''
  return `${first} ${last}`.trim()
}

export function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(' ')
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' ') || '',
  }
}
