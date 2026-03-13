// lib/notifications/index.ts

import { getSupabaseAdmin } from '@/lib/supabase/client'
import { sendEmail } from './email'
import { sendSMS, isInQuietHours, getQuietHoursEnd } from './sms'
import { sendPushNotification } from './push'
import { createInAppNotification } from './in-app'
import { queueNotification, scheduleReminders } from './queue'
import { processTemplate } from './templates'
import { createTaskFromNotification } from './activities'
import { resolveTemplateContent } from './resolveTemplateContent'
import type { NotificationTemplate, NotificationPreferences, SendNotificationOptions, SendNotificationResult } from './types'

// Re-export the template content resolver for external use
export { resolveTemplateContent }

export async function sendNotification(
  key: string,
  entityType: string,
  entityId: string,
  data: Record<string, any>,
  options?: SendNotificationOptions
): Promise<SendNotificationResult> {
  try {
    const supabase = getSupabaseAdmin()

    // 1. Get template
    const { data: template, error: templateError } = await supabase
      .from('notification_templates')
      .select('*')
      .eq('notification_key', key)
      .single()

    if (templateError || !template) {
      return { success: false, error: `Template not found: ${key}`, channels: {} }
    }

    if (!template.is_active) {
      return { success: false, error: 'Template is inactive', channels: {} }
    }

    // 2. Check if this template applies to this partner type (for unified templates)
    if (template.is_unified && template.role_types?.length > 0) {
      if (!template.role_types.includes(entityType)) {
        console.log(`[Notifications] Template ${key} does not apply to ${entityType}`)
        return { success: false, error: `Template does not apply to ${entityType}`, channels: {} }
      }
    }

    // 3. Get recipient
    const recipientUserId = options?.recipientUserId || await getRecipientUserId(entityType, entityId, supabase)
    if (!recipientUserId) {
      return { success: false, error: 'Recipient not found', channels: {} }
    }

    // 4. Get preferences
    let { data: prefs } = await supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', recipientUserId)
      .single()

    if (!prefs) {
      prefs = await createDefaultPreferences(recipientUserId, entityType, entityId, supabase)
    }

    // 5. Process variables and resolve role-specific content
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
    const processedData = {
      ...data,
      portal_url: `${appUrl}/portals/${entityType.replace('_partner', '')}`,
      support_email: process.env.SUPPORT_EMAIL || 'support@skyyield.io',
      support_phone: process.env.SUPPORT_PHONE || '(404) 555-0123',
    }

    // Resolve role-specific content using the unified template system
    const resolved = resolveTemplateContent(template, entityType, processedData)

    const result: SendNotificationResult = { success: true, channels: {} }
    const skip = options?.skipChannels || []

    // 6. Send Email (use resolved content for unified templates)
    if (template.email_enabled && !skip.includes('email') && shouldSendChannel(template, prefs, 'email')) {
      const emailSubject = template.is_unified
        ? resolved.email_subject
        : processTemplate(template.email_subject || '', processedData)
      const emailBody = template.is_unified
        ? resolved.email_body
        : processTemplate(template.email_body || '', processedData)

      result.channels.email = await sendEmail(
        prefs.email,
        emailSubject,
        emailBody,
        { ctaText: template.email_cta_text, ctaUrl: processTemplate(template.email_cta_url || '', processedData) }
      )
    }

    // 7. Send SMS (use resolved content for unified templates)
    if (template.sms_enabled && !skip.includes('sms') && shouldSendChannel(template, prefs, 'sms')) {
      const smsBody = template.is_unified
        ? resolved.sms_body
        : processTemplate(template.sms_body || '', processedData)

      if (smsBody) {
        if (isInQuietHours(prefs)) {
          await queueNotification(key, entityType, entityId, processedData, getQuietHoursEnd(prefs))
          result.channels.sms = { sent: false, queued: true }
        } else {
          result.channels.sms = await sendSMS(prefs.phone!, smsBody)
        }
      }
    }

    // 8. Send Push
    if (template.push_enabled && !skip.includes('push') && shouldSendChannel(template, prefs, 'push')) {
      if (isInQuietHours(prefs)) {
        result.channels.push = { sent: false, error: 'Quiet hours' }
      } else if (prefs.push_subscription) {
        result.channels.push = await sendPushNotification(
          prefs.push_subscription,
          processTemplate(template.push_title || template.name, processedData),
          processTemplate(template.push_body || '', processedData),
          { url: processTemplate(template.push_url || processedData.portal_url, processedData) }
        )
      }
    }

    // 9. Send In-App
    if (template.in_app_enabled && !skip.includes('inApp')) {
      result.channels.inApp = await createInAppNotification(recipientUserId, {
        title: processTemplate(template.in_app_title || template.name, processedData),
        body: processTemplate(template.in_app_body || '', processedData),
        icon: template.in_app_icon,
        actionUrl: processTemplate(template.in_app_action_url || '', processedData),
        notificationKey: key,
        entityType,
        entityId,
        priority: template.notification_type === 'TRANS' ? 'high' : 'normal'
      })
    }

    // 10. Log notification
    const { data: logEntry } = await supabase
      .from('notification_log')
      .insert({
        template_id: template.id,
        notification_key: key,
        recipient_user_id: recipientUserId,
        recipient_email: prefs.email,
        recipient_phone: prefs.phone,
        entity_type: entityType,
        entity_id: entityId,
        email_sent: result.channels.email?.sent || false,
        email_message_id: result.channels.email?.messageId,
        sms_sent: result.channels.sms?.sent || false,
        sms_message_sid: result.channels.sms?.messageSid,
        push_sent: result.channels.push?.sent || false,
        in_app_sent: result.channels.inApp?.sent || false,
        template_data: processedData,
        reminder_number: options?.reminderNumber
      })
      .select('id')
      .single()

    result.logId = logEntry?.id

    // 10b. Log to activity_log
    const channelsSent: string[] = []
    if (result.channels.email?.sent) channelsSent.push('email')
    if (result.channels.sms?.sent) channelsSent.push('sms')
    if (result.channels.push?.sent) channelsSent.push('push')
    if (result.channels.inApp?.sent) channelsSent.push('in_app')

    if (channelsSent.length > 0) {
      try {
        const recipientName = data?.full_name || data?.first_name || data?.email || 'Unknown'

        await supabase.from('activity_log').insert({
          entity_type: entityType,
          entity_id: entityId,
          entity_name: String(recipientName),
          action: 'notification_sent',
          action_category: 'notification',
          description: `${template.name} notification sent via ${channelsSent.join(', ') || 'in-app'}`,
          metadata: {
            notification_key: key,
            template_name: template.name,
            channels: channelsSent,
            email_sent: result.channels.email?.sent || false,
            sms_sent: result.channels.sms?.sent || false,
            recipient_email: prefs.email || '',
            recipient_phone: prefs.phone || '',
            role_specific_content: template.is_unified ? entityType : null,
          }
        })
      } catch (activityLogError) {
        console.error('[Notifications] Error logging to activity_log:', activityLogError)
      }
    }

    // 11. Create task if enabled (use resolved task config for unified templates)
    const shouldCreateTask = template.is_unified
      ? resolved.task_config?.creates_task
      : template.creates_task

    if (!options?.skipTaskCreation && shouldCreateTask) {
      if (template.is_unified && resolved.task_config) {
        // Use resolved task config for unified templates
        const taskResult = await createTaskFromNotification(
          {
            ...template,
            task_title: resolved.task_config.task_title,
            task_severity: resolved.task_config.task_severity,
            task_due_days: resolved.task_config.task_due_days,
            task_assignee_type: resolved.task_config.task_assignee,
            task_completion_action: resolved.task_config.task_completion_action,
          } as NotificationTemplate,
          recipientUserId,
          entityType,
          entityId,
          logEntry?.id,
          data.referrer_id,
          processedData
        )
        result.taskId = taskResult?.id
      } else {
        // Legacy task creation
        const taskResult = await createTaskFromNotification(
          template as NotificationTemplate,
          recipientUserId,
          entityType,
          entityId,
          logEntry?.id,
          data.referrer_id,
          data
        )
        result.taskId = taskResult?.id
      }
    }

    // 11. Clear any tasks this notification is supposed to clear
    if (template.clears_task_key) {
      try {
        // Find and complete tasks created by the cleared notification
        const { data: tasksToComplete, error: findError } = await supabase
          .from('user_activities')
          .select('id, user_id')
          .eq('notification_key', template.clears_task_key)
          .eq('entity_type', entityType)
          .eq('entity_id', entityId)
          .in('status', ['pending', 'in_progress'])

        if (!findError && tasksToComplete && tasksToComplete.length > 0) {
          const taskIds = tasksToComplete.map(t => t.id)

          await supabase
            .from('user_activities')
            .update({
              status: 'completed',
              completed_at: new Date().toISOString(),
              completed_how: 'auto_cleared',
              completion_note: `Cleared by ${template.notification_key}`
            })
            .in('id', taskIds)

          console.log(`[Notifications] Cleared ${taskIds.length} tasks for ${template.clears_task_key}`)
        }
      } catch (clearError) {
        console.error('[Notifications] Error clearing tasks:', clearError)
      }
    }

    // 12. Schedule reminders
    if (!options?.isReminder && template.reminder_days?.length) {
      await scheduleReminders(template, entityType, entityId, processedData)
    }

    result.success = Object.values(result.channels).some(c => c?.sent) || Object.keys(result.channels).length === 0
    return result
  } catch (err: any) {
    return { success: false, error: err.message, channels: {} }
  }
}

