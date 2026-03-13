// lib/notifications/templates.ts

export function processTemplate(template: string, data: Record<string, any>): string {
  if (!template) return ''
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    const value = data[key]
    if (value === undefined || value === null) return match
    return String(value)
  })
}

export function extractVariables(template: string): string[] {
  if (!template) return []
  const matches = template.match(/\{\{(\w+)\}\}/g) || []
  return [...new Set(matches.map(m => m.replace(/\{\{|\}\}/g, '')))]
}

export function getAvailableVariables(entityType: string): Array<{ key: string; description: string }> {
  const common = [
    { key: 'contact_name', description: 'Full name' },
    { key: 'contact_first_name', description: 'First name' },
    { key: 'contact_email', description: 'Email address' },
    { key: 'contact_phone', description: 'Phone number' },
    { key: 'company_name', description: 'Company name' },
    { key: 'portal_url', description: 'Portal link' },
    { key: 'support_email', description: 'Support email' },
    { key: 'support_phone', description: 'Support phone' },
  ]

  const byType: Record<string, Array<{ key: string; description: string }>> = {
    location_partner: [
      ...common,
      { key: 'venue_count', description: 'Number of venues' },
      { key: 'device_count', description: 'Number of devices' },
      { key: 'monthly_earnings', description: 'Monthly earnings' },
      { key: 'install_date', description: 'Install date' },
      { key: 'calendly_link', description: 'Scheduling link' },
      { key: 'document_link', description: 'Document link' },
    ],
    referral_partner: [
      ...common,
      { key: 'referral_code', description: 'Referral code' },
      { key: 'referral_count', description: 'Number of referrals' },
      { key: 'commission_rate', description: 'Commission rate' },
      { key: 'total_earnings', description: 'Total earnings' },
    ],
    contractor: [
      ...common,
      { key: 'job_date', description: 'Job date' },
      { key: 'job_address', description: 'Job address' },
      { key: 'partner_name', description: 'Partner name' },
      { key: 'device_count', description: 'Devices to install' },
    ],
  }

  return byType[entityType] || common
}

export function formatForTemplate(value: any, type: 'currency' | 'date' | 'phone' | 'percent'): string {
  if (value === undefined || value === null) return ''

  switch (type) {
    case 'currency':
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value))
    case 'date':
      return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(value))
    case 'phone':
      const digits = String(value).replace(/\D/g, '')
      if (digits.length === 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
      return String(value)
    case 'percent':
      return `${Number(value)}%`
    default:
      return String(value)
  }
}
