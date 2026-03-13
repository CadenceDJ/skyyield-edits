// app/api/cron/automations/route.ts
// Cron job to:
// 1. Process delayed automation actions from automation_queue
// 2. Evaluate and run schedule-triggered automations
// Run every 5 minutes via Vercel cron

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { processAutomationQueue, runAutomations } from '@/lib/automations'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const CRON_SECRET = process.env.CRON_SECRET
const CRON_KEY = 'cron_automations'

// Helper: Update cron job status in system_settings
async function updateCronStatus(status: 'success' | 'failed', error?: string, stats?: Record<string, any>) {
  try {
    const { data: existing } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', CRON_KEY)
      .single()

    const currentSetting = existing?.value || {}

    await supabase.from('system_settings').upsert({
      key: CRON_KEY,
      value: {
        ...currentSetting,
        enabled: currentSetting.enabled ?? true,
        schedule: '*/5 * * * *',
        description: 'Process automation queue and run scheduled automations',
        last_run_at: new Date().toISOString(),
        last_status: status,
        last_error: error || null,
        last_stats: stats || null,
        notify_on_failure: true,
      },
    })
  } catch (err) {
    console.error('[Automations Cron] Failed to update status:', err)
  }
}

// Helper: Check if a scheduled automation should run now
function shouldRunScheduledAutomation(triggerConfig: any, lastRunAt: string | null): boolean {
  const now = new Date()
  const { frequency, hour, minute, day_of_month, day_of_week, timezone } = triggerConfig

  // Get current time in the automation's timezone (default Eastern)
  const tz = timezone || 'America/New_York'
  const nowInTz = new Date(now.toLocaleString('en-US', { timeZone: tz }))
  const currentHour = nowInTz.getHours()
  const currentMinute = nowInTz.getMinutes()
  const currentDayOfMonth = nowInTz.getDate()
  const currentDayOfWeek = nowInTz.getDay() // 0=Sunday

  // Check if we already ran today/this period
  if (lastRunAt) {
    const lastRun = new Date(lastRunAt)
    const lastRunInTz = new Date(lastRun.toLocaleString('en-US', { timeZone: tz }))

    if (frequency === 'daily') {
      // Already ran today
      if (lastRunInTz.toDateString() === nowInTz.toDateString()) return false
    } else if (frequency === 'weekly') {
      // Already ran this week (same week number)
      const lastRunWeek = getWeekNumber(lastRunInTz)
      const currentWeek = getWeekNumber(nowInTz)
      if (lastRunWeek === currentWeek && lastRunInTz.getFullYear() === nowInTz.getFullYear()) return false
    } else if (frequency === 'monthly') {
      // Already ran this month
      if (lastRunInTz.getMonth() === nowInTz.getMonth() && lastRunInTz.getFullYear() === nowInTz.getFullYear()) return false
    }
  }

  // Check time window (within 10 minutes of target hour, accounting for 5-min cron interval)
  const targetHour = hour ?? 9
  const targetMinute = minute ?? 0
  if (currentHour !== targetHour) return false
  if (Math.abs(currentMinute - targetMinute) > 10) return false

  // Check day constraints
  if (frequency === 'weekly' && day_of_week !== undefined) {
    // day_of_week: 0=Sunday, 1=Monday, ... 5=Friday
    if (currentDayOfWeek !== day_of_week) return false
  }

  if (frequency === 'monthly' && day_of_month !== undefined) {
    if (currentDayOfMonth !== day_of_month) return false
  }

  return true
}

function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7)
}

