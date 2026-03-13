// app/api/admin/commissions/runs/[runId]/reject/route.ts
// Reject Commission Items API - Reject selected items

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
    const { item_ids, reject_all = false, reason } = body

    if (!reason) {
      return NextResponse.json({
        success: false,
        error: 'Rejection reason is required'
      }, { status: 400 })
    }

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

    if (!['pending_approval', 'approved'].includes(run.status)) {
      return NextResponse.json({
        success: false,
        error: `Cannot reject items in a run with status: ${run.status}`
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
      .in('status', ['calculated', 'adjusted', 'approved'])

    if (!reject_all && item_ids && item_ids.length > 0) {
      itemsQuery = itemsQuery.in('id', item_ids)
    }

    const { data: itemsToReject, error: fetchError } = await itemsQuery

    if (fetchError) throw fetchError

    if (!itemsToReject || itemsToReject.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'No items to reject'
      }, { status: 400 })
    }

    const rejectedItems = []
    const auditLogs = []

    for (const item of itemsToReject) {
      const { data: updated, error: updateError } = await supabase
        .from('commission_run_items')
        .update({
          status: 'rejected',
          status_changed_at: new Date().toISOString(),
          rejected_by: userId,
          rejected_by_name: adminName,
          rejected_at: new Date().toISOString(),
          rejection_reason: reason
        })
        .eq('id', item.id)
        .select()
        .single()

      if (updateError) continue

      rejectedItems.push(updated)

      auditLogs.push({
        event_type: 'item_rejected',
        event_category: 'approval',
        commission_run_id: runId,
        commission_run_item_id: item.id,
        partner_type: item.partner_type,
        partner_id: item.partner_id,
        partner_name: item.partner_name,
        description: `Commission of $${parseFloat(item.gross_amount).toFixed(2)} rejected for ${item.partner_name}. Reason: ${reason}`,
        old_values: { status: item.status },
        new_values: { status: 'rejected', reason },
        performed_by: userId,
        performed_by_name: adminName,
        performed_by_type: 'admin'
      })

      await supabase
        .from('partner_payouts')
        .update({
          status: 'cancelled',
          status_changed_at: new Date().toISOString()
        })
        .eq('commission_run_item_id', item.id)
        .eq('status', 'pending')
    }

    if (auditLogs.length > 0) {
      await supabase.from('commission_audit_log').insert(auditLogs)
    }

    if (reject_all) {
      await supabase
        .from('commission_runs')
        .update({
          status: 'rejected',
          rejected_by: userId,
          rejected_by_name: adminName,
          rejected_at: new Date().toISOString(),
          rejection_reason: reason
        })
        .eq('id', runId)

      await supabase.from('commission_audit_log').insert({
        event_type: 'run_rejected',
        event_category: 'approval',
        commission_run_id: runId,
        description: `Commission run for ${run.period} rejected. Reason: ${reason}`,
        performed_by: userId,
        performed_by_name: adminName,
        performed_by_type: 'admin'
      })
    }

    const { data: activeItems } = await supabase
      .from('commission_run_items')
      .select('gross_amount, net_amount')
      .eq('commission_run_id', runId)
      .neq('status', 'rejected')

    const newTotals = {
      total_gross_commission: activeItems?.reduce((sum, i) => sum + (parseFloat(i.gross_amount) || 0), 0) || 0,
      total_net_commission: activeItems?.reduce((sum, i) => sum + (parseFloat(i.net_amount) || 0), 0) || 0
    }

    await supabase
      .from('commission_runs')
      .update(newTotals)
      .eq('id', runId)

    return NextResponse.json({
      success: true,
      rejected_count: rejectedItems.length,
      run_rejected: reject_all,
      rejected_items: rejectedItems.map(i => ({
        id: i.id,
        partner_name: i.partner_name,
        partner_type: i.partner_type,
        gross_amount: i.gross_amount
      })),
      new_totals: newTotals,
      message: reject_all
        ? `Entire commission run for ${run.period} rejected.`
        : `${rejectedItems.length} items rejected.`
    })

  } catch (error) {
    console.error('POST /api/admin/commissions/runs/[runId]/reject error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to reject commission items'
    }, { status: 500 })
  }
}
