// app/api/webhooks/trolley/route.ts
// Trolley Webhook Handler - Process payment and recipient events

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'
import { autoCompleteTasks, completeTasksByAction } from '@/lib/notifications/activities'
import { onWebhookEvent } from '@/lib/notifications/taskCompletion'
import { triggerWebhookAutomation } from '@/lib/automations'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const TROLLEY_SECRET_KEY = process.env.TROLLEY_SECRET_KEY || ''

export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const signature = request.headers.get('X-PR-Signature') || ''

    // Verify webhook signature
    if (!verifySignature(body, signature)) {
      console.error('[Trolley Webhook] Invalid signature')
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const event = JSON.parse(body)
    const eventType = event.type || event.event
    const eventData = event.data || event

    console.log(`[Trolley Webhook] Received event: ${eventType}`)

    // Handle different event types
    switch (eventType) {
      case 'recipient.active':
        await handleRecipientActive(eventData)
        break

      case 'recipient.suspended':
        await handleRecipientStatusChange(eventData, 'suspended')
        break

      case 'recipient.disabled':
        await handleRecipientStatusChange(eventData, 'disabled')
        break

      case 'payment.processed':
        await handlePaymentProcessed(eventData)
        break

      case 'payment.failed':
        await handlePaymentFailed(eventData)
        break

      case 'payment.returned':
        await handlePaymentReturned(eventData)
        break

      case 'batch.complete':
        await handleBatchComplete(eventData)
        break

      default:
        console.log(`[Trolley Webhook] Unhandled event type: ${eventType}`)
    }

    // Always return 200 OK for webhook events
    return NextResponse.json({ received: true, event: eventType })

  } catch (error: any) {
    console.error('[Trolley Webhook] Error processing webhook:', error)
    // Still return 200 to prevent Trolley from retrying
    return NextResponse.json({ received: true, error: error.message })
  }
}

/**
 * Verify webhook signature using timing-safe comparison
 */
function verifySignature(body: string, signature: string): boolean {
  if (!TROLLEY_SECRET_KEY || !signature) {
    console.warn('[Trolley Webhook] Missing secret key or signature')
    return false
  }

  try {
    // Create HMAC-SHA256 of the body
    const expectedSignature = crypto
      .createHmac('sha256', TROLLEY_SECRET_KEY)
      .update(body)
      .digest('hex')

    // Use timing-safe comparison to prevent timing attacks
    const signatureBuffer = Buffer.from(signature, 'utf8')
    const expectedBuffer = Buffer.from(expectedSignature, 'utf8')

    if (signatureBuffer.length !== expectedBuffer.length) {
      return false
    }

    return crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
  } catch (error) {
    console.error('[Trolley Webhook] Signature verification error:', error)
    return false
  }
}

/**
 * Handle recipient becoming active (completed onboarding)
 */
async function handleRecipientActive(data: any) {
  const recipientId = data.id || data.recipientId
  const referenceId = data.referenceId || ''

  console.log(`[Trolley Webhook] Recipient active: ${recipientId}, ref: ${referenceId}`)

  // Determine partner table from referenceId prefix
  const { tableName, partnerId, entityType } = parseReferenceId(referenceId)

  if (tableName && partnerId) {
    await supabase
      .from(tableName)
      .update({
        trolley_status: 'active',
        payment_setup_complete: true,
        trolley_onboarded_at: new Date().toISOString()
      })
      .eq('id', partnerId)

    console.log(`[Trolley Webhook] Updated ${tableName} ${partnerId} to active`)

    // Auto-complete payment setup tasks when recipient becomes active
    if (entityType) {
      const trolleyTaskMap: Record<string, string[]> = {
        'location_partner': ['LP_TROLLEY_001', 'LP_TROLLEY_002', 'LP_TROLLEY_SETUP'],
        'referral_partner': ['RP_TROLLEY_001', 'RP_TROLLEY_002', 'RP_TROLLEY_SETUP'],
        'channel_partner': ['CP_TROLLEY_001', 'CP_TROLLEY_002', 'CP_TROLLEY_SETUP'],
        'relationship_partner': ['REL_TROLLEY_001', 'REL_TROLLEY_002', 'REL_TROLLEY_SETUP'],
        'contractor': ['CON_TROLLEY_001', 'CON_TROLLEY_002', 'CON_TROLLEY_SETUP'],
      }
      const tasksToComplete = trolleyTaskMap[entityType] || []
      for (const notificationKey of tasksToComplete) {
        try {
          await autoCompleteTasks(entityType, partnerId, notificationKey)
          console.log(`[Trolley Webhook] Auto-completed task ${notificationKey} for ${partnerId}`)
        } catch (taskErr) {
          console.error(`[Trolley Webhook] Failed to auto-complete task ${notificationKey}:`, taskErr)
        }
      }

      // Process dynamic task completion triggers based on template configuration
      await onWebhookEvent(entityType, partnerId, 'trolley_verified')

      // Complete tasks waiting for payment_setup_complete action
      const { completed } = await completeTasksByAction({
        entity_id: partnerId,
        entity_type: entityType,
        completion_action: 'payment_setup_complete',
        completed_by: 'trolley_webhook'
      })
      if (completed > 0) {
        console.log(`[Trolley Webhook] Auto-completed ${completed} tasks waiting for payment_setup_complete`)
      }

      // ═══════════════════════════════════════════════════════
      // TRIGGER AUTOMATIONS ENGINE — Recipient Active
      // ═══════════════════════════════════════════════════════
      try {
        const automationResults = await triggerWebhookAutomation(
          'trolley',
          'recipient.active',
          partnerId,
          entityType,
          {
            trolley_recipient_id: recipientId,
            partner_id: partnerId,
            partner_type: entityType,
          }
        )
        console.log(`[Trolley Webhook] Automations engine ran ${automationResults.length} automations for recipient.active`)
      } catch (automationError) {
        console.error('[Trolley Webhook] Error running automations:', automationError)
      }
    }
  } else {
    // Fallback: search all partner tables by trolley_recipient_id
    await updatePartnerByTrolleyId(recipientId, {
      trolley_status: 'active',
      payment_setup_complete: true,
      trolley_onboarded_at: new Date().toISOString()
    })
  }
}

