import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const TABLES = [
  // Partners
  'location_partners',
  'referral_partners',
  'channel_partners',
  'relationship_partners',
  'contractors',
  'partner_relationships',
  // Venues & Devices
  'venues',
  'devices',
  'device_data_usage',
  // Earnings
  'commissions',
  'commission_runs',
  'payments',
  'payout_requests',
  // Forms & Docs
  'agreements',
  'forms',
  'form_submissions',
  'documents',
  // Notifications
  'notification_templates',
  'in_app_notifications',
  'notification_preferences',
  'sms_tracking',
  'tasks',
  // System
  'users',
  'audit_log',
  'consent_log',
  'api_keys',
  'system_settings',
]

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin role
    const { data: user } = await supabase
      .from('users')
      .select('is_admin, user_roles')
      .eq('clerk_id', userId)
      .single()

    if (!user?.is_admin && !user?.user_roles?.includes('admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Get counts for all tables in parallel
    const countPromises = TABLES.map(async (tableName) => {
      try {
        // Special handling for tasks - count from user_activities
        if (tableName === 'tasks') {
          const { count, error } = await supabase
            .from('user_activities')
            .select('*', { count: 'exact', head: true })
            .eq('activity_type', 'task')

          if (error) {
            console.error(`Error counting tasks:`, error.message)
            return { table: tableName, count: 0 }
          }

          return { table: tableName, count: count || 0 }
        }

        const { count, error } = await supabase
          .from(tableName)
          .select('*', { count: 'exact', head: true })

        if (error) {
          console.error(`Error counting ${tableName}:`, error.message)
          return { table: tableName, count: 0 }
        }

        return { table: tableName, count: count || 0 }
      } catch (err) {
        console.error(`Error counting ${tableName}:`, err)
        return { table: tableName, count: 0 }
      }
    })

    const results = await Promise.all(countPromises)

    const counts: Record<string, number> = {}
    results.forEach(({ table, count }) => {
      counts[table] = count
    })

    return NextResponse.json({
      success: true,
      counts
    })
  } catch (error) {
    console.error('Error in GET /api/admin/database/counts:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
