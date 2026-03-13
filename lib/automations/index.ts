// lib/automations/index.ts
// Core automation engine for SkyYield partner workflows

import { getSupabaseAdmin } from '@/lib/supabase/client'
import { sendNotification } from '@/lib/notifications'
import { processTemplate } from '@/lib/notifications/templates'

// ============================================================
// TYPES
// ============================================================

export interface AutomationTrigger {
  type: 'manual' | 'form_submitted' | 'stage_change' | 'webhook' | 'schedule' | 'task_completed'
  source?: string  // docuseal, calendly, trolley, clerk, stripe, internal
  event?: string   // form.completed, invitee.created, recipient.active, etc
  config?: Record<string, any>
}

export interface AutomationContext {
  partnerId: string
  partnerType: string
  variables: Record<string, any>
  triggeredBy?: string
}

export interface ActionResult {
  type: string
  success: boolean
  order: number
  data?: Record<string, any>
  error?: string
}

export interface AutomationResult {
  automationId: string
  automationName: string
  success: boolean
  actionsExecuted: ActionResult[]
  error?: string
  logId?: string
}

interface Automation {
  id: string
  name: string
  description: string | null
  workflow: string
  trigger_type: string
  trigger_config: Record<string, any>
  conditions: Condition[]
  actions: Action[]
  sort_order: number
  is_active: boolean
  current_version?: number
}

interface Condition {
  field: string
  operator: string
  value: any
}

interface Action {
  type: string
  order: number
  template_key?: string
  title?: string
  assignee?: string
  due_days?: number
  severity?: string
  auto_complete_trigger?: string
  completion_trigger?: string
  to_stage?: string
  field?: string
  value?: string
  url?: string
  payload?: Record<string, any>
  delay_hours?: number
  delay_minutes?: number
  delay_days?: number
}

// ============================================================
// PARTNER TABLE MAPPING
// ============================================================

const tableMap: Record<string, { table: string; stageField: string }> = {
  location_partner: { table: 'location_partners', stageField: 'stage' },
  referral_partner: { table: 'referral_partners', stageField: 'pipeline_stage' },
  channel_partner: { table: 'channel_partners', stageField: 'pipeline_stage' },
  relationship_partner: { table: 'relationship_partners', stageField: 'pipeline_stage' },
  contractor: { table: 'contractors', stageField: 'pipeline_stage' },
  employee: { table: 'employees', stageField: 'pipeline_stage' }
}

// ============================================================
// MAIN EXPORT: runAutomations
// ============================================================

export async function runAutomations(
  trigger: AutomationTrigger,
  context: AutomationContext
): Promise<AutomationResult[]> {
  const supabase = getSupabaseAdmin()
  const results: AutomationResult[] = []

  try {
    console.log(`[Automations] Running automations for trigger: ${trigger.type}`, {
      source: trigger.source,
      event: trigger.event,
      partnerType: context.partnerType,
      partnerId: context.partnerId
    })

    // Query active automations matching trigger type
    const { data: automations, error } = await supabase
      .from('automations')
      .select('*')
      .eq('trigger_type', trigger.type)
      .eq('is_active', true)
      .in('workflow', [context.partnerType, 'system', 'scheduled'])
      .order('sort_order', { ascending: true })

    if (error) {
      console.error('[Automations] Error querying automations:', error)
      return results
    }

    if (!automations || automations.length === 0) {
      console.log('[Automations] No matching automations found')
      return results
    }

    console.log(`[Automations] Found ${automations.length} potential automations`)

    // Filter by trigger config
    const matchingAutomations = automations.filter((automation: Automation) => {
      return matchesTriggerConfig(automation, trigger)
    })

    console.log(`[Automations] ${matchingAutomations.length} automations match trigger config`)

    // Run each matching automation
    for (const automation of matchingAutomations) {
      // Check conditions
      if (!checkConditions(automation.conditions || [], context)) {
        console.log(`[Automations] Conditions not met for: ${automation.name}`)
        continue
      }

      const result = await runSingleAutomation(automation, trigger, context)
      results.push(result)
    }

    console.log(`[Automations] Completed ${results.length} automations`)
    return results

  } catch (err) {
    console.error('[Automations] Unexpected error:', err)
    return results
  }
}