function shouldSendChannel(template: any, prefs: NotificationPreferences, channel: 'email' | 'sms' | 'push'): boolean {
  if (channel === 'sms' && (!prefs.sms_consent || !prefs.phone)) return false
  if (channel === 'push' && (!prefs.push_enabled || !prefs.push_subscription)) return false
  if (channel === 'email' && !prefs.email) return false

  const type = template.notification_type
  const prefKey = `${channel}_${type === 'TRANS' ? 'transactional' : type === 'OPS' ? 'operational' : type === 'REM' ? 'reminders' : 'marketing'}`
  return prefs[prefKey as keyof NotificationPreferences] !== false
}

async function getRecipientUserId(entityType: string, entityId: string, supabase: any): Promise<string | null> {
  // Handle location_partner specially - uses array field
  if (entityType === 'location_partner') {
    const { data } = await supabase
      .from('users')
      .select('id')
      .contains('location_partner_ids', [entityId])
      .single()
    return data?.id || null
  }

  const fieldMap: Record<string, string> = {
    referral_partner: 'referral_partner_id',
    channel_partner: 'channel_partner_id',
    relationship_partner: 'relationship_partner_id',
    contractor: 'contractor_id',
    employee: 'employee_id',
    investor: 'investor_id'
  }
  const field = fieldMap[entityType]
  if (!field) return null

  const { data } = await supabase.from('users').select('id').eq(field, entityId).single()
  return data?.id || null
}

