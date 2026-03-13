import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Debug endpoint to check table counts and verify portal API routing
export async function GET() {
  const tables = [
    'users',
    'location_partners',
    'referral_partners',
    'channel_partners',
    'relationship_partners',
    'contractors',
    'employees',
    'venues',
    'devices',
    'xnet_earnings',
    'commissions',
    'monthly_commissions',
    'jobs',
    'tipalti_payments',
    'employee_writeups',
    'tasks',
    'prospects',
  ]

  const counts: Record<string, number | string> = {}
  const errors: Record<string, string> = {}

  for (const table of tables) {
    try {
      const { count, error } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true })

      if (error) {
        errors[table] = error.message
        counts[table] = 'error'
      } else {
        counts[table] = count || 0
      }
    } catch (e: any) {
      errors[table] = e.message
      counts[table] = 'error'
    }
  }

  // Portal API → Table mapping
  const portalMapping = {
    'location-partner': {
      primaryTable: 'location_partners',
      relatedTables: ['venues', 'devices', 'xnet_earnings', 'commissions'],
      notes: 'Also derives devices from xnet_earnings'
    },
    'referral-partner': {
      primaryTable: 'referral_partners',
      relatedTables: ['location_partners (referred_by_partner_id)', 'monthly_commissions'],
      notes: 'Gets referrals from location_partners.referred_by_partner_id'
    },
    'channel-partner': {
      primaryTable: 'channel_partners',
      relatedTables: ['location_partners (referred_by_partner_id)', 'monthly_commissions', 'prospects'],
      notes: 'Similar structure to referral-partner'
    },
    'relationship-partner': {
      primaryTable: 'relationship_partners',
      relatedTables: ['location_partners (referred_by_partner_id)', 'monthly_commissions', 'prospects'],
      notes: 'Similar structure to channel-partner'
    },
    'contractor': {
      primaryTable: 'contractors',
      relatedTables: ['jobs', 'tipalti_payments'],
      notes: 'Gets jobs and payments'
    },
    'employee': {
      primaryTable: 'employees',
      relatedTables: ['employee_writeups', 'tasks'],
      notes: 'Gets writeups and tasks'
    },
  }

  return NextResponse.json({
    success: true,
    tableCounts: counts,
    errors: Object.keys(errors).length > 0 ? errors : undefined,
    portalMapping,
    summary: {
      tablesWithData: Object.entries(counts).filter(([_, c]) => typeof c === 'number' && c > 0).map(([t]) => t),
      emptyTables: Object.entries(counts).filter(([_, c]) => c === 0).map(([t]) => t),
      errorTables: Object.entries(counts).filter(([_, c]) => c === 'error').map(([t]) => t),
    }
  })
}
