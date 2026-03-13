// app/api/admin/commissions/runs/[runId]/route.ts
// Single Commission Run API - View details, items, and summary

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await params
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('item_status')
    const partnerType = searchParams.get('partner_type')

    const { data: run, error: runError } = await supabase
      .from('commission_runs')
      .select('*')
      .eq('id', runId)
      .single()

    if (runError || !run) {
      return NextResponse.json({
        success: false,
        error: 'Commission run not found'
      }, { status: 404 })
    }

    let itemsQuery = supabase
      .from('commission_run_items')
      .select('*')
      .eq('commission_run_id', runId)
      .order('gross_amount', { ascending: false })

    if (status) {
      itemsQuery = itemsQuery.eq('status', status)
    }
    if (partnerType) {
      itemsQuery = itemsQuery.eq('partner_type', partnerType)
    }

    const { data: items, error: itemsError } = await itemsQuery

    if (itemsError) throw itemsError

    const summary = {
      total_items: items?.length || 0,
      by_status: {
        calculated: items?.filter(i => i.status === 'calculated').length || 0,
        adjusted: items?.filter(i => i.status === 'adjusted').length || 0,
        approved: items?.filter(i => i.status === 'approved').length || 0,
        processing: items?.filter(i => i.status === 'processing').length || 0,
        paid: items?.filter(i => i.status === 'paid').length || 0,
        failed: items?.filter(i => i.status === 'failed').length || 0,
        rejected: items?.filter(i => i.status === 'rejected').length || 0
      },
      by_partner_type: {
        location_partner: items?.filter(i => i.partner_type === 'location_partner').length || 0,
        referral_partner: items?.filter(i => i.partner_type === 'referral_partner').length || 0,
        channel_partner: items?.filter(i => i.partner_type === 'channel_partner').length || 0,
        relationship_partner: items?.filter(i => i.partner_type === 'relationship_partner').length || 0,
        contractor: items?.filter(i => i.partner_type === 'contractor').length || 0
      },
      totals: {
        gross_amount: items?.reduce((sum, i) => sum + (parseFloat(i.gross_amount) || 0), 0) || 0,
        net_amount: items?.reduce((sum, i) => sum + (parseFloat(i.net_amount) || 0), 0) || 0,
        syx_tokens: items?.reduce((sum, i) => sum + (parseFloat(i.syx_tokens_earned) || 0), 0) || 0,
        syh_tokens: items?.reduce((sum, i) => sum + (parseFloat(i.syh_tokens_earned) || 0), 0) || 0,
        earnings_usd: items?.reduce((sum, i) => sum + (parseFloat(i.total_earnings_usd) || 0), 0) || 0
      },
      pending_approval_amount: items
        ?.filter(i => i.status === 'calculated' || i.status === 'adjusted')
        .reduce((sum, i) => sum + (parseFloat(i.gross_amount) || 0), 0) || 0
    }

    return NextResponse.json({
      success: true,
      run,
      items: items || [],
      summary
    })

  } catch (error) {
    console.error('GET /api/admin/commissions/runs/[runId] error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch commission run'
    }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const { runId } = await params

    const { data: run } = await supabase
      .from('commission_runs')
      .select('status, period')
      .eq('id', runId)
      .single()

    if (!run) {
      return NextResponse.json({
        success: false,
        error: 'Commission run not found'
      }, { status: 404 })
    }

    if (!['calculating', 'pending_approval', 'rejected'].includes(run.status)) {
      return NextResponse.json({
        success: false,
        error: `Cannot delete a commission run with status: ${run.status}`
      }, { status: 400 })
    }

    const { error } = await supabase
      .from('commission_runs')
      .delete()
      .eq('id', runId)

    if (error) throw error

    return NextResponse.json({
      success: true,
      message: `Commission run for ${run.period} deleted`
    })

  } catch (error) {
    console.error('DELETE /api/admin/commissions/runs/[runId] error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to delete commission run'
    }, { status: 500 })
  }
}