/**
 * Handle recipient status change (suspended/disabled)
 */
async function handleRecipientStatusChange(data: any, status: string) {
  const recipientId = data.id || data.recipientId
  const referenceId = data.referenceId || ''

  console.log(`[Trolley Webhook] Recipient ${status}: ${recipientId}`)

  const { tableName, partnerId } = parseReferenceId(referenceId)

  if (tableName && partnerId) {
    await supabase
      .from(tableName)
      .update({
        trolley_status: status,
        payment_setup_complete: false
      })
      .eq('id', partnerId)
  } else {
    await updatePartnerByTrolleyId(recipientId, {
      trolley_status: status,
      payment_setup_complete: false
    })
  }
}

/**
 * Handle payment processed successfully
 */
async function handlePaymentProcessed(data: any) {
  const paymentId = data.id || data.paymentId
  const amount = data.amount
  const processedAt = data.processedAt || new Date().toISOString()

  console.log(`[Trolley Webhook] Payment processed: ${paymentId}, amount: ${amount}`)

  // Find and update partner_payouts
  const { data: payout, error: payoutError } = await supabase
    .from('partner_payouts')
    .update({
      status: 'completed',
      paid_at: processedAt,
      status_changed_at: new Date().toISOString()
    })
    .eq('trolley_payment_id', paymentId)
    .select('id, commission_run_id, commission_run_item_id, partner_name, net_amount')
    .single()

  if (payoutError) {
    console.error(`[Trolley Webhook] Failed to update payout for payment ${paymentId}:`, payoutError)
    return
  }

  // Update commission_run_item status to paid
  if (payout?.commission_run_item_id) {
    await supabase
      .from('commission_run_items')
      .update({
        status: 'paid',
        status_changed_at: new Date().toISOString(),
        paid_at: processedAt
      })
      .eq('id', payout.commission_run_item_id)
  }

  // Check if all items in the run are now paid
  if (payout?.commission_run_id) {
    await checkRunCompletion(payout.commission_run_id)
  }

  // Create audit log entry
  if (payout?.commission_run_id) {
    await supabase.from('commission_audit_log').insert({
      event_type: 'payment_completed',
      event_category: 'payment',
      commission_run_id: payout.commission_run_id,
      commission_run_item_id: payout.commission_run_item_id,
      description: `Payment of $${payout.net_amount} completed for ${payout.partner_name}`,
      performed_by: 'system',
      performed_by_name: 'Trolley Webhook',
      performed_by_type: 'system',
      new_values: {
        trolley_payment_id: paymentId,
        amount: amount,
        processed_at: processedAt
      }
    })
  }

  // ═══════════════════════════════════════════════════════
  // TRIGGER AUTOMATIONS ENGINE — Payment Processed
  // ═══════════════════════════════════════════════════════
  if (payout) {
    // Look up partner info from partner_payouts
    const { data: payoutDetail } = await supabase
      .from('partner_payouts')
      .select('partner_id, partner_type')
      .eq('trolley_payment_id', paymentId)
      .single()

    if (payoutDetail?.partner_id && payoutDetail?.partner_type) {
      try {
        const automationResults = await triggerWebhookAutomation(
          'trolley',
          'payment.processed',
          payoutDetail.partner_id,
          payoutDetail.partner_type,
          {
            payment_amount: amount,
            payment_id: paymentId,
            partner_name: payout.partner_name || '',
            net_amount: payout.net_amount || amount,
            partner_id: payoutDetail.partner_id,
            partner_type: payoutDetail.partner_type,
          }
        )
        console.log(`[Trolley Webhook] Automations engine ran ${automationResults.length} automations for payment.processed`)
      } catch (automationError) {
        console.error('[Trolley Webhook] Error running automations:', automationError)
      }
    }
  }
}