// ============================================================
// TRIGGER CONFIG MATCHING
// ============================================================

function matchesTriggerConfig(automation: Automation, trigger: AutomationTrigger): boolean {
  const config = automation.trigger_config || {}

  switch (trigger.type) {
    case 'webhook':
      // Match source and event
      if (config.source && config.source !== trigger.source) return false
      if (config.event && config.event !== trigger.event) return false
      // Match optional link_type for Calendly
      if (config.link_type && trigger.config?.link_type !== config.link_type) return false
      return true

    case 'stage_change':
      // Match to_stage
      if (config.to_stage && config.to_stage !== trigger.config?.to_stage) return false
      return true

    case 'form_submitted':
      // Match form_id
      if (config.form_id && config.form_id !== trigger.config?.form_id) return false
      return true

    case 'manual':
      // Match action
      if (config.action && config.action !== trigger.config?.action) return false
      return true

    case 'task_completed':
      // Match task_key or completion_trigger
      if (config.task_key && config.task_key !== trigger.config?.task_key) return false
      return true

    case 'schedule':
      // Schedule automations are triggered by cron, always match
      return true

    default:
      return true
  }
}

// ============================================================
// CONDITION CHECKING
// ============================================================

function checkConditions(conditions: Condition[], context: AutomationContext): boolean {
  if (!conditions || conditions.length === 0) return true

  // ALL conditions must be met (AND logic)
  for (const condition of conditions) {
    const { field, operator, value: conditionValue } = condition
    const actualValue = context.variables[field]

    let passed = true

    switch (operator) {
      case 'equals':
        passed = String(actualValue || '').toLowerCase() === String(conditionValue || '').toLowerCase()
        break

      case 'not_equals':
        passed = String(actualValue || '').toLowerCase() !== String(conditionValue || '').toLowerCase()
        break

      case 'contains':
        passed = String(actualValue || '').toLowerCase().includes(String(conditionValue || '').toLowerCase())
        break

      case 'not_contains':
        passed = !String(actualValue || '').toLowerCase().includes(String(conditionValue || '').toLowerCase())
        break

      case 'starts_with':
        passed = String(actualValue || '').toLowerCase().startsWith(String(conditionValue || '').toLowerCase())
        break

      case 'ends_with':
        passed = String(actualValue || '').toLowerCase().endsWith(String(conditionValue || '').toLowerCase())
        break

      case 'is_empty':
        passed = !actualValue || actualValue === '' || actualValue === null || actualValue === undefined
        break

      case 'is_not_empty':
        passed = !!actualValue && actualValue !== '' && actualValue !== null
        break

      case 'greater_than':
        passed = Number(actualValue) > Number(conditionValue)
        break

      case 'less_than':
        passed = Number(actualValue) < Number(conditionValue)
        break

      case 'greater_or_equal':
        passed = Number(actualValue) >= Number(conditionValue)
        break

      case 'less_or_equal':
        passed = Number(actualValue) <= Number(conditionValue)
        break

      case 'in':
      case 'in_list':
        // Support both array and comma-separated string
        if (Array.isArray(conditionValue)) {
          passed = conditionValue.map(v => String(v).toLowerCase()).includes(String(actualValue || '').toLowerCase())
        } else {
          const list = String(conditionValue).split(',').map(v => v.trim().toLowerCase())
          passed = list.includes(String(actualValue || '').toLowerCase())
        }
        break

      case 'not_in':
      case 'not_in_list':
        if (Array.isArray(conditionValue)) {
          passed = !conditionValue.map(v => String(v).toLowerCase()).includes(String(actualValue || '').toLowerCase())
        } else {
          const excludeList = String(conditionValue).split(',').map(v => v.trim().toLowerCase())
          passed = !excludeList.includes(String(actualValue || '').toLowerCase())
        }
        break

      case 'older_than_days':
        if (!actualValue) {
          passed = false
        } else {
          const cutoff = Date.now() - Number(conditionValue) * 24 * 60 * 60 * 1000
          passed = new Date(actualValue).getTime() < cutoff
        }
        break

      case 'newer_than_days':
        if (!actualValue) {
          passed = false
        } else {
          const recentCutoff = Date.now() - Number(conditionValue) * 24 * 60 * 60 * 1000
          passed = new Date(actualValue).getTime() > recentCutoff
        }
        break

      case 'is_true':
        passed = actualValue === true || actualValue === 'true' || actualValue === 1
        break

      case 'is_false':
        passed = actualValue === false || actualValue === 'false' || actualValue === 0 || !actualValue
        break

      default:
        console.warn(`[Automations] Unknown condition operator: ${operator}`)
        passed = true // Unknown operator — don't block
    }

    if (!passed) {
      console.log(`[Automations] Condition failed: ${field} ${operator} ${conditionValue} (actual: ${actualValue})`)
      return false
    }
  }

  return true
}

