import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Helper function to get category prefix for notification_key
function getCategoryPrefix(category: string): string {
  const prefixes: Record<string, string> = {
    'location_partner': 'LP',
    'referral_partner': 'RP',
    'channel_partner': 'CP',
    'relationship_partner': 'REL',
    'contractor': 'CON',
    'employee': 'EMP',
    'system': 'SYS',
    'general': 'GEN',
  }
  return prefixes[category] || 'GEN'
}

// Generate notification_key from name and category
function generateNotificationKey(name: string, category: string): string {
  const prefix = getCategoryPrefix(category)
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 30)
  return `${prefix}_${slug}`
}

// GET: List all notification templates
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
    const category = searchParams.get('category')
    const channel = searchParams.get('channel')
    const enabled = searchParams.get('enabled')

    let query = supabase
      .from('notification_templates')
      .select('*')
      .order('category', { ascending: true })
      .order('name', { ascending: true })

    if (category) {
      query = query.eq('category', category)
    }
    if (channel) {
      query = query.eq('channel', channel)
    }
    if (enabled !== null && enabled !== undefined) {
      query = query.eq('enabled', enabled === 'true')
    }

    const { data: templates, error } = await query

    if (error) {
      console.error('Error fetching templates:', error)
      return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      templates: templates || [],
      count: templates?.length || 0
    })
  } catch (error) {
    console.error('Error in GET /api/admin/settings/notification-templates:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST: Create new notification template
export async function POST(request: NextRequest) {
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

    const body = await request.json()
    const {
      name,
      category,
      channel = 'in_app',
      notification_key,
      subject,
      body_template,
      variables = [],
      enabled = true,
      is_system = false,
      is_unified = true,
      metadata = {},
      // New unified template fields
      role_types = [],
      role_content = {},
      role_tasks = {},
      sort_order = 999,
      // Channel flags
      email_enabled = false,
      sms_enabled = false,
      push_enabled = false,
      in_app_enabled = true,
      // Content fields
      email_subject,
      email_body,
      sms_body,
      // Task fields
      creates_task = false,
      task_title,
      task_severity = 'normal',
      task_due_days = 0,
      // Trigger fields
      trigger_type = 'manual',
      trigger_action,
      trigger_stage,
      description,
      is_active = true
    } = body

    // Validate required fields
    if (!name || !category) {
      return NextResponse.json(
        { error: 'Name and category are required' },
        { status: 400 }
      )
    }

    // Auto-generate notification_key if not provided
    const finalKey = notification_key || generateNotificationKey(name, category)

    // Check for duplicate notification_key
    const { data: existing } = await supabase
      .from('notification_templates')
      .select('id')
      .eq('notification_key', finalKey)
      .single()

    if (existing) {
      return NextResponse.json(
        { error: 'A template with this notification key already exists' },
        { status: 409 }
      )
    }

    const { data: template, error } = await supabase
      .from('notification_templates')
      .insert({
        name,
        description,
        category,
        channel,
        notification_key: finalKey,
        subject,
        body_template,
        variables,
        enabled,
        is_system,
        is_unified,
        is_active,
        metadata,
        // Unified template fields
        role_types,
        role_content,
        role_tasks,
        sort_order,
        // Channel flags
        email_enabled,
        sms_enabled,
        push_enabled,
        in_app_enabled,
        // Content
        email_subject,
        email_body,
        sms_body,
        // Task
        creates_task,
        task_title,
        task_severity,
        task_due_days,
        // Trigger
        trigger_type,
        trigger_action,
        trigger_stage,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating template:', error)
      return NextResponse.json({ error: 'Failed to create template' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      template
    }, { status: 201 })
  } catch (error) {
    console.error('Error in POST /api/admin/settings/notification-templates:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT: Update notification template
export async function PUT(request: NextRequest) {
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

    const body = await request.json()
    const { id, ...updateData } = body

    if (!id) {
      return NextResponse.json({ error: 'Template ID is required' }, { status: 400 })
    }

    // Check if template exists
    const { data: existing } = await supabase
      .from('notification_templates')
      .select('id, is_system, notification_key')
      .eq('id', id)
      .single()

    if (!existing) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    // If updating notification_key, check for duplicates
    if (updateData.notification_key && updateData.notification_key !== existing.notification_key) {
      const { data: duplicate } = await supabase
        .from('notification_templates')
        .select('id')
        .eq('notification_key', updateData.notification_key)
        .neq('id', id)
        .single()

      if (duplicate) {
        return NextResponse.json(
          { error: 'A template with this notification key already exists' },
          { status: 409 }
        )
      }
    }

    // Prevent changing is_system flag on system templates
    if (existing.is_system && updateData.is_system === false) {
      return NextResponse.json(
        { error: 'Cannot change system status of system templates' },
        { status: 403 }
      )
    }

    // Only include valid database columns to prevent errors
    const validColumns = [
      'notification_key', 'name', 'description', 'category', 'notification_type', 'partner_type',
      'trigger_type', 'trigger_stage', 'trigger_action', 'trigger_integration', 'trigger_webhook_event', 'trigger_schedule', 'trigger_config',
      'email_enabled', 'sms_enabled', 'push_enabled', 'in_app_enabled',
      'recipients', 'admin_recipients',
      'email_subject', 'email_body', 'email_cta_text', 'email_cta_url', 'email_cta_type',
      'sms_body', 'push_title', 'push_body', 'push_icon', 'push_url',
      'in_app_title', 'in_app_body', 'in_app_icon', 'in_app_action_url',
      'reminder_days', 'reminder_enabled', 'reminder_max_count', 'reminder_config',
      'escalation_day', 'escalation_team_code', 'escalation_config',
      'auto_action_day', 'auto_action', 'auto_action_config',
      'blackout_hours', 'is_active', 'is_system',
      'creates_task', 'task_title', 'task_severity', 'task_due_days',
      'task_user_dismissable', 'task_dismiss_after_hours', 'task_auto_expire_days',
      'task_completion_type', 'task_completion_action', 'task_completion_trigger', 'task_completion_stage',
      'task_assignee_type', 'task_config',
      'applies_to_partner_types', 'display_order',
      // New unified template columns
      'role_types', 'role_content', 'role_tasks', 'sort_order', 'is_unified'
    ]

    // JSONB columns that need special handling
    const jsonbColumns = ['role_content', 'role_tasks', 'trigger_config', 'reminder_config', 'escalation_config', 'auto_action_config', 'task_config']

    const cleanData: Record<string, any> = { updated_at: new Date().toISOString() }
    for (const col of validColumns) {
      if (updateData[col] !== undefined) {
        // For JSONB columns, ensure we're storing valid JSON objects
        if (jsonbColumns.includes(col)) {
          // If it's already an object, use as-is; if string, parse it
          const value = updateData[col]
          if (typeof value === 'string') {
            try {
              cleanData[col] = JSON.parse(value)
            } catch {
              cleanData[col] = value
            }
          } else {
            cleanData[col] = value || {}
          }
        } else {
          cleanData[col] = updateData[col]
        }
      }
    }

    const { data: template, error } = await supabase
      .from('notification_templates')
      .update(cleanData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('Error updating template:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      template
    })
  } catch (error) {
    console.error('Error in PUT /api/admin/settings/notification-templates:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE: Delete notification template
export async function DELETE(request: NextRequest) {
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
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Template ID is required' }, { status: 400 })
    }

    // Check if template exists and is not a system template
    const { data: existing } = await supabase
      .from('notification_templates')
      .select('id, is_system, name')
      .eq('id', id)
      .single()

    if (!existing) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    if (existing.is_system) {
      return NextResponse.json(
        { error: `Cannot delete system template "${existing.name}"` },
        { status: 403 }
      )
    }

    const { error } = await supabase
      .from('notification_templates')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('Error deleting template:', error)
      return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Template deleted successfully'
    })
  } catch (error) {
    console.error('Error in DELETE /api/admin/settings/notification-templates:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
