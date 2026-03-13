// app/api/admin/commissions/runs/[runId]/process-payouts/route.ts
// Process approved commission items as Trolley payments

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'
import { createBatch, addPaymentToBatch, processBatch } from '@/lib/trolley-api'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { runId } = await params

    // Get the commission run
    const { data: run, error: runError } = await supabase
      .from('commission_runs')
      .select('id, status, period')
      .eq('id', runId)
      .single()

    if (runError || !run) {
      return NextResponse.json({
        success: false,
        error: 'Commission run not found'
      }, { status: 404 })
    }

    // Verify run is approved
    if (run.status !== 'approved') {
      return NextResponse.json({
        success: false,
        error: `Cannot process payouts for run with status: ${run.status}. Run must be approved first.`
      }, { status: 400 })
    }

    // Get admin user info
    const { data: adminUser } = await supabase
      .from('users')
      .select('full_name, email')
      .eq('clerk_id', userId)
      .single()

    const adminName = adminUser?.full_name || adminUser?.email || 'Admin'

    // Get all approved items for this run
    const { data: approvedItems, error: itemsError } = await supabase
      .from('commission_run_items')
      .select('*')
      .eq('commission_run_id', runId)
      .eq('status', 'approved')

    if (itemsError) {
      console.error('Error fetching approved items:', itemsError)
      return NextResponse.json({
        success: false,
        error: 'Failed to fetch approved items'
      }, { status: 500 })
    }

    if (!approvedItems || approvedItems.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'No approved items found for this run'
      }, { status: 400 })
    }

    // Create Trolley batch
    let batch
    try {
      const batchResponse = await createBatch({
        sourceCurrency: 'USD',
        description: `SkyYield Commission Payout - ${run.period}`
      })
      batch = batchResponse.batch
    } catch (error: any) {
      console.error('Failed to create Trolley batch:', error)
      return NextResponse.json({
        success: false,
        error: `Failed to create payment batch: ${error.message}`
      }, { status: 500 })
    }

    const processedItems: any[] = []
    const skippedItems: any[] = []
    const failedItems: any[] = []

    // Process each approved item
    for (const item of approvedItems) {
      // Get partner's trolley_recipient_id from their table
      const trolleyRecipientId = await getPartnerTrolleyId(item.partner_type, item.partner_id)

      if (!trolleyRecipientId) {
        skippedItems.push({
          id: item.id,
          partner_name: item.partner_name,
          partner_type: item.partner_type,
          reason: 'No payment method configured'
        })
        continue
      }

      try {
        // Create Trolley payment
        const paymentResponse = await addPaymentToBatch(batch.id, {
          recipient: { id: trolleyRecipientId },
          amount: parseFloat(item.net_amount).toFixed(2),
          currency: 'USD'
        })
        const payment = paymentResponse.payment

        // Update partner_payouts record
        await supabase
          .from('partner_payouts')
          .update({
            trolley_batch_id: batch.id,
            trolley_payment_id: payment.id,
            status: 'processing',
            status_changed_at: new Date().toISOString()
          })
          .eq('commission_run_item_id', item.id)

        // Update commission_run_item status
        await supabase
          .from('commission_run_items')
          .update({
            status: 'processing',
            status_changed_at: new Date().toISOString()
          })
          .eq('id', item.id)

        processedItems.push({
          id: item.id,
          partner_name: item.partner_name,
          partner_type: item.partner_type,
          amount: item.net_amount,
          trolley_payment_id: payment.id
        })

      } catch (error: any) {
        console.error(`Failed to create payment for item ${item.id}:`, error)
        failedItems.push({
          id: item.id,
          partner_name: item.partner_name,
          partner_type: item.partner_type,
          reason: error.message || 'Payment creation failed'
        })
      }
    }

    // If we have processed items, start batch processing
    if (processedItems.length > 0) {
      try {
        await processBatch(batch.id)
      } catch (error: any) {
        console.error('Failed to process Trolley batch:', error)
        // Don't fail the entire request - payments are created, just not processed yet
      }

      // Update commission_run status to processing
      await supabase
        .from('commission_runs')
        .update({
          status: 'processing',
          trolley_batch_id: batch.id,
          processing_started_at: new Date().toISOString(),
          processing_started_by: userId,
          processing_started_by_name: adminName
        })
        .eq('id', runId)
    }

    // Calculate totals
    const totalProcessedAmount = processedItems.reduce(
      (sum, item) => sum + parseFloat(item.amount || 0),
      0
    )

    // Create audit log entry
    await supabase.from('commission_audit_log').insert({
      event_type: 'payout_initiated',
      event_category: 'payment',
      commission_run_id: runId,
      description: `Payout initiated for ${run.period}. ${processedItems.length} payments created ($${totalProcessedAmount.toFixed(2)}), ${skippedItems.length} skipped (no payment setup), ${failedItems.length} failed.`,
      performed_by: userId,
      performed_by_name: adminName,
      performed_by_type: 'admin',
      new_values: {
        trolley_batch_id: batch.id,
        processed_count: processedItems.length,
        skipped_count: skippedItems.length,
        failed_count: failedItems.length,
        total_amount: totalProcessedAmount
      }
    })

    return NextResponse.json({
      success: true,
      batch: {
        id: batch.id,
        status: batch.status,
        description: batch.description
      },
      summary: {
        total_items: approvedItems.length,
        processed: processedItems.length,
        skipped: skippedItems.length,
        failed: failedItems.length,
        total_amount: totalProcessedAmount
      },
      processed_items: processedItems,
      skipped_items: skippedItems,
      failed_items: failedItems,
      message: processedItems.length > 0
        ? `Successfully initiated ${processedItems.length} payments totaling $${totalProcessedAmount.toFixed(2)}`
        : 'No payments could be processed'
    })

  } catch (error: any) {
    console.error('POST /api/admin/commissions/runs/[runId]/process-payouts error:', error)
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to process payouts'
    }, { status: 500 })
  }
}

/**
 * Get the trolley_recipient_id for a partner from their respective table
 */
async function getPartnerTrolleyId(
  partnerType: string,
  partnerId: string
): Promise<string | null> {
  let tableName = ''

  switch (partnerType) {
    case 'location_partner':
      tableName = 'location_partners'
      break
    case 'referral_partner':
      tableName = 'referral_partners'
      break
    case 'channel_partner':
      tableName = 'channel_partners'
      break
    case 'relationship_partner':
      tableName = 'relationship_partners'
      break
    case 'contractor':
      tableName = 'contractors'
      break
    default:
      console.warn(`Unknown partner type: ${partnerType}`)
      return null
  }

  const { data: partner, error } = await supabase
    .from(tableName)
    .select('trolley_recipient_id')
    .eq('id', partnerId)
    .single()

  if (error) {
    console.error(`Error fetching partner ${partnerId} from ${tableName}:`, error)
    return null
  }

  return partner?.trolley_recipient_id || null
}
