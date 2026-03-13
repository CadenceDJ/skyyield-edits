import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - List automation logs with filters and pagination
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const automationId = searchParams.get('automation_id')
    const partnerId = searchParams.get('partner_id')
    const status = searchParams.get('status')
    const triggerType = searchParams.get('trigger_type')
    const limit = parseInt(searchParams.get('limit') || '50', 10)
    const offset = parseInt(searchParams.get('offset') || '0', 10)

    // Build query with count
    let query = supabase
      .from('automation_log')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })

    // Apply filters
    if (automationId) {
      query = query.eq('automation_id', automationId)
    }

    if (partnerId) {
      query = query.eq('partner_id', partnerId)
    }

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    if (triggerType && triggerType !== 'all') {
      query = query.eq('trigger_type', triggerType)
    }

    // Apply pagination
    query = query.range(offset, offset + limit - 1)

    const { data: logs, error, count } = await query

    if (error) {
      console.error('[Automations Logs API] Error fetching logs:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Get summary stats (all time, not just 24h)
    const { data: summaryLogs, error: summaryError } = await supabase
      .from('automation_log')
      .select('status, duration_ms')

    if (summaryError) {
      console.error('[Automations Logs API] Error fetching summary:', summaryError)
    }

    // Calculate summary stats
    let total = 0
    let successful = 0
    let failed = 0
    let partial = 0
    let totalDuration = 0
    let durationCount = 0

    if (summaryLogs) {
      for (const log of summaryLogs) {
        total++
        switch (log.status) {
          case 'success':
            successful++
            break
          case 'failed':
            failed++
            break
          case 'partial':
            partial++
            break
        }
        if (log.duration_ms) {
          totalDuration += log.duration_ms
          durationCount++
        }
      }
    }

    const summary = {
      total,
      successful,
      failed,
      partial,
      avgDuration: durationCount > 0 ? Math.round(totalDuration / durationCount) : 0
    }

    return NextResponse.json({
      logs: logs || [],
      total: count || 0,
      summary
    })

  } catch (err) {
    console.error('[Automations Logs API] Unexpected error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
