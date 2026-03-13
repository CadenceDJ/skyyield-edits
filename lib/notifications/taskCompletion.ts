// lib/notifications/taskCompletion.ts

import { getSupabaseAdmin } from '@/lib/supabase/client'
import { autoCompleteTasks } from './activities'

interface CompletionEvent {
  type: 'stage_change' | 'webhook' | 'notification' | 'action'
  value: string
  entityType: string
  entityId: string
}

/**
 * Check all pending tasks and complete those whose trigger matches this event
 */
export async function processTaskCompletions(event: CompletionEvent): Promise<number> {
  const supabase = getSupabaseAdmin()

  // Find templates with matching completion triggers
  const { data: templates } = await supabase
    .from('notification_templates')
    .select('notification_key, task_completion_trigger')
    .eq('creates_task', true)
    .not('task_completion_trigger', 'is', null)

  if (!templates?.length) return 0

  let completedCount = 0

  for (const template of templates) {
    const trigger = template.task_completion_trigger
    if (!trigger) continue

    // Parse trigger (format: "type:value1,value2")
    const [triggerType, triggerValues] = trigger.split(':')
    const values = triggerValues?.split(',').map((v: string) => v.trim()) || []

    // Check if this event matches the trigger
    if (triggerType === event.type && values.includes(event.value)) {
      try {
        const count = await autoCompleteTasks(
          event.entityType,
          event.entityId,
          template.notification_key
        )
        completedCount += count
        console.log(`[TaskCompletion] Completed ${count} tasks for ${template.notification_key} on ${event.type}:${event.value}`)
      } catch (err) {
        console.error(`[TaskCompletion] Failed to complete tasks for ${template.notification_key}:`, err)
      }
    }
  }

  return completedCount
}

/**
 * Call this from stage change handlers
 */
export async function onStageChange(
  entityType: string,
  entityId: string,
  newStage: string
): Promise<void> {
  await processTaskCompletions({
    type: 'stage_change',
    value: newStage,
    entityType,
    entityId
  })
}

/**
 * Call this from webhook handlers
 */
export async function onWebhookEvent(
  entityType: string,
  entityId: string,
  webhookEvent: string
): Promise<void> {
  await processTaskCompletions({
    type: 'webhook',
    value: webhookEvent,
    entityType,
    entityId
  })
}

/**
 * Call this when a notification is sent (to complete tasks that trigger on other notifications)
 */
export async function onNotificationSent(
  entityType: string,
  entityId: string,
  notificationKey: string
): Promise<void> {
  await processTaskCompletions({
    type: 'notification',
    value: notificationKey,
    entityType,
    entityId
  })
}

/**
 * Call this when a user performs an action
 */
export async function onUserAction(
  entityType: string,
  entityId: string,
  action: string
): Promise<void> {
  await processTaskCompletions({
    type: 'action',
    value: action,
    entityType,
    entityId
  })
}
