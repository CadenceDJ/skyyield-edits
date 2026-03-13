// lib/notifications/activities.ts

import { getSupabaseAdmin } from '@/lib/supabase/client'
import type { NotificationTemplate, UserActivity } from './types'

export async function createTaskFromNotification(
  template: NotificationTemplate,
  userId: string,
  entityType: string,
  entityId: string,
  notificationLogId?: string,
  referrerId?: string,
  templateData?: Record<string, any>
): Promise<{ id: string } | null> {
  if (!template.creates_task) return null

  try {
    const supabase = getSupabaseAdmin()

    // Check for existing pending task
    const { data: existing } = await supabase
      .from('user_activities')
      .select('id')
      .eq('user_id', userId)
      .eq('notification_key', template.notification_key)
      .eq('entity_id', entityId)
      .eq('status', 'pending')
      .single()

    if (existing) return { id: existing.id }

    const dueDate = template.task_due_days
      ? new Date(Date.now() + template.task_due_days * 24 * 60 * 60 * 1000)
      : null

    // Resolve template variables in task title
    let resolvedTitle = template.task_title || template.name || 'Follow up required'
    if (templateData) {
      const templateVars: Record<string, string> = {
        partner_name: templateData.partner_name || '',
        partner_email: templateData.partner_email || '',
        partner_phone: templateData.partner_phone || '',
        partner_type: templateData.partner_type || '',
        form_url: templateData.form_url || '',
      }
      Object.entries(templateVars).forEach(([key, value]) => {
        resolvedTitle = resolvedTitle.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value)
      })
    }

    const { data, error } = await supabase
      .from('user_activities')
      .insert({
        user_id: userId,
        entity_type: entityType,
        entity_id: entityId,
        activity_type: 'task',
        title: resolvedTitle,
        description: template.description,
        notification_key: template.notification_key,
        notification_log_id: notificationLogId,
        priority: template.task_severity === 'critical' ? 'urgent' : template.task_severity || 'normal',
        severity: template.task_severity || 'normal',
        user_dismissable: template.task_user_dismissable || false,
        dismiss_after_hours: template.task_dismiss_after_hours,
        auto_expire_days: template.task_auto_expire_days,
        completion_type: template.task_completion_type || 'action',
        completion_action: template.task_completion_action, // For webhook auto-completion
        due_date: dueDate?.toISOString(),
        referrer_id: referrerId,
        show_on_dashboard: true,
        status: 'pending'
      })
      .select('id')
      .single()

    if (error) return null
    return { id: data.id }
  } catch {
    return null
  }
}

export async function completeTask(
  taskId: string,
  completedHow: 'action_completed' | 'user_marked' | 'admin_marked' | 'auto_expired',
  completedBy?: string,
  note?: string
): Promise<boolean> {
  try {
    const supabase = getSupabaseAdmin()

    const { data: task } = await supabase
      .from('user_activities')
      .select('created_at')
      .eq('id', taskId)
      .single()

    const timeToComplete = task
      ? Math.round((Date.now() - new Date(task.created_at).getTime()) / (1000 * 60))
      : null

    const { error } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_how: completedHow,
        completed_by: completedBy,
        completion_note: note,
        time_to_complete_minutes: timeToComplete
      })
      .eq('id', taskId)

    return !error
  } catch {
    return false
  }
}

export async function dismissTask(
  taskId: string,
  userId: string,
  isAdmin: boolean = false
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getSupabaseAdmin()

    const { data: task } = await supabase
      .from('user_activities')
      .select('*')
      .eq('id', taskId)
      .single()

    if (!task) return { success: false, error: 'Task not found' }

    if (!isAdmin) {
      if (task.severity === 'critical') {
        return { success: false, error: 'Critical tasks cannot be dismissed' }
      }
      if (!task.user_dismissable) {
        return { success: false, error: 'This task cannot be dismissed' }
      }
      if (task.dismiss_after_hours) {
        const hoursElapsed = (Date.now() - new Date(task.created_at).getTime()) / (1000 * 60 * 60)
        if (hoursElapsed < task.dismiss_after_hours) {
          return { success: false, error: `Cannot dismiss for another ${Math.ceil(task.dismiss_after_hours - hoursElapsed)} hours` }
        }
      }
    }

    const { error } = await supabase
      .from('user_activities')
      .update({
        status: isAdmin ? 'admin_removed' : 'dismissed',
        dismissed_at: new Date().toISOString(),
        dismissed_by: userId,
        admin_removed: isAdmin,
        admin_removed_at: isAdmin ? new Date().toISOString() : null,
        admin_removed_by: isAdmin ? userId : null
      })
      .eq('id', taskId)

    return { success: !error }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function autoCompleteTasks(
  entityType: string,
  entityId: string,
  notificationKey?: string
): Promise<number> {
  try {
    const supabase = getSupabaseAdmin()

    let query = supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_how: 'action_completed'
      })
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .eq('status', 'pending')

    if (notificationKey) {
      query = query.eq('notification_key', notificationKey)
    }

    const { data } = await query.select('id')
    return data?.length || 0
  } catch {
    return 0
  }
}

