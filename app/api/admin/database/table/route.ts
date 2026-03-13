import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Allowed tables for security
const ALLOWED_TABLES = new Set([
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
])

// Column type mappings for known tables
const COLUMN_TYPES: Record<string, Record<string, string>> = {
  location_partners: {
    id: 'uuid',
    created_at: 'timestamp',
    updated_at: 'timestamp',
    is_active: 'boolean',
    agreement_signed: 'boolean',
  },
  referral_partners: {
    id: 'uuid',
    created_at: 'timestamp',
    updated_at: 'timestamp',
    is_active: 'boolean',
  },
  channel_partners: {
    id: 'uuid',
    created_at: 'timestamp',
    updated_at: 'timestamp',
    is_active: 'boolean',
  },
  users: {
    id: 'uuid',
    created_at: 'timestamp',
    updated_at: 'timestamp',
    is_admin: 'boolean',
    is_approved: 'boolean',
  },
  devices: {
    id: 'uuid',
    created_at: 'timestamp',
    updated_at: 'timestamp',
    is_active: 'boolean',
  },
  venues: {
    id: 'uuid',
    created_at: 'timestamp',
    updated_at: 'timestamp',
    is_active: 'boolean',
  },
  commissions: {
    id: 'uuid',
    created_at: 'timestamp',
    paid_at: 'timestamp',
    is_paid: 'boolean',
  },
  tasks: {
    id: 'uuid',
    created_at: 'timestamp',
    updated_at: 'timestamp',
    due_date: 'timestamp',
    completed_at: 'timestamp',
    is_completed: 'boolean',
  },
  in_app_notifications: {
    id: 'uuid',
    created_at: 'timestamp',
    read_at: 'timestamp',
    is_read: 'boolean',
    is_dismissed: 'boolean',
  },
}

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

    const { searchParams } = new URL(request.url)
    const tableName = searchParams.get('table')
    const limit = Math.min(parseInt(searchParams.get('limit') || '25'), 100)
    const offset = parseInt(searchParams.get('offset') || '0')
    const sortBy = searchParams.get('sortBy')
    const sortDir = searchParams.get('sortDir') || 'asc'
    const search = searchParams.get('search')

    if (!tableName) {
      return NextResponse.json({ error: 'Table name is required' }, { status: 400 })
    }

    if (!ALLOWED_TABLES.has(tableName)) {
      return NextResponse.json({ error: 'Table not allowed' }, { status: 403 })
    }

    // Build query
    let query = supabase.from(tableName).select('*', { count: 'exact' })

    // Apply search if provided (searches text columns)
    if (search) {
      // Get first row to determine searchable columns
      const { data: sampleRow } = await supabase.from(tableName).select('*').limit(1).single()
      if (sampleRow) {
        const textColumns = Object.entries(sampleRow)
          .filter(([_, value]) => typeof value === 'string')
          .map(([key]) => key)

        if (textColumns.length > 0) {
          // Build OR filter for text columns
          const searchFilter = textColumns
            .map(col => `${col}.ilike.%${search}%`)
            .join(',')
          query = query.or(searchFilter)
        }
      }
    }

    // Apply sorting
    if (sortBy) {
      query = query.order(sortBy, { ascending: sortDir === 'asc' })
    } else {
      // Default sort by created_at or id
      query = query.order('created_at', { ascending: false, nullsFirst: false })
    }

    // Apply pagination
    query = query.range(offset, offset + limit - 1)

    const { data: rows, count, error } = await query

    if (error) {
      console.error(`Error fetching ${tableName}:`, error)
      return NextResponse.json({ error: `Failed to fetch table: ${error.message}` }, { status: 500 })
    }

    // Determine column info from the first row or known types
    const columns: { name: string; type: string }[] = []
    if (rows && rows.length > 0) {
      const knownTypes = COLUMN_TYPES[tableName] || {}
      Object.keys(rows[0]).forEach(key => {
        const value = rows[0][key]
        let type = 'text'

        if (knownTypes[key]) {
          type = knownTypes[key]
        } else if (typeof value === 'boolean') {
          type = 'boolean'
        } else if (typeof value === 'number') {
          type = 'number'
        } else if (value && typeof value === 'object') {
          type = 'json'
        } else if (key.includes('_at') || key.includes('date')) {
          type = 'timestamp'
        } else if (key === 'id' || key.includes('_id')) {
          type = 'uuid'
        }

        columns.push({ name: key, type })
      })
    }

    return NextResponse.json({
      success: true,
      rows: rows || [],
      columns,
      total: count || 0,
      limit,
      offset
    })
  } catch (error) {
    console.error('Error in GET /api/admin/database/table:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
