// app/api/cron/reminders/route.ts
// Cron job to process reminder notifications based on partner state
// Run daily via Vercel cron or external scheduler

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendNotification } from '@/lib/notifications'
import { generateTrolleyWidgetUrl } from '@/lib/trolley/widget'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Verify cron secret for security
const CRON_SECRET = process.env.CRON_SECRET
const CRON_KEY = 'cron_reminders'

// Helper: Update cron job status in system_settings
async function updateCronStatus(status: 'success' | 'failed', error?: string) {
  const { data: existing } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', CRON_KEY)
    .single()

  const currentSetting = existing?.value || {}

  await supabase
    .from('system_settings')
    .upsert({
      key: CRON_KEY,
      value: {
        ...currentSetting,
        last_run_at: new Date().toISOString(),
        last_status: status,
        last_error: error || null
      },
      updated_at: new Date().toISOString()
    }, {
      onConflict: 'key'
    })
}

export async function GET(request: NextRequest) {
  // Verify cron secret if configured
  if (CRON_SECRET) {
    const authHeader = request.headers.get('authorization')
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  // Check if cron is enabled in system_settings
  const { data: cronSetting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', CRON_KEY)
    .single()

  if (cronSetting?.value?.enabled === false) {
    return NextResponse.json({
      success: true,
      message: 'Reminders cron is disabled',
      skipped: true
    })
  }

  try {
    const results: Array<{ template: string; partner: string; type: string }> = []

    // Process payment setup reminders
    const paymentResults = await processPaymentSetupReminders()
    results.push(...paymentResults)

    // Process portal creation reminders
    const portalResults = await processPortalCreationReminders()
    results.push(...portalResults)

    // Process Trolley setup reminders
    const trolleyResults = await processTrolleySetupReminders()
    results.push(...trolleyResults)

    // Process escalations (partners who haven't completed actions after final reminder)
    const escalationResults = await processEscalations()
    results.push(...escalationResults)

    // Update cron status to success
    await updateCronStatus('success')

    return NextResponse.json({
      success: true,
      processed: results.length,
      results,
      timestamp: new Date().toISOString()
    })
  } catch (error: any) {
    console.error('Reminder cron error:', error)

    // Update cron status to failed
    await updateCronStatus('failed', error.message)

    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// Also support POST for flexibility with cron providers
export async function POST(request: NextRequest) {
  return GET(request)
}

/**
 * Process payment setup reminders for partners without Trolley setup
 */
async function processPaymentSetupReminders() {
  const results: Array<{ template: string; partner: string; type: string }> = []

  // Get templates with payment setup reminders
  const { data: templates } = await supabase
    .from('notification_templates')
    .select('*')
    .not('reminder_days', 'is', null)
    .eq('is_active', true)
    .ilike('notification_key', '%TROLLEY%')

  for (const template of templates || []) {
    const tableName = getCategoryTable(template.category)
    if (!tableName) continue

    // Find partners needing payment reminders
    for (let i = 0; i < (template.reminder_days?.length || 0); i++) {
      const reminderDay = template.reminder_days[i]
      const targetDate = new Date()
      targetDate.setDate(targetDate.getDate() - reminderDay)
      const dateStr = targetDate.toISOString().split('T')[0]

      // Query partners where:
      // - Agreement signed X days ago (matching reminder_day)
      // - Trolley status is not complete
      // - Haven't already received this reminder number
      const { data: partners } = await supabase
        .from(tableName)
        .select('id, contact_name, contact_full_name, full_name, company_name, contact_email, email, work_email, agreement_signed_at, contract_signed_at')
        .or('trolley_status.is.null,trolley_status.neq.complete')
        .gte('agreement_signed_at', `${dateStr}T00:00:00`)
        .lt('agreement_signed_at', `${dateStr}T23:59:59`)

      for (const partner of partners || []) {
        // Check if this reminder was already sent
        const { data: existingLog } = await supabase
          .from('notification_log')
          .select('id')
          .eq('notification_key', template.notification_key)
          .eq('entity_id', partner.id)
          .eq('reminder_number', i + 1)
          .single()

        if (existingLog) continue // Already sent this reminder

        const name = partner.contact_name || partner.contact_full_name || partner.full_name || partner.company_name
        const email = partner.contact_email || partner.email || partner.work_email

        try {
          await sendNotification(
            template.notification_key,
            template.category,
            partner.id,
            {
              partner_name: name,
              company_name: partner.company_name || name,
              email: email,
              trolley_widget_url: generateTrolleyWidgetUrl(template.category, partner.id),
            },
            { isReminder: true, reminderNumber: i + 1 }
          )
          results.push({ template: template.notification_key, partner: partner.id, type: 'payment_reminder' })
        } catch (err) {
          console.error(`Failed to send payment reminder to ${partner.id}:`, err)
        }
      }
    }
  }

  return results
}

/**
 * Process portal creation reminders for partners without portal accounts
 */
async function processPortalCreationReminders() {
  const results: Array<{ template: string; partner: string; type: string }> = []

  // Get templates for portal creation reminders
  const { data: templates } = await supabase
    .from('notification_templates')
    .select('*')
    .not('reminder_days', 'is', null)
    .eq('is_active', true)
    .ilike('notification_key', '%PORTAL%')

  for (const template of templates || []) {
    const tableName = getCategoryTable(template.category)
    if (!tableName) continue

    for (let i = 0; i < (template.reminder_days?.length || 0); i++) {
      const reminderDay = template.reminder_days[i]
      const targetDate = new Date()
      targetDate.setDate(targetDate.getDate() - reminderDay)
      const dateStr = targetDate.toISOString().split('T')[0]

      // Query partners without portal accounts
      const { data: partners } = await supabase
        .from(tableName)
        .select('id, contact_name, contact_full_name, full_name, company_name, contact_email, email, work_email, agreement_signed_at, contract_signed_at')
        .or('portal_account_created.is.null,portal_account_created.eq.false')
        .gte('agreement_signed_at', `${dateStr}T00:00:00`)
        .lt('agreement_signed_at', `${dateStr}T23:59:59`)

      for (const partner of partners || []) {
        // Check if this reminder was already sent
        const { data: existingLog } = await supabase
          .from('notification_log')
          .select('id')
          .eq('notification_key', template.notification_key)
          .eq('entity_id', partner.id)
          .eq('reminder_number', i + 1)
          .single()

        if (existingLog) continue

        const name = partner.contact_name || partner.contact_full_name || partner.full_name || partner.company_name
        const email = partner.contact_email || partner.email || partner.work_email

        // Get or create portal invite URL
        const portalUrl = await getOrCreatePortalInviteUrl(template.category, partner.id, email, name)

        try {
          await sendNotification(
            template.notification_key,
            template.category,
            partner.id,
            {
              partner_name: name,
              company_name: partner.company_name || name,
              email: email,
              portal_signup_url: portalUrl,
            },
            { isReminder: true, reminderNumber: i + 1 }
          )
          results.push({ template: template.notification_key, partner: partner.id, type: 'portal_reminder' })
        } catch (err) {
          console.error(`Failed to send portal reminder to ${partner.id}:`, err)
        }
      }
    }
  }

  return results
}

/**
 * Process Trolley setup reminders from trolley_setup_requests table
 */
async function processTrolleySetupReminders() {
  const results: Array<{ template: string; partner: string; type: string }> = []

  // Find pending Trolley setup requests that need reminders
  const { data: requests } = await supabase
    .from('trolley_setup_requests')
    .select('*')
    .eq('status', 'pending')
    .lt('expires_at', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()) // Expiring within 7 days

  for (const req of requests || []) {
    const daysSinceCreated = Math.floor((Date.now() - new Date(req.created_at).getTime()) / (1000 * 60 * 60 * 24))

    // Send reminders at day 3 and day 7
    const reminderDays = [3, 7]
    const reminderNumber = reminderDays.findIndex(d => d === daysSinceCreated) + 1

    if (reminderNumber > 0) {
      // Check if already sent
      const { data: existingLog } = await supabase
        .from('notification_log')
        .select('id')
        .eq('notification_key', `${getCategoryPrefix(req.partner_type)}_TROLLEY_REMINDER`)
        .eq('entity_id', req.partner_id)
        .eq('reminder_number', reminderNumber)
        .single()

      if (existingLog) continue

      const notificationKey = `${getCategoryPrefix(req.partner_type)}_TROLLEY_REMINDER`

      try {
        await sendNotification(
          notificationKey,
          req.partner_type,
          req.partner_id,
          {
            email: req.email,
            trolley_widget_url: `${process.env.NEXT_PUBLIC_APP_URL}/payment-setup?token=${req.token}`,
          },
          { isReminder: true, reminderNumber }
        )
        results.push({ template: notificationKey, partner: req.partner_id, type: 'trolley_reminder' })
      } catch (err) {
        console.error(`Failed to send Trolley reminder to ${req.partner_id}:`, err)
      }
    }
  }

  return results
}

/**
 * Process escalations for partners who haven't completed required actions
 */
async function processEscalations() {
  const results: Array<{ template: string; partner: string; type: string }> = []

  // Get templates with escalation configured
  const { data: templates } = await supabase
    .from('notification_templates')
    .select('*')
    .not('escalation_day', 'is', null)
    .eq('is_active', true)

  for (const template of templates || []) {
    const tableName = getCategoryTable(template.category)
    if (!tableName) continue

    const escalationDate = new Date()
    escalationDate.setDate(escalationDate.getDate() - template.escalation_day)
    const dateStr = escalationDate.toISOString().split('T')[0]

    // Find partners needing escalation based on trigger_action
    let partners: any[] = []

    if (template.trigger_action === 'payment_setup_needed') {
      const { data } = await supabase
        .from(tableName)
        .select('id, contact_name, company_name, contact_email')
        .or('trolley_status.is.null,trolley_status.neq.complete')
        .lte('agreement_signed_at', `${dateStr}T23:59:59`)

      partners = data || []
    } else if (template.trigger_action === 'portal_not_created') {
      const { data } = await supabase
        .from(tableName)
        .select('id, contact_name, company_name, contact_email')
        .or('portal_account_created.is.null,portal_account_created.eq.false')
        .lte('agreement_signed_at', `${dateStr}T23:59:59`)

      partners = data || []
    }

    for (const partner of partners) {
      // Check if escalation already created
      const { data: existingTask } = await supabase
        .from('admin_tasks')
        .select('id')
        .eq('partner_id', partner.id)
        .ilike('title', '%escalation%')
        .single()

      if (existingTask) continue

      // Create escalation task for admin
      await supabase.from('admin_tasks').insert({
        title: `Escalation: ${partner.company_name || partner.contact_name} - Action Required`,
        description: `Partner has not completed required action after ${template.escalation_day} days`,
        severity: 'high',
        partner_id: partner.id,
        partner_type: template.category,
        team_code: template.escalation_team_code || 'ADMIN',
        status: 'pending',
        source: 'reminder_cron',
        created_at: new Date().toISOString()
      })

      results.push({ template: template.notification_key, partner: partner.id, type: 'escalation' })
    }
  }

  return results
}

// Helper functions

function getCategoryTable(category: string): string | null {
  const tableMap: Record<string, string> = {
    location_partner: 'location_partners',
    referral_partner: 'referral_partners',
    relationship_partner: 'relationship_partners',
    channel_partner: 'channel_partners',
    contractor: 'contractors',
    employee: 'employees'
  }
  return tableMap[category] || null
}

function getCategoryPrefix(category: string): string {
  const prefixMap: Record<string, string> = {
    location_partner: 'LP',
    referral_partner: 'RP',
    relationship_partner: 'REL',
    channel_partner: 'CP',
    contractor: 'CON',
    employee: 'EMP'
  }
  return prefixMap[category] || 'GEN'
}

async function getOrCreatePortalInviteUrl(
  partnerType: string,
  partnerId: string,
  email: string,
  name: string
): Promise<string> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'

  // Check for existing pending invite
  const { data: existing } = await supabase
    .from('portal_invites')
    .select('token')
    .eq('partner_type', partnerType)
    .eq('partner_id', partnerId)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .single()

  if (existing) {
    return `${baseUrl}/invite/${existing.token}`
  }

  // Create new invite
  const { randomBytes } = await import('crypto')
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days

  await supabase.from('portal_invites').insert({
    token,
    partner_type: partnerType,
    partner_id: partnerId,
    email,
    name,
    expires_at: expiresAt.toISOString(),
    status: 'pending',
    created_at: new Date().toISOString()
  })

  return `${baseUrl}/invite/${token}`
}
