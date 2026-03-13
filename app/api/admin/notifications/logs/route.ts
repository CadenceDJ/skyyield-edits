import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/client'

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const { searchParams } = new URL(request.url)

    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || ''
    const channel = searchParams.get('channel') || ''
    const status = searchParams.get('status') || ''
    const dateFrom = searchParams.get('dateFrom') || ''
    const dateTo = searchParams.get('dateTo') || ''

    let query = supabase
      .from('notification_log')
      .select(`
        *,
        template:notification_templates(name),
        user:users!notification_log_recipient_user_id_fkey(name, email)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })

    // Search filter
    if (search) {
      query = query.or(`recipient_email.ilike.%${search}%,notification_key.ilike.%${search}%`)
    }

    // Channel filter
    if (channel) {
      query = query.eq(`${channel}_sent`, true)
    }

    // Status filter
    if (status === 'sent') {
      query = query.or('email_sent.eq.true,sms_sent.eq.true,push_sent.eq.true,in_app_sent.eq.true')
    } else if (status === 'failed') {
      query = query.not('error', 'is', null)
    } else if (status === 'opened') {
      query = query.not('email_opened_at', 'is', null)
    } else if (status === 'clicked') {
      query = query.not('email_clicked_at', 'is', null)
    }

    // Date filters
    if (dateFrom) {
      query = query.gte('created_at', `${dateFrom}T00:00:00`)
    }
    if (dateTo) {
      query = query.lte('created_at', `${dateTo}T23:59:59`)
    }

    // Pagination
    const from = (page - 1) * limit
    query = query.range(from, from + limit - 1)

    const { data: logs, error, count } = await query

    if (error) throw error

    return NextResponse.json({
      logs,
      total: count || 0,
      page,
      limit
    })
  } catch (err: any) {
    console.error('Error fetching logs:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