/**
 * Handle payment failure
 */
async function handlePaymentFailed(data: any) {
  const paymentId = data.id || data.paymentId
  const errorMessage = data.error || data.returnedReason || data.message || 'Payment failed'

  console.log(`[Trolley Webhook] Payment failed: ${paymentId}, reason: ${errorMessage}`)

  // Update partner_payouts
  const { data: payout } = await supabase
    .from('partner_payouts')
    .update({
      status: 'failed',
      failure_reason: errorMessage,
      status_changed_at: new Date().toISOString()
    })
    .eq('trolley_payment_id', paymentId)
    .select('id, commission_run_id, commission_run_item_id, partner_name, net_amount, partner_id, partner_type')
    .single()

  // Update commission_run_item status
  if (payout?.commission_run_item_id) {
    await supabase
      .from('commission_run_items')
      .update({
        status: 'failed',
        status_changed_at: new Date().toISOString(),
        failure_reason: errorMessage
      })
      .eq('id', payout.commission_run_item_id)
  }

  // Create audit log entry
  if (payout?.commission_run_id) {
    await supabase.from('commission_audit_log').insert({
      event_type: 'payment_failed',
      event_category: 'payment',
      commission_run_id: payout.commission_run_id,
      commission_run_item_id: payout.commission_run_item_id,
      description: `Payment of $${payout.net_amount} failed for ${payout.partner_name}: ${errorMessage}`,
      performed_by: 'system',
      performed_by_name: 'Trolley Webhook',
      performed_by_type: 'system',
      new_values: {
        trolley_payment_id: paymentId,
        error: errorMessage
      }
    })
  }

  // ═══════════════════════════════════════════════════════
  // TRIGGER AUTOMATIONS ENGINE — Payment Failed
  // ═══════════════════════════════════════════════════════
  if (payout?.partner_id && payout?.partner_type) {
    try {
      await triggerWebhookAutomation(
        'trolley',
        'payment.failed',
        payout.partner_id,
        payout.partner_type,
        {
          payment_amount: payout.net_amount || '',
          payment_id: paymentId,
          error_message: errorMessage,
          partner_name: payout.partner_name || '',
          partner_id: payout.partner_id,
          partner_type: payout.partner_type,
        }
      )
      console.log(`[Trolley Webhook] Automations engine triggered for payment.failed`)
    } catch (automationError) {
      console.error('[Trolley Webhook] Error running automations:', automationError)
    }
  }
}

/**
 * Handle payment returned/bounced
 */
async function handlePaymentReturned(data: any) {
  const paymentId = data.id || data.paymentId
  const returnedReason = data.returnedReason || data.reason || 'Payment returned'
  const returnedAt = data.returnedAt || new Date().toISOString()

  console.log(`[Trolley Webhook] Payment returned: ${paymentId}, reason: ${returnedReason}`)

  // Update partner_payouts
  const { data: payout } = await supabase
    .from('partner_payouts')
    .update({
      status: 'returned',
      failure_reason: returnedReason,
      returned_at: returnedAt,
      status_changed_at: new Date().toISOString()
    })
    .eq('trolley_payment_id', paymentId)
    .select('id, commission_run_id, commission_run_item_id, partner_name, net_amount')
    .single()

  // Update commission_run_item status
  if (payout?.commission_run_item_id) {
    await supabase
      .from('commission_run_items')
      .update({
        status: 'failed',
        status_changed_at: new Date().toISOString(),
        failure_reason: `Payment returned: ${returnedReason}`
      })
      .eq('id', payout.commission_run_item_id)
  }

  // Create audit log entry
  if (payout?.commission_run_id) {
    await supabase.from('commission_audit_log').insert({
      event_type: 'payment_returned',
      event_category: 'payment',
      commission_run_id: payout.commission_run_id,
      commission_run_item_id: payout.commission_run_item_id,
      description: `Payment of $${payout.net_amount} returned for ${payout.partner_name}: ${returnedReason}`,
      performed_by: 'system',
      performed_by_name: 'Trolley Webhook',
      performed_by_type: 'system',
      new_values: {
        trolley_payment_id: paymentId,
        returned_reason: returnedReason,
        returned_at: returnedAt
      }
    })
  }
}

/**
 * Handle batch completion
 */
