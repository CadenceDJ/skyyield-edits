// app/api/admin/commissions/runs/[runId]/approve/route.ts
// Approve Commission Items API - Approve selected items for payout

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await params
    const { userId } = await auth()
    const body = await request.json()
    const { item_ids, approve_all = false } = body

    const { data: run } = await supabase
      .from('commission_runs')
      .select('id, status, period')
      .eq('id', runId)
      .single()

    if (!run) {
      return NextResponse.json({
        success: false,
        error: 'Commission run not found'
      }, { status: 404 })
    }

    if (run.status !== 'pending_approval') {
      return NextResponse.json({
        success: false,
        error: `Cannot approve items in a run with status: ${run.status}`
      }, { status: 400 })
    }

    const { data: adminUser } = await supabase
      .from('users')
      .select('full_name, email')
      .eq('clerk_id', userId)
      .single()

    const adminName = adminUser?.full_name || adminUser?.email || 'Admin'

    let itemsQuery = supabase
      .from('commission_run_items')
      .select('*')
      .eq('commission_run_id', runId)
      .in('status', ['calculated', 'adjusted'])

    if (!approve_all && item_ids && item_ids.length > 0) {
      itemsQuery = itemsQuery.in('id', item_ids)
    }

    const { data: itemsToApprove, error: fetchError } = await itemsQuery

    if (fetchError) throw fetchError

    if (!itemsToApprove || itemsToApprove.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'No items to approve'
      }, { status: 400 })
    }

    const approvedItems = []
    const skippedItems = []
    const auditLogs = []
    const payoutRecords = []

    for (const item of itemsToApprove) {
      let partnerTable = ''
      switch (item.partner_type) {
        case 'location_partner': partnerTable = 'location_partners'; break
        case 'referral_partner': partnerTable = 'referral_partners'; break
        case 'channel_partner': partnerTable = 'channel_partners'; break
        case 'relationship_partner': partnerTable = 'relationship_partners'; break
        case 'contractor': partnerTable = 'contractors'; break
        default: continue
      }

      const { data: partner } = await supabase
        .from(partnerTable)
        .select('trolley_recipient_id, trolley_status, payment_setup_complete')
        .eq('id', item.partner_id)
        .single()

      const hasPaymentSetup = partner?.payment_setup_complete || partner?.trolley_status === 'active'

      const { data: updated, error: updateError } = await supabase
        .from('commission_run_items')
        .update({
          status: 'approved',
          status_changed_at: new Date().toISOString()
        })
        .eq('id', item.id)
        .select()
        .single()

      if (updateError) {
        skippedItems.push({ id: item.id, reason: updateError.message })
        continue
      }

      approvedItems.push({
        ...updated,
        has_payment_setup: hasPaymentSetup
      })

      auditLogs.push({
        event_type: 'item_approved',
        event_category: 'approval',
        commission_run_id: runId,
        commission_run_item_id: item.id,
        partner_type: item.partner_type,
        partner_id: item.partner_id,
        partner_name: item.partner_name,
        description: `Commission of $${parseFloat(item.gross_amount).toFixed(2)} approved for ${item.partner_name}`,
        new_values: {
          status: 'approved',
          has_payment_setup: hasPaymentSetup
        },
        performed_by: userId,
        performed_by_name: adminName,
        performed_by_type: 'admin'
      })

      payoutRecords.push({
        partner_type: item.partner_type,
        partner_id: item.partner_id,
        commission_run_id: runId,
        commission_run_item_id: item.id,
        trolley_recipient_id: partner?.trolley_recipient_id,
        gross_amount: item.gross_amount,
        fee_amount: 0,
        net_amount: item.gross_amount,
        status: 'pending',
        period: run.period,
        memo: `Commission - ${run.period}`
      })
    }

    if (auditLogs.length > 0) {
      await supabase.from('commission_audit_log').insert(auditLogs)
    }

    if (payoutRecords.length > 0) {
      await supabase.from('partner_payouts').insert(payoutRecords)
    }

    const { data: remainingPending } = await supabase
      .from('commission_run_items')
      .select('id')
      .eq('commission_run_id', runId)
      .in('status', ['calculated', 'adjusted'])

    const allItemsProcessed = !remainingPending || remainingPending.length === 0

    if (allItemsProcessed) {
      await supabase
        .from('commission_runs')
        .update({
          status: 'approved',
          approved_by: userId,
          approved_by_name: adminName,
          approved_at: new Date().toISOString()
        })
        .eq('id', runId)

      await supabase.from('commission_audit_log').insert({
        event_type: 'run_approved',
        event_category: 'approval',
        commission_run_id: runId,
        description: `Commission run for ${run.period} fully approved. ${approvedItems.length} items totaling $${approvedItems.reduce((sum, i) => sum + parseFloat(i.gross_amount), 0).toFixed(2)}`,
        performed_by: userId,
        performed_by_name: adminName,
        performed_by_type: 'admin'
      })
    }

    const readyForPayout = approvedItems.filter(i => i.has_payment_setup).length
    const needsPaymentSetup = approvedItems.filter(i => !i.has_payment_setup).length

    return NextResponse.json({
      success: true,
      approved_count: approvedItems.length,
      skipped_count: skippedItems.length,
      ready_for_payout: readyForPayout,
      needs_payment_setup: needsPaymentSetup,
      run_fully_approved: allItemsProcessed,
      approved_items: approvedItems.map(i => ({
        id: i.id,
        partner_name: i.partner_name,
        partner_type: i.partner_type,
        gross_amount: i.gross_amount,
        has_payment_setup: i.has_payment_setup
      })),
      skipped_items: skippedItems,
      message: allItemsProcessed
        ? `All items approved. ${readyForPayout} ready for payout, ${needsPaymentSetup} need payment setup.`
        : `${approvedItems.length} items approved. ${remainingPending?.length || 0} items still pending.`
    })

  } catch (error) {
    console.error('POST /api/admin/commissions/runs/[runId]/approve error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to approve commission items'
    }, { status: 500 })
  }
}
