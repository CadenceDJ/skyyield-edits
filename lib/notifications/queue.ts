// lib/notifications/queue.ts

import { getSupabaseAdmin } from '@/lib/supabase/client'

export async function queueNotification(
  key: string,
  entityType: string,
  entityId: string,
  data: Record<string, any>,
  scheduledFor: Date,
  reminderNumber?: number
): Promise<{ success: boolean; queueId?: string }> {
  try {
    const supabase = getSupabaseAdmin()

    const { data: template } = await supabase
      .from('notification_templates')
      .select('id')
      .eq('notification_key', key)
      .single()

    const { data: queue, error } = await supabase
      .from('notification_queue')
      .insert({
        template_id: template?.id,
        notification_key: key,
        entity_type: entityType,
        entity_id: entityId,
        template_data: data,
        scheduled_for: scheduledFor.toISOString(),
        reminder_number: reminderNumber || 1,
        status: 'pending'
      })
      .select('id')
      .single()

    return { success: !error, queueId: queue?.id }
  } catch {
    return { success: false }
  }
}

export async function cancelQueuedNotifications(
  entityType: string,
  entityId: string,
  options?: { keys?: string[]; cancelledBy?: string; reason?: string }
): Promise<{ cancelled: number }> {
  try {
    const supabase = getSupabaseAdmin()

    let query = supabase
      .from('notification_queue')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        cancelled_by: options?.cancelledBy,
        cancel_reason: options?.reason
      })
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .eq('status', 'pending')

    if (options?.keys?.length) {
      query = query.in('notification_key', options.keys)
    }

    const { data } = await query.select('id')
    return { cancelled: data?.length || 0 }
  } catch {
    return { cancelled: 0 }
  }
}

export async function processQueue(): Promise<{ processed: number; errors: number }> {
  const { sendNotification } = await import('./index')

  try {
    const supabase = getSupabaseAdmin()

    const { data: pending } = await supabase
      .from('notification_queue')
      .select('*')
      .eq('status', 'pending')
      .lte('scheduled_for', new Date().toISOString())
      .limit(100)

    let processed = 0
    let errors = 0

    for (const item of pending || []) {
      try {
        await supabase
          .from('notification_queue')
          .update({ status: 'processing' })
          .eq('id', item.id)

        const result = await sendNotification(
          item.notification_key,
          item.entity_type,
          item.entity_id,
          item.template_data || {},
          { isReminder: true, reminderNumber: item.reminder_number }
        )

        await supabase
          .from('notification_queue')
          .update({
            status: result.success ? 'sent' : 'failed',
            processed_at: new Date().toISOString(),
            error: result.error
          })
          .eq('id', item.id)

        if (result.success) processed++
        else errors++
      } catch (err: any) {
        await supabase
          .from('notification_queue')
          .update({ status: 'failed', processed_at: new Date().toISOString(), error: err.message })
          .eq('id', item.id)
        errors++
      }
    }

    return { processed, errors }
  } catch {
    return { processed: 0, errors: 0 }
  }
}

export async function scheduleReminders(
  template: { notification_key: string; reminder_days?: number[] },
  entityType: string,
  entityId: string,
  data: Record<string, any>
): Promise<{ scheduled: number }> {
  if (!template.reminder_days?.length) return { scheduled: 0 }

  let scheduled = 0
  for (let i = 0; i < template.reminder_days.length; i++) {
    const days = template.reminder_days[i]
    const scheduledFor = new Date()
    scheduledFor.setDate(scheduledFor.getDate() + days)
    scheduledFor.setHours(9, 0, 0, 0)

    const result = await queueNotification(
      template.notification_key,
      entityType,
      entityId,
      { ...data, is_reminder: true },
      scheduledFor,
      i + 1
    )
    if (result.success) scheduled++
  }

  return { scheduled }
}
