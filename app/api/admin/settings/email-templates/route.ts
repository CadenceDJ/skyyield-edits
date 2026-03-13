// app/api/admin/settings/email-templates/route.ts
// UPDATED: Now uses notification_templates table instead of email_templates

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Fetch all notification templates
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: templates, error } = await supabase
      .from('notification_templates')
      .select('*')
      .order('category', { ascending: true })
      .order('name', { ascending: true })

    if (error) {
      console.error('GET notification templates error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Map to format expected by frontend
    const mappedTemplates = (templates || []).map(t => ({
      id: t.id,
      notification_key: t.notification_key,
      name: t.name,
      description: t.description,
      category: t.category,
      trigger_event: t.trigger_action || t.notification_key,
      trigger_action: t.trigger_action,
      trigger_type: t.trigger_type,
      trigger_stage: t.trigger_stage,
      // Channels
      email_enabled: t.email_enabled,
      sms_enabled: t.sms_enabled,
      push_enabled: t.push_enabled,
      in_app_enabled: t.in_app_enabled,
      // Email content
      email_subject: t.email_subject,
      email_body: t.email_body,
      email_cta_text: t.email_cta_text,
      email_cta_url: t.email_cta_url,
      email_cta_type: t.email_cta_type,
      // SMS content
      sms_body: t.sms_body,
      // Push content
      push_title: t.push_title,
      push_body: t.push_body,
      push_icon: t.push_icon,
      push_url: t.push_url,
      // In-app content
      in_app_title: t.in_app_title,
      in_app_body: t.in_app_body,
      in_app_icon: t.in_app_icon,
      in_app_action_url: t.in_app_action_url,
      // Task settings
      creates_task: t.creates_task,
      task_title: t.task_title,
      task_severity: t.task_severity,
      task_due_days: t.task_due_days,
      // Other
      recipients: t.recipients,
      reminder_days: t.reminder_days,
      escalation_day: t.escalation_day,
      escalation_team_code: t.escalation_team_code,
      is_active: t.is_active,
      is_system: t.is_system,
      created_at: t.created_at,
      updated_at: t.updated_at,
      // Legacy field mappings for backwards compatibility
      subject: t.email_subject,
      body_text: t.email_body,
      body: t.email_body,
      enabled: t.is_active,
      cta_text: t.email_cta_text,
      cta_url: t.email_cta_url,
      cta_type: t.email_cta_type,
    }))

    return NextResponse.json({ templates: mappedTemplates })
  } catch (error: any) {
    console.error('GET /api/admin/settings/email-templates error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Create new notification template
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()

    // Generate notification_key from name if not provided
    const notificationKey = body.notification_key ||
      body.trigger_event ||
      body.name?.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') ||
      `CUSTOM_${Date.now()}`

    const insertData = {
      notification_key: notificationKey,
      name: body.name,
      description: body.description || null,
      category: body.category || 'general',
      notification_type: body.notification_type || 'transactional',
      partner_type: body.partner_type || 'all',
      trigger_type: body.trigger_type || (body.trigger_event ? 'action' : 'manual'),
      trigger_action: body.trigger_event || body.trigger_action || null,
      trigger_stage: body.trigger_stage || null,
      // Channels
      email_enabled: body.email_enabled ?? true,
      sms_enabled: body.sms_enabled ?? false,
      push_enabled: body.push_enabled ?? false,
      in_app_enabled: body.in_app_enabled ?? false,
      // Recipients
      recipients: body.recipients || { type: 'partner' },
      // Email content
      email_subject: body.subject || body.email_subject || '',
      email_body: body.body_text || body.body || body.email_body || '',
      email_cta_text: body.cta_text || body.email_cta_text || null,
      email_cta_url: body.cta_url || body.email_cta_url || null,
      email_cta_type: body.cta_type || body.email_cta_type || null,
      // SMS content
      sms_body: body.sms_body || null,
      // Push content
      push_title: body.push_title || null,
      push_body: body.push_body || null,
      push_icon: body.push_icon || null,
      push_url: body.push_url || null,
      // In-app content
      in_app_title: body.in_app_title || null,
      in_app_body: body.in_app_body || null,
      in_app_icon: body.in_app_icon || null,
      in_app_action_url: body.in_app_action_url || null,
      // Task settings
      creates_task: body.creates_task ?? false,
      task_title: body.task_title || null,
      task_severity: body.task_severity || 'medium',
      task_due_days: body.task_due_days || null,
      // Other
      reminder_days: body.reminder_days || null,
      escalation_day: body.escalation_day || null,
      escalation_team_code: body.escalation_team_code || null,
      is_active: body.is_active ?? body.enabled ?? true,
      is_system: false,
    }

    const { data, error } = await supabase
      .from('notification_templates')
      .insert(insertData)
      .select()
      .single()

    if (error) {
      console.error('POST notification template error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ template: data })
  } catch (error: any) {
    console.error('POST /api/admin/settings/email-templates error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PUT - Update existing notification template
export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { id } = body

    if (!id) {
      return NextResponse.json({ error: 'Template ID required' }, { status: 400 })
    }

    // Build update object
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }

    // Basic fields
    if (body.name !== undefined) updates.name = body.name
    if (body.description !== undefined) updates.description = body.description
    if (body.category !== undefined) updates.category = body.category
    if (body.notification_key !== undefined) updates.notification_key = body.notification_key

    // Trigger fields
    if (body.trigger_type !== undefined) updates.trigger_type = body.trigger_type
    if (body.trigger_event !== undefined) updates.trigger_action = body.trigger_event
    if (body.trigger_action !== undefined) updates.trigger_action = body.trigger_action
    if (body.trigger_stage !== undefined) updates.trigger_stage = body.trigger_stage

    // Channel toggles
    if (body.email_enabled !== undefined) updates.email_enabled = body.email_enabled
    if (body.sms_enabled !== undefined) updates.sms_enabled = body.sms_enabled
    if (body.push_enabled !== undefined) updates.push_enabled = body.push_enabled
    if (body.in_app_enabled !== undefined) updates.in_app_enabled = body.in_app_enabled

    // Email content (support both old and new field names)
    if (body.subject !== undefined) updates.email_subject = body.subject
    if (body.email_subject !== undefined) updates.email_subject = body.email_subject
    if (body.body_text !== undefined) updates.email_body = body.body_text
    if (body.body !== undefined) updates.email_body = body.body
    if (body.email_body !== undefined) updates.email_body = body.email_body
    if (body.cta_text !== undefined) updates.email_cta_text = body.cta_text
    if (body.email_cta_text !== undefined) updates.email_cta_text = body.email_cta_text
    if (body.cta_url !== undefined) updates.email_cta_url = body.cta_url
    if (body.email_cta_url !== undefined) updates.email_cta_url = body.email_cta_url
    if (body.cta_type !== undefined) updates.email_cta_type = body.cta_type
    if (body.email_cta_type !== undefined) updates.email_cta_type = body.email_cta_type

    // SMS content
    if (body.sms_body !== undefined) updates.sms_body = body.sms_body

    // Push content
    if (body.push_title !== undefined) updates.push_title = body.push_title
    if (body.push_body !== undefined) updates.push_body = body.push_body
    if (body.push_icon !== undefined) updates.push_icon = body.push_icon
    if (body.push_url !== undefined) updates.push_url = body.push_url

    // In-app content
    if (body.in_app_title !== undefined) updates.in_app_title = body.in_app_title
    if (body.in_app_body !== undefined) updates.in_app_body = body.in_app_body
    if (body.in_app_icon !== undefined) updates.in_app_icon = body.in_app_icon
    if (body.in_app_action_url !== undefined) updates.in_app_action_url = body.in_app_action_url

    // Task settings
    if (body.creates_task !== undefined) updates.creates_task = body.creates_task
    if (body.task_title !== undefined) updates.task_title = body.task_title
    if (body.task_severity !== undefined) updates.task_severity = body.task_severity
    if (body.task_due_days !== undefined) updates.task_due_days = body.task_due_days

    // Other
    if (body.recipients !== undefined) updates.recipients = body.recipients
    if (body.reminder_days !== undefined) updates.reminder_days = body.reminder_days
    if (body.escalation_day !== undefined) updates.escalation_day = body.escalation_day
    if (body.escalation_team_code !== undefined) updates.escalation_team_code = body.escalation_team_code

    // Status (support both field names)
    if (body.is_active !== undefined) updates.is_active = body.is_active
    if (body.enabled !== undefined) updates.is_active = body.enabled

    const { data, error } = await supabase
      .from('notification_templates')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('PUT notification template error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ template: data })
  } catch (error: any) {
    console.error('PUT /api/admin/settings/email-templates error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// DELETE - Remove notification template
export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Template ID required' }, { status: 400 })
    }

    // Check if system template
    const { data: template } = await supabase
      .from('notification_templates')
      .select('is_system, notification_key')
      .eq('id', id)
      .single()

    if (template?.is_system) {
      return NextResponse.json({ error: 'Cannot delete system templates' }, { status: 403 })
    }

    const { error } = await supabase
      .from('notification_templates')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('DELETE notification template error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('DELETE /api/admin/settings/email-templates error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