async function handleBatchComplete(data: any) {
  const batchId = data.id || data.batchId
  const totalPayments = data.totalPayments || 0
  const amount = data.amount || '0'

  console.log(`[Trolley Webhook] Batch complete: ${batchId}, payments: ${totalPayments}, amount: ${amount}`)

  // Find the commission run with this batch
  const { data: run } = await supabase
    .from('commission_runs')
    .select('id, period')
    .eq('trolley_batch_id', batchId)
    .single()

  if (run) {
    // Create audit log entry
    await supabase.from('commission_audit_log').insert({
      event_type: 'batch_completed',
      event_category: 'payment',
      commission_run_id: run.id,
      description: `Trolley batch completed for ${run.period}. ${totalPayments} payments processed.`,
      performed_by: 'system',
      performed_by_name: 'Trolley Webhook',
      performed_by_type: 'system',
      new_values: {
        trolley_batch_id: batchId,
        total_payments: totalPayments,
        amount: amount
      }
    })

    // Check if run should be marked complete
    await checkRunCompletion(run.id)
  }
}

/**
 * Check if all items in a run are paid and mark run as complete if so
 */
async function checkRunCompletion(runId: string) {
  // Get counts of items by status
  const { data: items } = await supabase
    .from('commission_run_items')
    .select('status')
    .eq('commission_run_id', runId)

  if (!items || items.length === 0) return

  const statusCounts = items.reduce((acc: Record<string, number>, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1
    return acc
  }, {})

  const totalItems = items.length
  const paidItems = statusCounts['paid'] || 0
  const failedItems = statusCounts['failed'] || 0
  const processingItems = statusCounts['processing'] || 0

  // All items are either paid or failed (none still processing)
  if (processingItems === 0 && (paidItems + failedItems) === totalItems) {
    const allPaid = paidItems === totalItems

    await supabase
      .from('commission_runs')
      .update({
        status: allPaid ? 'completed' : 'completed_with_errors',
        completed_at: new Date().toISOString()
      })
      .eq('id', runId)

    // Get run info for audit log
    const { data: run } = await supabase
      .from('commission_runs')
      .select('period')
      .eq('id', runId)
      .single()

    await supabase.from('commission_audit_log').insert({
      event_type: 'run_completed',
      event_category: 'payment',
      commission_run_id: runId,
      description: allPaid
        ? `Commission run for ${run?.period} completed. All ${paidItems} payments successful.`
        : `Commission run for ${run?.period} completed with errors. ${paidItems} paid, ${failedItems} failed.`,
      performed_by: 'system',
      performed_by_name: 'Trolley Webhook',
      performed_by_type: 'system',
      new_values: {
        total_items: totalItems,
        paid_items: paidItems,
        failed_items: failedItems
      }
    })

    console.log(`[Trolley Webhook] Run ${runId} marked as ${allPaid ? 'completed' : 'completed_with_errors'}`)
  }
}

/**
 * Parse referenceId to determine partner table, entity type, and ID
 * Expected format: location_uuid, referral_uuid, channel_uuid, relationship_uuid, contractor_uuid
 */
function parseReferenceId(referenceId: string): { tableName: string | null; partnerId: string | null; entityType: string | null } {
  if (!referenceId) return { tableName: null, partnerId: null, entityType: null }

  const prefixMap: Record<string, { table: string; type: string }> = {
    'location_': { table: 'location_partners', type: 'location_partner' },
    'referral_': { table: 'referral_partners', type: 'referral_partner' },
    'channel_': { table: 'channel_partners', type: 'channel_partner' },
    'relationship_': { table: 'relationship_partners', type: 'relationship_partner' },
    'contractor_': { table: 'contractors', type: 'contractor' }
  }

  for (const [prefix, config] of Object.entries(prefixMap)) {
    if (referenceId.startsWith(prefix)) {
      return {
        tableName: config.table,
        partnerId: referenceId.substring(prefix.length),
        entityType: config.type
      }
    }
  }

  return { tableName: null, partnerId: null, entityType: null }
}

/**
 * Fallback: Update partner by searching all tables for trolley_recipient_id
 */
async function updatePartnerByTrolleyId(recipientId: string, updates: Record<string, any>) {
  const tables = [
    'location_partners',
    'referral_partners',
    'channel_partners',
    'relationship_partners',
    'contractors'
  ]

  for (const table of tables) {
    const { data, error } = await supabase
      .from(table)
      .update(updates)
      .eq('trolley_recipient_id', recipientId)
      .select('id')

    if (!error && data && data.length > 0) {
      console.log(`[Trolley Webhook] Updated ${table} by trolley_recipient_id: ${recipientId}`)
      return
    }
  }

  console.warn(`[Trolley Webhook] Could not find partner with trolley_recipient_id: ${recipientId}`)
}