export async function getUserTasks(
  userId: string,
  options?: { status?: string | string[]; limit?: number }
): Promise<UserActivity[]> {
  try {
    const supabase = getSupabaseAdmin()

    let query = supabase
      .from('user_activities')
      .select('*')
      .eq('user_id', userId)
      .eq('show_on_dashboard', true)
      .order('created_at', { ascending: false })

    if (options?.status) {
      if (Array.isArray(options.status)) {
        query = query.in('status', options.status)
      } else {
        query = query.eq('status', options.status)
      }
    }

    if (options?.limit) query = query.limit(options.limit)

    const { data } = await query
    return data || []
  } catch {
    return []
  }
}

export async function getTaskCounts(userId: string): Promise<{ pending: number; completed: number; overdue: number }> {
  try {
    const supabase = getSupabaseAdmin()

    const { data } = await supabase
      .from('user_activities')
      .select('status, due_date')
      .eq('user_id', userId)
      .eq('is_archived', false)

    const now = new Date()
    let pending = 0, completed = 0, overdue = 0

    for (const task of data || []) {
      if (task.status === 'completed') {
        completed++
      } else if (task.status === 'pending') {
        pending++
        if (task.due_date && new Date(task.due_date) < now) overdue++
      }
    }

    return { pending, completed, overdue }
  } catch {
    return { pending: 0, completed: 0, overdue: 0 }
  }
}

// For Follow-Up Queue - get tasks for referrer's referrals
export async function getReferrerTasks(
  referrerId: string,
  options?: { status?: string; limit?: number }
): Promise<UserActivity[]> {
  try {
    const supabase = getSupabaseAdmin()

    let query = supabase
      .from('user_activities')
      .select('*')
      .eq('referrer_id', referrerId)
      .order('created_at', { ascending: false })

    if (options?.status) query = query.eq('status', options.status)
    if (options?.limit) query = query.limit(options.limit)

    const { data } = await query
    return data || []
  } catch {
    return []
  }
}

/**
 * Complete tasks by completion_action - called by webhooks
 * This allows tasks to be auto-completed when specific actions occur
 * (e.g., document_signed, call_completed, payment_setup_complete)
 */
export async function completeTasksByAction({
  entity_id,
  entity_type,
  completion_action,
  completed_by = 'system'
}: {
  entity_id: string
  entity_type?: string
  completion_action: string
  completed_by?: string
}): Promise<{ completed: number; tasks: { id: string; title: string }[] }> {
  try {
    const supabase = getSupabaseAdmin()

    // Build query to find matching pending tasks
    let query = supabase
      .from('user_activities')
      .select('id, title, created_at')
      .eq('entity_id', entity_id)
      .eq('completion_action', completion_action)
      .eq('status', 'pending')

    if (entity_type) {
      query = query.eq('entity_type', entity_type)
    }

    const { data: tasksToComplete } = await query

    if (!tasksToComplete?.length) {
      console.log(`[Tasks] No pending tasks found for action: ${completion_action}, entity: ${entity_id}`)
      return { completed: 0, tasks: [] }
    }

    const taskIds = tasksToComplete.map(t => t.id)

    // Calculate time to complete for each task
    const now = Date.now()
    const updates = tasksToComplete.map(task => ({
      id: task.id,
      time_to_complete_minutes: Math.round((now - new Date(task.created_at).getTime()) / (1000 * 60))
    }))

    // Update all matching tasks to completed
    const { error } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_how: 'action_completed',
        completed_by: completed_by,
        completion_note: `Auto-completed by ${completion_action} webhook`
      })
      .in('id', taskIds)

    if (error) {
      console.error(`[Tasks] Error completing tasks for action ${completion_action}:`, error)
      return { completed: 0, tasks: [] }
    }

    console.log(`[Tasks] Completed ${tasksToComplete.length} tasks for action: ${completion_action}`)
    return {
      completed: tasksToComplete.length,
      tasks: tasksToComplete.map(t => ({ id: t.id, title: t.title }))
    }
  } catch (err) {
    console.error(`[Tasks] Error in completeTasksByAction:`, err)
    return { completed: 0, tasks: [] }
  }
}

// For Admin Follow-Up Queue - get all tasks with filters
export async function getAllTasks(options?: {
  status?: string
  activityType?: string
  userId?: string
  partnerType?: string
  limit?: number
  offset?: number
}): Promise<{ tasks: UserActivity[]; total: number }> {
  try {
    const supabase = getSupabaseAdmin()

    let query = supabase
      .from('user_activities')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })

    if (options?.status) query = query.eq('status', options.status)
    if (options?.activityType) query = query.eq('activity_type', options.activityType)
    if (options?.userId) query = query.eq('user_id', options.userId)
    if (options?.partnerType) query = query.eq('entity_type', options.partnerType)
    if (options?.limit) query = query.limit(options.limit)
    if (options?.offset) query = query.range(options.offset, options.offset + (options.limit || 20) - 1)

    const { data, count } = await query
    return { tasks: data || [], total: count || 0 }
  } catch {
    return { tasks: [], total: 0 }
  }
}