// ============================================================
// RUN SINGLE AUTOMATION
// ============================================================

async function runSingleAutomation(
  automation: Automation,
  trigger: AutomationTrigger,
  context: AutomationContext
): Promise<AutomationResult> {
  const supabase = getSupabaseAdmin()
  const startTime = Date.now()
  const actionsExecuted: ActionResult[] = []
  let logId: string | undefined

  try {
    console.log(`[Automations] Running automation: ${automation.name}`)

    // Create log entry
    const { data: logEntry, error: logError } = await supabase
      .from('automation_log')
      .insert({
        automation_id: automation.id,
        automation_name: automation.name,
        automation_version: automation.current_version || 1,
        partner_id: context.partnerId,
        partner_type: context.partnerType,
        trigger_type: trigger.type,
        trigger_data: { source: trigger.source, event: trigger.event, config: trigger.config },
        status: 'running',
        triggered_by: context.triggeredBy || 'system'
      })
      .select('id')
      .single()

    if (logError) {
      console.error('[Automations] Error creating log entry:', logError)
    } else {
      logId = logEntry.id
    }

    // Sort actions by order
    const sortedActions = [...(automation.actions || [])].sort((a, b) => (a.order || 0) - (b.order || 0))

    // Execute each action
    for (const action of sortedActions) {
      // Check for delay action
      if (action.delay_hours || action.delay_minutes || action.delay_days) {
        // Queue remaining actions
        const currentOrder = action.order || 0
        await queueRemainingActions(automation, currentOrder, context, logId, sortedActions)

        actionsExecuted.push({
          type: 'delay',
          success: true,
          order: currentOrder,
          data: {
            queued: true,
            delay_hours: action.delay_hours,
            delay_minutes: action.delay_minutes,
            delay_days: action.delay_days
          }
        })
        break
      }

      const result = await executeAction(action, context, logId)
      actionsExecuted.push(result)

      // If action failed and it's critical, we might want to stop
      // For now, continue with other actions
    }

    // Update automation stats
    await supabase
      .from('automations')
      .update({
        run_count: (automation as any).run_count + 1,
        last_run_at: new Date().toISOString(),
        last_error: null
      })
      .eq('id', automation.id)

    // Update log entry
    const duration = Date.now() - startTime
    const allSuccess = actionsExecuted.every(a => a.success)
    const anySuccess = actionsExecuted.some(a => a.success)

    if (logId) {
      await supabase
        .from('automation_log')
        .update({
          status: allSuccess ? 'success' : anySuccess ? 'partial' : 'failed',
          actions_executed: actionsExecuted,
          actions_count: actionsExecuted.length,
          completed_at: new Date().toISOString(),
          duration_ms: duration
        })
        .eq('id', logId)
    }

    // Also log to activity_log for unified timeline
    try {
      const successCount = actionsExecuted.filter(a => a.success).length
      const totalActions = actionsExecuted.length

      await supabase.from('activity_log').insert({
        entity_type: context.partnerType,
        entity_id: context.partnerId,
        entity_name: context.variables?.company_name || context.variables?.contact_name || '',
        action: 'automation_executed',
        action_category: 'automation',
        description: `Automation "${automation.name}" executed (${successCount}/${totalActions} actions successful)`,
        metadata: {
          automation_id: automation.id,
          automation_name: automation.name,
          trigger_type: trigger.type,
          trigger_source: trigger.source || '',
          trigger_event: trigger.event || '',
          actions_executed: actionsExecuted.map(a => ({
            type: a.type,
            success: a.success,
            error: a.error || null,
          })),
          status: allSuccess ? 'success' : anySuccess ? 'partial' : 'failed',
          duration_ms: duration,
          automation_action: true, // Flag for filtering
        },
      })
    } catch (activityLogError) {
      console.error('[Automations] Failed to insert activity_log:', activityLogError)
      // Don't fail — activity log is supplementary
    }

    console.log(`[Automations] Completed ${automation.name} in ${duration}ms - ${actionsExecuted.length} actions`)

    return {
      automationId: automation.id,
      automationName: automation.name,
      success: allSuccess,
      actionsExecuted,
      logId
    }

  } catch (err) {
    const error = err instanceof Error ? err.message : 'Unknown error'
    console.error(`[Automations] Error running ${automation.name}:`, err)

    // Update automation with error
    await supabase
      .from('automations')
      .update({ last_error: error })
      .eq('id', automation.id)

    // Update log entry
    if (logId) {
      await supabase
        .from('automation_log')
        .update({
          status: 'failed',
          error_message: error,
          actions_executed: actionsExecuted,
          actions_count: actionsExecuted.length,
          completed_at: new Date().toISOString(),
          duration_ms: Date.now() - startTime
        })
        .eq('id', logId)
    }

    // Send failure alert to admin
    try {
      await sendNotification('AUTOMATION_FAILURE_ALERT', 'system', context.partnerId || 'system', {
        automation_name: automation.name,
        workflow: automation.workflow,
        partner_name: context.variables?.company_name || context.variables?.contact_name || context.variables?.full_name || 'Unknown',
        error_message: String(err),
        timestamp: new Date().toISOString(),
      })
    } catch (alertErr) {
      console.error('[Automations] Failed to send failure alert:', alertErr)
    }

    return {
      automationId: automation.id,
      automationName: automation.name,
      success: false,
      actionsExecuted,
      error,
      logId
    }
  }
}

