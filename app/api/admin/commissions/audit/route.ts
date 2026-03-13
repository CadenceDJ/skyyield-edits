// app/api/admin/commissions/audit/route.ts
// Commission Audit Log API - View audit trail for commissions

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
    const eventType = searchParams.get('event_type')
    const eventCategory = searchParams.get('event_category')
    const runId = searchParams.get('run_id')
    const partnerId = searchParams.get('partner_id')
    const partnerType = searchParams.get('partner_type')
    const startDate = searchParams.get('start_date')
    const endDate = searchParams.get('end_date')
    const limit = parseInt(searchParams.get('limit') || '100')
    const offset = parseInt(searchParams.get('offset') || '0')

    let query = supabase
      .from('commission_audit_log')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (eventType) {
      query = query.eq('event_type', eventType)
    }
    if (eventCategory) {
      query = query.eq('event_category', eventCategory)
    }
    if (runId) {
      query = query.eq('commission_run_id', runId)
    }
    if (partnerId) {
      query = query.eq('partner_id', partnerId)
    }
    if (partnerType) {
      query = query.eq('partner_type', partnerType)
    }
    if (startDate) {
      query = query.gte('created_at', startDate)
    }
    if (endDate) {
      query = query.lte('created_at', endDate)
    }

    const { data: logs, error, count } = await query

    if (error) throw error

    const summary = {
      total_count: count || 0,
      by_category: {
        calculation: logs?.filter(l => l.event_category === 'calculation').length || 0,
        adjustment: logs?.filter(l => l.event_category === 'adjustment').length || 0,
        approval: logs?.filter(l => l.event_category === 'approval').length || 0,
        payment: logs?.filter(l => l.event_category === 'payment').length || 0
      },
      by_event_type: {} as Record<string, number>
    }

    logs?.forEach(log => {
      summary.by_event_type[log.event_type] = (summary.by_event_type[log.event_type] || 0) + 1
    })

    return NextResponse.json({
      success: true,
      logs,
      summary,
      total: count,
      limit,
      offset
    })

  } catch (error) {
    console.error('GET /api/admin/commissions/audit error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch audit logs'
    }, { status: 500 })
  }
}
