import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// CSV escape function - handles commas, quotes, and newlines
function escapeCSV(value: any): string {
  if (value === null || value === undefined) {
    return ''
  }

  // Convert arrays and objects to JSON strings
  if (typeof value === 'object') {
    value = JSON.stringify(value)
  }

  // Convert to string
  const str = String(value)

  // Check if escaping is needed
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    // Escape double quotes by doubling them
    return `"${str.replace(/"/g, '""')}"`
  }

  return str
}

// All columns to export
const EXPORT_COLUMNS = [
  'id',
  'notification_key',
  'name',
  'description',
  'category',
  'notification_type',
  // Trigger settings
  'trigger_type',
  'trigger_stage',
  'trigger_action',
  'blackout_hours',
  // Channel flags
  'email_enabled',
  'sms_enabled',
  'push_enabled',
  'in_app_enabled',
  // Email content
  'email_subject',
  'email_body',
  'email_cta_text',
  'email_cta_url',
  // SMS content
  'sms_body',
  // Push content
  'push_title',
  'push_body',
  // In-App content
  'in_app_title',
  'in_app_body',
  'in_app_action_url',
  // Reminder settings
  'reminder_days',
  'escalation_day',
  'escalation_team_code',
  'auto_action_day',
  'auto_action',
  // Task settings
  'creates_task',
  'task_title',
  'task_severity',
  'task_due_days',
  'task_completion_type',
  'task_user_dismissable',
  'task_dismiss_after_hours',
  'task_auto_expire_days',
  // Status
  'is_active',
  'is_system',
  // Timestamps
  'created_at',
  'updated_at',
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

    // Fetch all templates
    const { data: templates, error } = await supabase
      .from('notification_templates')
      .select('*')
      .order('category', { ascending: true })
      .order('name', { ascending: true })

    if (error) {
      console.error('Error fetching templates:', error)
      return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 })
    }

    // Build CSV
    const headerRow = EXPORT_COLUMNS.join(',')

    const dataRows = (templates || []).map(template => {
      return EXPORT_COLUMNS.map(col => escapeCSV(template[col])).join(',')
    })

    const csv = [headerRow, ...dataRows].join('\n')

    // Return as downloadable file
    const timestamp = new Date().toISOString().split('T')[0]
    const filename = `notification_templates_export_${timestamp}.csv`

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    console.error('Error in GET /api/admin/settings/notification-templates/export:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