// ============================================================
// EXECUTE ACTION
// ============================================================

async function executeAction(
  action: Action,
  context: AutomationContext,
  logId?: string
): Promise<ActionResult> {
  const supabase = getSupabaseAdmin()
  const order = action.order || 0

  try {
    switch (action.type) {
      // --------------------------------------------------------
      // SEND NOTIFICATION
      // --------------------------------------------------------
      case 'send_notification': {
        if (!action.template_key) {
          return { type: 'send_notification', success: false, order, error: 'No template_key' }
        }

        const result = await sendNotification(
          action.template_key,
          context.partnerType,
          context.partnerId,
          context.variables,
          { skipTaskCreation: true }
        )

        // Track reminder counts when sending reminder notifications
        if (result.success) {
          const isReminder = action.template_key.toUpperCase().includes('REMINDER') ||
                             action.template_key.toUpperCase().includes('FOLLOW_UP') ||
                             action.template_key.toUpperCase().includes('FOLLOWUP')

          if (isReminder) {
            const partnerConfig = tableMap[context.partnerType]
            if (partnerConfig) {
              // Get current reminder count and increment
              const { data: partner } = await supabase
                .from(partnerConfig.table)
                .select('form_reminder_count')
                .eq('id', context.partnerId)
                .single()

              const currentCount = partner?.form_reminder_count || 0

              await supabase
                .from(partnerConfig.table)
                .update({
                  form_reminder_count: currentCount + 1,
                  updated_at: new Date().toISOString()
                })
                .eq('id', context.partnerId)

              console.log(`[Automations] Incremented reminder count for ${context.partnerId}: ${currentCount + 1}`)
            }
          }
        }

        return {
          type: 'send_notification',
          success: result.success,
          order,
          data: { templateKey: action.template_key, channels: result.channels },
          error: result.error
        }
      }

      // --------------------------------------------------------
      // CREATE TASK
      // --------------------------------------------------------
      case 'create_task': {
        const title = action.title ? processTemplate(action.title, context.variables) : 'New Task'
        const dueDate = action.due_days
          ? new Date(Date.now() + action.due_days * 24 * 60 * 60 * 1000).toISOString()
          : null

        // Get assignee user_id
        let userId: string | null = null
        if (action.assignee === 'partner' || action.assignee === 'user') {
          // Get user linked to partner
          const partnerConfig = tableMap[context.partnerType]
          if (partnerConfig) {
            const { data: partner } = await supabase
              .from(partnerConfig.table)
              .select('user_id')
              .eq('id', context.partnerId)
              .single()
            userId = partner?.user_id || null
          }
        } else {
          // Default to admin - get first admin user
          const { data: adminUser } = await supabase
            .from('users')
            .select('id')
            .eq('role', 'admin')
            .limit(1)
            .single()
          userId = adminUser?.id || null
        }

        const { data: task, error } = await supabase
          .from('user_activities')
          .insert({
            user_id: userId,
            entity_type: context.partnerType,
            entity_id: context.partnerId,
            activity_type: 'task',
            title,
            status: 'pending',
            priority: 'normal',
            severity: action.severity || 'normal',
            due_date: dueDate,
            user_dismissable: false,
            notification_key: action.auto_complete_trigger,
            completion_action: action.auto_complete_trigger,
            show_on_dashboard: true
          })
          .select('id')
          .single()

        if (error) {
          return { type: 'create_task', success: false, order, error: error.message }
        }

        return {
          type: 'create_task',
          success: true,
          order,
          data: { taskId: task.id, title, dueDate, assignee: action.assignee }
        }
      }

      // --------------------------------------------------------
      // COMPLETE TASK
      // --------------------------------------------------------
      case 'complete_task': {
        const trigger = action.completion_trigger
        if (!trigger) {
          return { type: 'complete_task', success: false, order, error: 'No completion_trigger' }
        }

        const { data: tasks, error } = await supabase
          .from('user_activities')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            completed_how: 'automation',
            completed_by: 'system'
          })
          .eq('entity_id', context.partnerId)
          .in('status', ['pending', 'in_progress'])
          .or(`notification_key.eq.${trigger},completion_action.eq.${trigger}`)
          .select('id')

        if (error) {
          return { type: 'complete_task', success: false, order, error: error.message }
        }

        return {
          type: 'complete_task',
          success: true,
          order,
          data: { completed: tasks?.length || 0, trigger }
        }
      }

      // --------------------------------------------------------
      // ADVANCE STAGE
      // --------------------------------------------------------
      case 'advance_stage': {
        const toStage = action.to_stage
        if (!toStage) {
          return { type: 'advance_stage', success: false, order, error: 'No to_stage' }
        }

        const partnerConfig = tableMap[context.partnerType]
        if (!partnerConfig) {
          return { type: 'advance_stage', success: false, order, error: `Unknown partner type: ${context.partnerType}` }
        }

        // Get current stage
        const { data: partner } = await supabase
          .from(partnerConfig.table)
          .select(partnerConfig.stageField)
          .eq('id', context.partnerId)
          .single()

        const previousStage = (partner as unknown as Record<string, unknown>)?.[partnerConfig.stageField]

        // Update stage
        const { error } = await supabase
          .from(partnerConfig.table)
          .update({
            [partnerConfig.stageField]: toStage,
            stage_entered_at: new Date().toISOString()
          })
          .eq('id', context.partnerId)

        if (error) {
          return { type: 'advance_stage', success: false, order, error: error.message }
        }

        // Log stage change
        await supabase.from('activity_log').insert({
          entity_type: context.partnerType,
          entity_id: context.partnerId,
          action: 'stage_change',
          details: { from_stage: previousStage, to_stage: toStage },
          performed_by: 'automation'
        })

        return {
          type: 'advance_stage',
          success: true,
          order,
          data: { toStage, previousStage }
        }
      }

      // --------------------------------------------------------
      // UPDATE FIELD
      // --------------------------------------------------------
      case 'update_field': {
        const field = action.field
        const value = action.value ? processTemplate(action.value, context.variables) : null

        if (!field) {
          return { type: 'update_field', success: false, order, error: 'No field specified' }
        }

        const partnerConfig = tableMap[context.partnerType]
        if (!partnerConfig) {
          return { type: 'update_field', success: false, order, error: `Unknown partner type: ${context.partnerType}` }
        }

        const { error } = await supabase
          .from(partnerConfig.table)
          .update({ [field]: value })
          .eq('id', context.partnerId)

        if (error) {
          return { type: 'update_field', success: false, order, error: error.message }
        }

        return {
          type: 'update_field',
          success: true,
          order,
          data: { field, value }
        }
      }

      // --------------------------------------------------------
      // SEND WEBHOOK
      // --------------------------------------------------------
      case 'send_webhook': {
        if (!action.url) {
          return { type: 'send_webhook', success: false, order, error: 'No URL' }
        }

        const payload = {
          partner_id: context.partnerId,
          partner_type: context.partnerType,
          timestamp: new Date().toISOString(),
          variables: context.variables,
          ...(action.payload || {})
        }

        const response = await fetch(action.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })

        return {
          type: 'send_webhook',
          success: response.ok,
          order,
          data: { url: action.url, status: response.status }
        }
      }

      // --------------------------------------------------------
      // UPDATE PARTNER (for system automations)
      // --------------------------------------------------------
      case 'update_partner': {
        const partnerConfig = tableMap[context.partnerType]
        if (!partnerConfig) {
          return { type: 'update_partner', success: false, order, error: `Unknown partner type: ${context.partnerType}` }
        }

        const field = action.field
        const value = action.value ? processTemplate(action.value, context.variables) : null

        if (!field) {
          return { type: 'update_partner', success: false, order, error: 'No field' }
        }

        const { error } = await supabase
          .from(partnerConfig.table)
          .update({ [field]: value })
          .eq('id', context.partnerId)

        if (error) {
          return { type: 'update_partner', success: false, order, error: error.message }
        }

        return {
          type: 'update_partner',
          success: true,
          order,
          data: { field, value }
        }
      }

      // --------------------------------------------------------
      // UNKNOWN ACTION
      // --------------------------------------------------------
      default:
        console.warn(`[Automations] Unknown action type: ${action.type}`)
        return { type: action.type, success: false, order, error: `Unknown action type: ${action.type}` }
    }

  } catch (err) {
    const error = err instanceof Error ? err.message : 'Unknown error'
    console.error(`[Automations] Error executing action ${action.type}:`, err)
    return { type: action.type, success: false, order, error }
  }
}