/**
 * Get admin recipients based on template configuration
 */
export async function getAdminRecipients(
  template: NotificationTemplate,
  entityType: string,
  entityId: string
): Promise<{ email: string; phone?: string; userId: string; name?: string }[]> {
  const supabase = getSupabaseAdmin()
  const adminRecipients = template.admin_recipients || ['all']

  // Get all admin users
  const { data: allAdmins } = await supabase
    .from('users')
    .select('id, email, phone, first_name, last_name')
    .eq('is_admin', true)

  if (!allAdmins?.length) return []

  // Handle 'all' case
  if (adminRecipients.includes('all')) {
    return allAdmins.map(a => ({
      email: a.email,
      phone: a.phone,
      userId: a.id,
      name: a.first_name ? `${a.first_name} ${a.last_name || ''}`.trim() : undefined
    }))
  }

  // Handle 'assigned' case - get assigned admin from entity
  if (adminRecipients.includes('assigned')) {
    const tableMap: Record<string, string> = {
      location_partner: 'location_partners',
      referral_partner: 'referral_partners',
      channel_partner: 'channel_partners',
      relationship_partner: 'relationship_partners',
      contractor: 'contractors',
      employee: 'employees',
      investor: 'investors'
    }

    const tableName = tableMap[entityType]
    if (tableName) {
      const { data: entity } = await supabase
        .from(tableName)
        .select('assigned_admin_id')
        .eq('id', entityId)
        .single()

      if (entity?.assigned_admin_id) {
        const assigned = allAdmins.find(a => a.id === entity.assigned_admin_id)
        if (assigned) {
          return [{
            email: assigned.email,
            phone: assigned.phone,
            userId: assigned.id,
            name: assigned.first_name ? `${assigned.first_name} ${assigned.last_name || ''}`.trim() : undefined
          }]
        }
      }
    }
    // Fallback to all admins if no assigned
    return allAdmins.map(a => ({
      email: a.email,
      phone: a.phone,
      userId: a.id,
      name: a.first_name ? `${a.first_name} ${a.last_name || ''}`.trim() : undefined
    }))
  }

  // Handle team-based recipients
  const teamCodes = adminRecipients
    .filter((r: string) => r.startsWith('team:'))
    .map((r: string) => r.replace('team:', ''))

  if (teamCodes.length > 0) {
    const { data: teams } = await supabase
      .from('admin_teams')
      .select('member_user_ids')
      .in('team_code', teamCodes)
      .eq('is_active', true)

    const teamMemberIds = teams?.flatMap(t => t.member_user_ids) || []
    return allAdmins
      .filter(a => teamMemberIds.includes(a.id))
      .map(a => ({
        email: a.email,
        phone: a.phone,
        userId: a.id,
        name: a.first_name ? `${a.first_name} ${a.last_name || ''}`.trim() : undefined
      }))
  }

  // Handle specific user IDs
  const specificIds = adminRecipients.filter((r: string) =>
    !r.startsWith('team:') && r !== 'all' && r !== 'assigned'
  )

  if (specificIds.length > 0) {
    return allAdmins
      .filter(a => specificIds.includes(a.id))
      .map(a => ({
        email: a.email,
        phone: a.phone,
        userId: a.id,
        name: a.first_name ? `${a.first_name} ${a.last_name || ''}`.trim() : undefined
      }))
  }

  return []
}

