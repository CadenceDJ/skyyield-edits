// app/api/admin/settings/crons/route.ts
// Cron Job Settings API - Manage scheduled tasks
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Default cron job configurations
const DEFAULT_CRONS: Record<string, CronSetting> = {
  'cron_calculate_commissions': {
    enabled: true,
    schedule: '0 6 1 * *',
    description: 'Calculate monthly partner commissions on the 1st of each month',
    last_run_at: null,
    last_status: null,
    last_error: null,
    notify_on_failure: true,
    updated_at: new Date().toISOString(),
    updated_by: 'system'
  },
  'cron_trial_check': {
    enabled: true,
    schedule: '0 8 * * *',
    description: 'Check trial status and send expiration reminders daily',
    last_run_at: null,
    last_status: null,
    last_error: null,
    notify_on_failure: true,
    updated_at: new Date().toISOString(),
    updated_by: 'system'
  },
  'cron_reminders': {
    enabled: true,
    schedule: '0 9 * * *',
    description: 'Process payment setup and portal creation reminders daily',
    last_run_at: null,
    last_status: null,
    last_error: null,
    notify_on_failure: true,
    updated_at: new Date().toISOString(),
    updated_by: 'system'
  },
  'cron_automations': {
    enabled: true,
    schedule: '*/5 * * * *',
    description: 'Process automation queue and run scheduled automations every 5 minutes',
    last_run_at: null,
    last_status: null,
    last_error: null,
    notify_on_failure: true,
    updated_at: new Date().toISOString(),
    updated_by: 'system'
  }
}

interface CronSetting {
  enabled: boolean
  schedule: string
  description: string
  last_run_at: string | null
  last_status: 'success' | 'failed' | null
  last_error: string | null
  notify_on_failure: boolean
  updated_at: string
  updated_by: string
}

// Helper: Parse cron expression to human readable
function cronToHumanReadable(cron: string): string {
  const parts = cron.split(' ')
  if (parts.length !== 5) return cron

  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts

  // Monthly on specific day
  if (dayOfMonth !== '*' && month === '*' && dayOfWeek === '*') {
    const day = parseInt(dayOfMonth)
    const suffix = day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'
    return `Monthly on the ${day}${suffix} at ${hour}:${minute.padStart(2, '0')} UTC`
  }

  // Daily
  if (dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
    return `Daily at ${hour}:${minute.padStart(2, '0')} UTC`
  }

  // Weekly
  if (dayOfMonth === '*' && month === '*' && dayOfWeek !== '*') {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    return `Weekly on ${days[parseInt(dayOfWeek)]} at ${hour}:${minute.padStart(2, '0')} UTC`
  }

  return cron
}

// Helper: Calculate next run time from cron expression
function getNextRunTime(cron: string): string | null {
  try {
    const parts = cron.split(' ')
    if (parts.length !== 5) return null

    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts
    const now = new Date()
    const next = new Date(now)

    // Set time
    next.setUTCMinutes(parseInt(minute))
    next.setUTCHours(parseInt(hour))
    next.setUTCSeconds(0)
    next.setUTCMilliseconds(0)

    // Handle monthly
    if (dayOfMonth !== '*') {
      next.setUTCDate(parseInt(dayOfMonth))
      if (next <= now) {
        next.setUTCMonth(next.getUTCMonth() + 1)
      }
    }
    // Handle daily
    else if (dayOfWeek === '*') {
      if (next <= now) {
        next.setUTCDate(next.getUTCDate() + 1)
      }
    }
    // Handle weekly
    else {
      const targetDay = parseInt(dayOfWeek)
      const currentDay = next.getUTCDay()
      let daysUntil = targetDay - currentDay
      if (daysUntil < 0 || (daysUntil === 0 && next <= now)) {
        daysUntil += 7
      }
      next.setUTCDate(next.getUTCDate() + daysUntil)
    }

    return next.toISOString()
  } catch {
    return null
  }
}