// ============================================================
// QUEUE REMAINING ACTIONS
// ============================================================

async function queueRemainingActions(
  automation: Automation,
  currentOrder: number,
  context: AutomationContext,
  logId: string | undefined,
  sortedActions: Action[]
): Promise<void> {
  const supabase = getSupabaseAdmin()

  // Find the delay action to calculate scheduled_for
  const delayAction = sortedActions.find(a => a.order === currentOrder)
  if (!delayAction) return

  let delayMs = 0
  if (delayAction.delay_hours) delayMs += delayAction.delay_hours * 60 * 60 * 1000
  if (delayAction.delay_minutes) delayMs += delayAction.delay_minutes * 60 * 1000
  if (delayAction.delay_days) delayMs += delayAction.delay_days * 24 * 60 * 60 * 1000

  const scheduledFor = new Date(Date.now() + delayMs).toISOString()

  // Get remaining actions
  const remainingActions = sortedActions.filter(a => (a.order || 0) > currentOrder)

  // Queue each remaining action
  for (const action of remainingActions) {
    await supabase.from('automation_queue').insert({
      automation_id: automation.id,
      log_id: logId,
      action,
      action_index: action.order || 0,
      partner_id: context.partnerId,
      partner_type: context.partnerType,
      variables: context.variables,
      scheduled_for: scheduledFor,
      status: 'pending'
    })
  }

  console.log(`[Automations] Queued ${remainingActions.length} actions for ${scheduledFor}`)
}