/**
 * Send notification to admin recipients based on template configuration
 */
export async function sendAdminNotification(
  key: string,
  entityType: string,
  entityId: string,
  data: Record<string, any>,
  options?: SendNotificationOptions
): Promise<SendNotificationResult[]> {
  const supabase = getSupabaseAdmin()

  // Get template
  const { data: template, error } = await supabase
    .from('notification_templates')
    .select('*')
    .eq('notification_key', key)
    .single()

  if (error || !template) {
    return [{ success: false, error: `Template not found: ${key}`, channels: {} }]
  }

  // Get admin recipients
  const admins = await getAdminRecipients(template, entityType, entityId)

  if (!admins.length) {
    return [{ success: false, error: 'No admin recipients found', channels: {} }]
  }

  // Send to each admin
  const results: SendNotificationResult[] = []
  for (const admin of admins) {
    const result = await sendNotification(key, entityType, entityId, {
      ...data,
      admin_name: admin.name,
      admin_email: admin.email
    }, {
      ...options,
      recipientUserId: admin.userId
    })
    results.push(result)
  }

  return results
}

async function createDefaultPreferences(userId: string, entityType: string, entityId: string, supabase: any): Promise<NotificationPreferences> {
  const { data: user } = await supabase.from('users').select('email').eq('id', userId).single()

  const defaults = {
    user_id: userId,
    partner_id: entityId,
    partner_type: entityType,
    email: user?.email || '',
    email_transactional: true,
    email_operational: true,
    email_reminders: true,
    email_marketing: false,
    sms_transactional: false,
    sms_operational: false,
    sms_reminders: false,
    sms_marketing: false,
    sms_consent: false,
    push_transactional: true,
    push_operational: true,
    push_reminders: true,
    push_marketing: false,
    push_enabled: false,
    quiet_hours_enabled: false,
    quiet_hours_start: '22:00',
    quiet_hours_end: '08:00',
    quiet_hours_timezone: 'America/New_York'
  }

  const { data } = await supabase.from('notification_preferences').insert(defaults).select().single()
  return (data || defaults) as NotificationPreferences
}

// Re-exports
export { sendEmail } from './email'
export { sendSMS, isInQuietHours, getQuietHoursEnd, isValidPhoneNumber } from './sms'
export { sendPushNotification, getVapidPublicKey, isValidPushSubscription } from './push'
export { createInAppNotification, markAsRead, markAllAsRead, getUnreadCount, getNotifications } from './in-app'
export { queueNotification, cancelQueuedNotifications, processQueue, scheduleReminders } from './queue'
export { processTemplate, getAvailableVariables, extractVariables, formatForTemplate } from './templates'
export { recordConsent, checkConsent, getConsentHistory, SMS_CONSENT_TEXT, MARKETING_CONSENT_TEXT } from './consent'
export { createTaskFromNotification, completeTask, dismissTask, autoCompleteTasks, completeTasksByAction, getUserTasks, getTaskCounts, getReferrerTasks, getAllTasks } from './activities'
export type * from './types'
