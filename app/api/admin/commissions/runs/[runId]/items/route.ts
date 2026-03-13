// app/api/admin/commissions/runs/[runId]/items/route.ts
// Commission Run Items API - Update/adjust individual items

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

// GET - List all items for a commission run
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { runId } = await params

    const { data: items, error } = await supabase
      .from('commission_run_items')
      .select('*')
      .eq('commission_run_id', runId)
      .order('gross_amount', { ascending: false })

    if (error) {
      console.error('Error fetching items:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, items })
  } catch (error) {
    console.error('GET /api/admin/commissions/runs/[runId]/items error:', error)
    return NextResponse.json({ success: false, error: 'Failed to fetch items' }, { status: 500 })
  }
}

// PUT - Update/adjust individual items
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await params
    const { userId } = await auth()
    const body = await request.json()
    const { items } = body

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'No items provided for update'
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

    if (['completed', 'failed'].includes(run.status)) {
      return NextResponse.json({
        success: false,
        error: `Cannot edit items in a run with status: ${run.status}`
      }, { status: 400 })
    }

    const { data: adminUser } = await supabase
      .from('users')
      .select('full_name, email')
      .eq('clerk_id', userId)
      .single()

    const adminName = adminUser?.full_name || adminUser?.email || 'Admin'
    const updatedItems = []
    const auditLogs = []

    for (const item of items) {
      const { item_id, gross_amount, reason } = item

      if (!item_id) continue

      const { data: currentItem } = await supabase
        .from('commission_run_items')
        .select('*')
        .eq('id', item_id)
        .eq('commission_run_id', runId)
        .single()

      if (!currentItem) continue

      const originalAmount = parseFloat(currentItem.gross_amount)
      const newAmount = parseFloat(gross_amount)

      if (originalAmount !== newAmount) {
        const { data: updated, error } = await supabase
          .from('commission_run_items')
          .update({
            gross_amount: newAmount,
            net_amount: newAmount,
            was_adjusted: true,
            original_amount: currentItem.was_adjusted ? currentItem.original_amount : originalAmount,
            adjustment_reason: reason || 'Manual adjustment',
            adjusted_by: userId,
            adjusted_by_name: adminName,
            adjusted_at: new Date().toISOString(),
            status: 'adjusted'
          })
          .eq('id', item_id)
          .select()
          .single()

        if (error) throw error

        updatedItems.push(updated)

        auditLogs.push({
          event_type: 'item_adjusted',
          event_category: 'adjustment',
          commission_run_id: runId,
          commission_run_item_id: item_id,
          partner_type: currentItem.partner_type,
          partner_id: currentItem.partner_id,
          partner_name: currentItem.partner_name,
          description: `Commission adjusted from $${originalAmount.toFixed(2)} to $${newAmount.toFixed(2)}. Reason: ${reason || 'Manual adjustment'}`,
          old_values: { gross_amount: originalAmount },
          new_values: { gross_amount: newAmount, reason },
          performed_by: userId,
          performed_by_name: adminName,
          performed_by_type: 'admin'
        })
      }
    }

    if (auditLogs.length > 0) {
      await supabase.from('commission_audit_log').insert(auditLogs)
    }

    const { data: allItems } = await supabase
      .from('commission_run_items')
      .select('gross_amount, net_amount, syx_tokens_earned, syh_tokens_earned, total_earnings_usd')
      .eq('commission_run_id', runId)

    const newTotals = {
      total_gross_commission: allItems?.reduce((sum, i) => sum + (parseFloat(i.gross_amount) || 0), 0) || 0,
      total_net_commission: allItems?.reduce((sum, i) => sum + (parseFloat(i.net_amount) || 0), 0) || 0,
      total_syx_tokens: allItems?.reduce((sum, i) => sum + (parseFloat(i.syx_tokens_earned) || 0), 0) || 0,
      total_syh_tokens: allItems?.reduce((sum, i) => sum + (parseFloat(i.syh_tokens_earned) || 0), 0) || 0,
      total_earnings_usd: allItems?.reduce((sum, i) => sum + (parseFloat(i.total_earnings_usd) || 0), 0) || 0
    }

    await supabase
      .from('commission_runs')
      .update(newTotals)
      .eq('id', runId)

    return NextResponse.json({
      success: true,
      updated_count: updatedItems.length,
      updated_items: updatedItems,
      new_totals: newTotals
    })

  } catch (error) {
    console.error('PUT /api/admin/commissions/runs/[runId]/items error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to update commission items'
    }, { status: 500 })
  }
}