// ============================================================
// PROCESS AUTOMATION QUEUE
// ============================================================

export async function processAutomationQueue(): Promise<number> {
  const supabase = getSupabaseAdmin()
  let processed = 0

  try {
    // Get pending queue items
    const { data: items, error } = await supabase
      .from('automation_queue')
      .select('*')
      .eq('status', 'pending')
      .lte('scheduled_for', new Date().toISOString())
      .lt('attempts', 3)
      .order('scheduled_for', { ascending: true })
      .limit(50)

    if (error) {
      console.error('[Automations] Error querying queue:', error)
      return 0
    }

    if (!items || items.length === 0) {
      return 0
    }

    console.log(`[Automations] Processing ${items.length} queued actions`)

    for (const item of items) {
      // Mark as processing
      await supabase
        .from('automation_queue')
        .update({
          status: 'processing',
          attempts: item.attempts + 1,
          last_attempt_at: new Date().toISOString()
        })
        .eq('id', item.id)

      // Build context
      const context: AutomationContext = {
        partnerId: item.partner_id,
        partnerType: item.partner_type,
        variables: item.variables || {},
        triggeredBy: 'queue'
      }

      // Execute action
      const result = await executeAction(item.action, context, item.log_id)

      // Update queue item
      if (result.success) {
        await supabase
          .from('automation_queue')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString()
          })
          .eq('id', item.id)
        processed++
      } else {
        const newStatus = item.attempts + 1 >= 3 ? 'failed' : 'pending'
        await supabase
          .from('automation_queue')
          .update({
            status: newStatus,
            last_error: result.error
          })
          .eq('id', item.id)
      }
    }

    console.log(`[Automations] Processed ${processed} queued actions`)
    return processed

  } catch (err) {
    console.error('[Automations] Error processing queue:', err)
    return processed
  }
}

