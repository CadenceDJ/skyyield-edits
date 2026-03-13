// =============================================================================
// app/api/admin/settings/alerts/route.ts
// Alert Settings API - Manage alert configurations
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendTestAlert, processTemplate } from '@/lib/alerts'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// =============================================================================
// GET - Retrieve alert settings and logs
// =============================================================================
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const alertType = searchParams.get('alertType')
    const category = searchParams.get('category')
    const logsOnly = searchParams.get('logs') === 'true'
    const logLimit = parseInt(searchParams.get('logLimit') || '50')

    // If requesting logs only
    if (logsOnly) {
      let query = supabase
        .from('alert_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(logLimit)

      if (alertType) {
        query = query.eq('alert_type', alertType)
      }

      const { data: logs, error } = await query

      if (error) {
        console.error('Get alert logs error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        logs: logs || [],
      })
    }

    // Get alert settings
    let settingsQuery = supabase
      .from('alert_settings')
      .select('*')
      .order('category', { ascending: true })
      .order('display_name', { ascending: true })

    if (alertType) {
      settingsQuery = settingsQuery.eq('alert_type', alertType)
    }

    if (category) {
      settingsQuery = settingsQuery.eq('category', category)
    }

    const { data: settings, error: settingsError } = await settingsQuery

    if (settingsError) {
      console.error('Get alert settings error:', settingsError)
      return NextResponse.json({ error: settingsError.message }, { status: 500 })
    }

    // Get recent logs summary (count per alert type in last 24h)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { data: recentLogs } = await supabase
      .from('alert_logs')
      .select('alert_type, status')
      .gte('created_at', twentyFourHoursAgo)

    // Count logs by type and status
    const logSummary: Record<string, { sent: number; failed: number }> = {}
    for (const log of (recentLogs || [])) {
      if (!logSummary[log.alert_type]) {
        logSummary[log.alert_type] = { sent: 0, failed: 0 }
      }
      if (log.status === 'sent' || log.status === 'delivered') {
        logSummary[log.alert_type].sent++
      } else if (log.status === 'failed') {
        logSummary[log.alert_type].failed++
      }
    }

    // Get available categories
    const categories = [...new Set((settings || []).map(s => s.category))].sort()

    return NextResponse.json({
      success: true,
      settings: settings || [],
      categories,
      logSummary,
    })
  } catch (error) {
    console.error('GET /api/admin/settings/alerts error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// =============================================================================
// PUT - Update alert settings
// =============================================================================
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      id,
      alertType,
      enabled,
      channel,
      recipients,
      admin_emails,
      admin_phones,
      email_subject_template,
      email_body_template,
      sms_template,
      rate_limit_minutes,
      updatedBy,
    } = body

    if (!id && !alertType) {
      return NextResponse.json({ error: 'id or alertType required' }, { status: 400 })
    }

    // Build update object
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (enabled !== undefined) updateData.enabled = enabled
    if (channel) updateData.channel = channel
    if (recipients) updateData.recipients = recipients
    if (admin_emails !== undefined) updateData.admin_emails = admin_emails
    if (admin_phones !== undefined) updateData.admin_phones = admin_phones
    if (email_subject_template !== undefined) updateData.email_subject_template = email_subject_template
    if (email_body_template !== undefined) updateData.email_body_template = email_body_template
    if (sms_template !== undefined) updateData.sms_template = sms_template
    if (rate_limit_minutes !== undefined) updateData.rate_limit_minutes = rate_limit_minutes
    if (updatedBy) updateData.updated_by = updatedBy

    let query = supabase.from('alert_settings').update(updateData)

    if (id) {
      query = query.eq('id', id)
    } else {
      query = query.eq('alert_type', alertType)
    }

    const { data, error } = await query.select().single()

    if (error) {
      console.error('Update alert settings error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      setting: data,
    })
  } catch (error) {
    console.error('PUT /api/admin/settings/alerts error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// =============================================================================
// POST - Create custom alert or send test
// =============================================================================
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action } = body

    // Send test alert
    if (action === 'test') {
      const { alertType, testEmail, testPhone } = body

      if (!alertType) {
        return NextResponse.json({ error: 'alertType required' }, { status: 400 })
      }

      if (!testEmail && !testPhone) {
        return NextResponse.json({ error: 'testEmail or testPhone required' }, { status: 400 })
      }

      const results = await sendTestAlert(alertType, testEmail, testPhone)

      return NextResponse.json({
        success: results.some(r => r.success),
        results,
      })
    }

    // Preview template
    if (action === 'preview') {
      const { template, context } = body

      if (!template) {
        return NextResponse.json({ error: 'template required' }, { status: 400 })
      }

      const preview = processTemplate(template, context || {})

      return NextResponse.json({
        success: true,
        preview,
      })
    }

    // Create custom alert type
    if (action === 'create') {
      const {
        alert_type,
        display_name,
        description,
        category,
        channel,
        recipients,
        email_subject_template,
        email_body_template,
        sms_template,
        available_variables,
        createdBy,
      } = body

      if (!alert_type || !display_name) {
        return NextResponse.json({ error: 'alert_type and display_name required' }, { status: 400 })
      }

      const { data, error } = await supabase
        .from('alert_settings')
        .insert({
          alert_type,
          display_name,
          description: description || '',
          category: category || 'custom',
          enabled: true,
          channel: channel || 'email',
          recipients: recipients || 'admin',
          email_subject_template: email_subject_template || '',
          email_body_template: email_body_template || '',
          sms_template: sms_template || '',
          available_variables: available_variables || [],
          created_by: createdBy,
        })
        .select()
        .single()

      if (error) {
        console.error('Create alert error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        setting: data,
      })
    }

    // Bulk enable/disable
    if (action === 'bulk_update') {
      const { alertTypes, enabled } = body

      if (!alertTypes || !Array.isArray(alertTypes)) {
        return NextResponse.json({ error: 'alertTypes array required' }, { status: 400 })
      }

      const { error } = await supabase
        .from('alert_settings')
        .update({ enabled, updated_at: new Date().toISOString() })
        .in('alert_type', alertTypes)

      if (error) {
        console.error('Bulk update error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('POST /api/admin/settings/alerts error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// =============================================================================
// DELETE - Delete custom alert type or clear logs
// =============================================================================
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const alertType = searchParams.get('alertType')
    const clearLogs = searchParams.get('clearLogs') === 'true'
    const olderThanDays = parseInt(searchParams.get('olderThanDays') || '30')

    // Clear old logs
    if (clearLogs) {
      const cutoffDate = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000).toISOString()

      const { error } = await supabase
        .from('alert_logs')
        .delete()
        .lt('created_at', cutoffDate)

      if (error) {
        console.error('Clear logs error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({ success: true, message: `Cleared logs older than ${olderThanDays} days` })
    }

    // Delete custom alert type
    if (alertType) {
      // Only allow deleting custom alerts
      const { data: setting } = await supabase
        .from('alert_settings')
        .select('category')
        .eq('alert_type', alertType)
        .single()

      if (setting?.category !== 'custom') {
        return NextResponse.json({ error: 'Can only delete custom alert types' }, { status: 400 })
      }

      const { error } = await supabase
        .from('alert_settings')
        .delete()
        .eq('alert_type', alertType)

      if (error) {
        console.error('Delete alert error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'alertType or clearLogs required' }, { status: 400 })
  } catch (error) {
    console.error('DELETE /api/admin/settings/alerts error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