// GET - List all cron settings
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin
    const { data: user } = await supabase
      .from('users')
      .select('is_admin, user_roles')
      .eq('clerk_id', userId)
      .single()

    if (!user?.is_admin && !user?.user_roles?.includes('admin')) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 })
    }

    // Fetch all cron settings from system_settings
    const { data: settings, error } = await supabase
      .from('system_settings')
      .select('key, value, updated_at')
      .or(`key.like.cron_%,key.like.%_schedule`)

    if (error) {
      console.error('[Cron Settings] Query error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    // Build cron jobs list with defaults
    const cronJobs: Array<{
      key: string
      name: string
      setting: CronSetting
      humanReadable: string
      nextRun: string | null
    }> = []

    // Start with defaults
    for (const [key, defaultSetting] of Object.entries(DEFAULT_CRONS)) {
      const existing = settings?.find(s => s.key === key)
      const setting = existing?.value || defaultSetting

      cronJobs.push({
        key,
        name: key.replace('cron_', '').replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
        setting: {
          ...defaultSetting,
          ...setting
        },
        humanReadable: cronToHumanReadable(setting.schedule || defaultSetting.schedule),
        nextRun: setting.enabled !== false ? getNextRunTime(setting.schedule || defaultSetting.schedule) : null
      })
    }

    // Add any other schedule settings (like commission_schedule)
    const scheduleSettings = settings?.filter(s => s.key.endsWith('_schedule') && !s.key.startsWith('cron_')) || []
    for (const setting of scheduleSettings) {
      const value = setting.value as any
      if (value && typeof value.dayOfMonth !== 'undefined') {
        // Commission schedule format
        const schedule = `0 ${value.hour || 9} ${value.dayOfMonth || 1} * *`
        cronJobs.push({
          key: setting.key,
          name: setting.key.replace('_schedule', '').replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
          setting: {
            enabled: value.enabled ?? false,
            schedule,
            description: `Commission calculation schedule`,
            last_run_at: value.lastRunAt || null,
            last_status: value.lastStatus || null,
            last_error: value.lastError || null,
            notify_on_failure: value.notifyAdmin ?? true,
            updated_at: value.updatedAt || setting.updated_at,
            updated_by: value.updatedBy || 'system'
          },
          humanReadable: cronToHumanReadable(schedule),
          nextRun: value.enabled ? getNextRunTime(schedule) : null
        })
      }
    }

    return NextResponse.json({
      success: true,
      cronJobs,
      count: cronJobs.length
    })

  } catch (error: any) {
    console.error('[Cron Settings] Error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

// PUT - Update a cron setting
export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin
    const { data: user } = await supabase
      .from('users')
      .select('is_admin, user_roles, full_name, email')
      .eq('clerk_id', userId)
      .single()

    if (!user?.is_admin && !user?.user_roles?.includes('admin')) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { key, enabled, schedule, notify_on_failure, description } = body

    if (!key) {
      return NextResponse.json({ success: false, error: 'Cron key is required' }, { status: 400 })
    }

    // Validate cron expression if provided
    if (schedule) {
      const parts = schedule.split(' ')
      if (parts.length !== 5) {
        return NextResponse.json({
          success: false,
          error: 'Invalid cron expression. Must have 5 parts: minute hour day-of-month month day-of-week'
        }, { status: 400 })
      }
    }

    // Get existing setting
    const { data: existing } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', key)
      .single()

    const currentSetting = existing?.value || DEFAULT_CRONS[key] || {}

    // Build updated setting
    const updatedSetting: CronSetting = {
      ...currentSetting,
      enabled: enabled !== undefined ? enabled : currentSetting.enabled,
      schedule: schedule || currentSetting.schedule,
      description: description || currentSetting.description,
      notify_on_failure: notify_on_failure !== undefined ? notify_on_failure : currentSetting.notify_on_failure,
      updated_at: new Date().toISOString(),
      updated_by: user.full_name || user.email || userId
    }

    // Upsert the setting
    const { error: upsertError } = await supabase
      .from('system_settings')
      .upsert({
        key,
        value: updatedSetting,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'key'
      })

    if (upsertError) {
      console.error('[Cron Settings] Update error:', upsertError)
      return NextResponse.json({ success: false, error: upsertError.message }, { status: 500 })
    }

    // Log activity
    await supabase.from('activity_log').insert({
      entity_type: 'system_settings',
      entity_id: key,
      entity_name: key,
      action: 'cron_setting_updated',
      action_category: 'settings',
      description: `Cron job "${key}" ${enabled ? 'enabled' : 'disabled'}`,
      new_values: updatedSetting,
      old_values: currentSetting,
      metadata: {
        changed_by: user.email,
        schedule_changed: schedule !== currentSetting.schedule
      }
    })

    return NextResponse.json({
      success: true,
      setting: {
        key,
        name: key.replace('cron_', '').replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
        setting: updatedSetting,
        humanReadable: cronToHumanReadable(updatedSetting.schedule),
        nextRun: updatedSetting.enabled ? getNextRunTime(updatedSetting.schedule) : null
      }
    })

  } catch (error: any) {
    console.error('[Cron Settings] Error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

// POST - Manually trigger a cron job (for testing)
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin
    const { data: user } = await supabase
      .from('users')
      .select('is_admin, user_roles, email')
      .eq('clerk_id', userId)
      .single()

    if (!user?.is_admin && !user?.user_roles?.includes('admin')) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { key } = body

    if (!key) {
      return NextResponse.json({ success: false, error: 'Cron key is required' }, { status: 400 })
    }

    // Map cron key to endpoint
    const endpointMap: Record<string, string> = {
      'cron_calculate_commissions': '/api/cron/calculate-commissions',
      'cron_trial_check': '/api/cron/trial-check',
      'cron_reminders': '/api/cron/reminders',
      'cron_automations': '/api/cron/automations',
      'commission_schedule': '/api/cron/commission-calculation'
    }

    const endpoint = endpointMap[key]
    if (!endpoint) {
      return NextResponse.json({ success: false, error: 'Unknown cron job' }, { status: 400 })
    }

    // Log the manual trigger
    await supabase.from('activity_log').insert({
      entity_type: 'system_settings',
      entity_id: key,
      entity_name: key,
      action: 'cron_manual_trigger',
      action_category: 'settings',
      description: `Cron job "${key}" manually triggered`,
      metadata: {
        triggered_by: user.email
      }
    })

    // Call the cron endpoint
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const response = await fetch(`${baseUrl}${endpoint}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${process.env.CRON_SECRET || ''}`
      }
    })

    const result = await response.json()

    // Update last run status
    const { data: existing } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', key)
      .single()

    const currentSetting = existing?.value || DEFAULT_CRONS[key] || {}

    await supabase
      .from('system_settings')
      .upsert({
        key,
        value: {
          ...currentSetting,
          last_run_at: new Date().toISOString(),
          last_status: response.ok ? 'success' : 'failed',
          last_error: response.ok ? null : (result.error || 'Unknown error')
        },
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'key'
      })

    return NextResponse.json({
      success: response.ok,
      result,
      message: response.ok ? 'Cron job executed successfully' : 'Cron job failed'
    })

  } catch (error: any) {
    console.error('[Cron Settings] Manual trigger error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