// ============================================================
// HELPER: Trigger automation from webhook
// ============================================================

export async function triggerWebhookAutomation(
  source: string,
  event: string,
  partnerId: string,
  partnerType: string,
  variables: Record<string, any> = {},
  config: Record<string, any> = {}
): Promise<AutomationResult[]> {
  return runAutomations(
    { type: 'webhook', source, event, config },
    { partnerId, partnerType, variables, triggeredBy: `webhook:${source}` }
  )
}

// ============================================================
// HELPER: Trigger automation from stage change
// ============================================================

export async function triggerStageChangeAutomation(
  toStage: string,
  partnerId: string,
  partnerType: string,
  variables: Record<string, any> = {}
): Promise<AutomationResult[]> {
  return runAutomations(
    { type: 'stage_change', config: { to_stage: toStage } },
    { partnerId, partnerType, variables, triggeredBy: 'stage_change' }
  )
}

// ============================================================
// HELPER: Trigger automation from form submission
// ============================================================

export async function triggerFormSubmittedAutomation(
  formId: string,
  partnerId: string,
  partnerType: string,
  variables: Record<string, any> = {}
): Promise<AutomationResult[]> {
  return runAutomations(
    { type: 'form_submitted', config: { form_id: formId } },
    { partnerId, partnerType, variables, triggeredBy: `form:${formId}` }
  )
}

// ============================================================
// HELPER: Trigger manual automation
// ============================================================

export async function triggerManualAutomation(
  action: string,
  partnerId: string,
  partnerType: string,
  variables: Record<string, any> = {},
  triggeredBy?: string
): Promise<AutomationResult[]> {
  return runAutomations(
    { type: 'manual', config: { action } },
    { partnerId, partnerType, variables, triggeredBy: triggeredBy || `manual:${action}` }
  )
}