export async function GET(request: NextRequest) {
  const startTime = Date.now()

  // Verify cron secret
  const authHeader = request.headers.get('authorization')
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Check if enabled
  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', CRON_KEY)
    .single()

  if (setting?.value?.enabled === false) {
    return NextResponse.json({ message: 'Automations cron is disabled', skipped: true })
  }

  const results = {
    queueProcessed: 0,
    scheduledRun: 0,
    scheduledSkipped: 0,
    errors: [] as string[],
  }

  try {
    // ═══════════════════════════════════════════════════════
    // PART 1: Process delayed automation queue
    // ═══════════════════════════════════════════════════════
    try {
      results.queueProcessed = await processAutomationQueue()
      console.log(`[Automations Cron] Processed ${results.queueProcessed} queued actions`)
    } catch (queueError: any) {
      console.error('[Automations Cron] Queue processing error:', queueError)
      results.errors.push(`Queue: ${queueError.message}`)
    }

    // ═══════════════════════════════════════════════════════
    // PART 2: Run scheduled automations
    // ═══════════════════════════════════════════════════════
    try {
      // Get all active scheduled automations
      const { data: scheduledAutomations, error: schedError } = await supabase
        .from('automations')
        .select('*')
        .eq('trigger_type', 'schedule')
        .eq('is_active', true)

      if (schedError) throw schedError

      for (const automation of scheduledAutomations || []) {
        const shouldRun = shouldRunScheduledAutomation(
          automation.trigger_config,
          automation.last_run_at
        )

        if (!shouldRun) {
          results.scheduledSkipped++
          continue
        }

        console.log(`[Automations Cron] Running scheduled automation: ${automation.name}`)

        try {
          // For scheduled automations, we need to determine WHO to run them for
          // Some target all active partners, some target specific conditions
          const conditions = automation.conditions || []

          // Get partners matching conditions
          const partnerTypes = automation.workflow === 'system' || automation.workflow === 'scheduled'
            ? ['location_partner', 'referral_partner', 'channel_partner', 'relationship_partner', 'contractor']
            : [automation.workflow]

          const partnerTableMap: Record<string, { table: string; stageField: string }> = {
            location_partner: { table: 'location_partners', stageField: 'stage' },
            referral_partner: { table: 'referral_partners', stageField: 'pipeline_stage' },
            channel_partner: { table: 'channel_partners', stageField: 'pipeline_stage' },
            relationship_partner: { table: 'relationship_partners', stageField: 'pipeline_stage' },
            contractor: { table: 'contractors', stageField: 'pipeline_stage' },
          }

          let totalPartnersProcessed = 0

          for (const partnerType of partnerTypes) {
            const config = partnerTableMap[partnerType]
            if (!config) continue

            // Build query with conditions
            let query: any = supabase.from(config.table).select('id, company_name, contact_name, contact_email, email, contact_full_name, full_name, ' + config.stageField)

            // Apply conditions
            for (const condition of conditions) {
              if (condition.operator === 'equals') {
                query = query.eq(condition.field, condition.value)
              } else if (condition.operator === 'not_equals') {
                query = query.neq(condition.field, condition.value)
              } else if (condition.operator === 'older_than_days') {
                const cutoff = new Date(Date.now() - condition.value * 24 * 60 * 60 * 1000).toISOString()
                query = query.lt(condition.field, cutoff)
              }
            }

            // Default: only active partners if no status condition specified
            if (!conditions.some((c: any) => c.field === 'status' || c.field === config.stageField)) {
              query = query.eq(config.stageField, 'active')
            }

            const { data: partners } = await query.limit(500)

            for (const partner of partners || []) {
              try {
                await runAutomations(
                  { type: 'schedule', config: automation.trigger_config },
                  {
                    partnerId: partner.id,
                    partnerType,
                    variables: {
                      company_name: partner.company_name || '',
                      contact_name: partner.contact_name || partner.contact_full_name || partner.full_name || '',
                      contact_email: partner.contact_email || partner.email || '',
                      first_name: (partner.contact_name || partner.contact_full_name || partner.full_name || '').split(' ')[0],
                      partner_id: partner.id,
                      partner_type: partnerType,
                      stage: (partner as unknown as Record<string, unknown>)[config.stageField] as string || '',
                    },
                    triggeredBy: `cron:scheduled:${automation.name}`,
                  }
                )
                totalPartnersProcessed++
              } catch (partnerError: any) {
                console.error(`[Automations Cron] Error running ${automation.name} for ${partner.id}:`, partnerError)
              }
            }
          }

          results.scheduledRun++
          console.log(`[Automations Cron] ${automation.name} ran for ${totalPartnersProcessed} partners`)

        } catch (autoError: any) {
          console.error(`[Automations Cron] Error running ${automation.name}:`, autoError)
          results.errors.push(`${automation.name}: ${autoError.message}`)
        }
      }

    } catch (scheduleError: any) {
      console.error('[Automations Cron] Scheduled automations error:', scheduleError)
      results.errors.push(`Scheduled: ${scheduleError.message}`)
    }

    // ═══════════════════════════════════════════════════════
    // Log results
    // ═══════════════════════════════════════════════════════
    const duration = Date.now() - startTime

    await supabase.from('activity_log').insert({
      entity_type: 'system',
      entity_id: null,
      action: 'automations_cron',
      action_category: 'cron',
      description: `Automations cron: ${results.queueProcessed} queued, ${results.scheduledRun} scheduled, ${results.errors.length} errors (${duration}ms)`,
      metadata: { ...results, duration_ms: duration },
    })

    await updateCronStatus(
      results.errors.length === 0 ? 'success' : 'failed',
      results.errors.length > 0 ? results.errors.join('; ') : undefined,
      results
    )

    return NextResponse.json({
      success: true,
      duration_ms: duration,
      ...results,
    })

  } catch (error: any) {
    console.error('[Automations Cron] Fatal error:', error)
    await updateCronStatus('failed', error.message)
    return NextResponse.json({ error: error.message, ...results }, { status: 500 })
  }
}

// Support POST for Vercel Cron
export async function POST(request: NextRequest) {
  return GET(request)
}
