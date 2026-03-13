// app/api/admin/commissions/payouts/route.ts
// Partner Payouts API - View payment history and status

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const partnerType = searchParams.get('partner_type')
    const partnerId = searchParams.get('partner_id')
    const period = searchParams.get('period')
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    let query = supabase
      .from('partner_payouts')
      .select(`
        *,
        commission_run_items (
          partner_name,
          partner_company,
          partner_email,
          syx_tokens_earned,
          syh_tokens_earned,
          total_earnings_usd,
          commission_rate
        ),
        commission_runs (
          period,
          syx_price_used,
          syh_price_used
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (status) {
      query = query.eq('status', status)
    }
    if (partnerType) {
      query = query.eq('partner_type', partnerType)
    }
    if (partnerId) {
      query = query.eq('partner_id', partnerId)
    }
    if (period) {
      query = query.eq('period', period)
    }

    const { data: payouts, error, count } = await query

    if (error) throw error

    const enrichedPayouts = payouts?.map(payout => ({
      ...payout,
      partner_name: payout.commission_run_items?.partner_name,
      partner_company: payout.commission_run_items?.partner_company,
      partner_email: payout.commission_run_items?.partner_email,
      syx_tokens: payout.commission_run_items?.syx_tokens_earned,
      syh_tokens: payout.commission_run_items?.syh_tokens_earned,
      earnings_usd: payout.commission_run_items?.total_earnings_usd,
      commission_rate: payout.commission_run_items?.commission_rate,
      syx_price: payout.commission_runs?.syx_price_used,
      syh_price: payout.commission_runs?.syh_price_used,
      commission_run_items: undefined,
      commission_runs: undefined
    }))

    const summary = {
      total_count: count || 0,
      by_status: {
        pending: payouts?.filter(p => p.status === 'pending').length || 0,
        processing: payouts?.filter(p => p.status === 'processing').length || 0,
        completed: payouts?.filter(p => p.status === 'completed').length || 0,
        failed: payouts?.filter(p => p.status === 'failed').length || 0,
        returned: payouts?.filter(p => p.status === 'returned').length || 0,
        cancelled: payouts?.filter(p => p.status === 'cancelled').length || 0
      },
      totals: {
        gross: payouts?.reduce((sum, p) => sum + (parseFloat(p.gross_amount) || 0), 0) || 0,
        fees: payouts?.reduce((sum, p) => sum + (parseFloat(p.fee_amount) || 0), 0) || 0,
        net: payouts?.reduce((sum, p) => sum + (parseFloat(p.net_amount) || 0), 0) || 0,
        pending_amount: payouts
          ?.filter(p => p.status === 'pending')
          .reduce((sum, p) => sum + (parseFloat(p.gross_amount) || 0), 0) || 0,
        paid_amount: payouts
          ?.filter(p => p.status === 'completed')
          .reduce((sum, p) => sum + (parseFloat(p.net_amount) || 0), 0) || 0
      }
    }

    return NextResponse.json({
      success: true,
      payouts: enrichedPayouts,
      summary,
      total: count,
      limit,
      offset
    })

  } catch (error) {
    console.error('GET /api/admin/commissions/payouts error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch payouts'
    }, { status: 500 })
  }
}
