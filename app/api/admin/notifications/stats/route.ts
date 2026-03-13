import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/client'

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const { searchParams } = new URL(request.url)
    const period = searchParams.get('period') || '7d'

    // Calculate date range
    const now = new Date()
    let startDate = new Date()
    switch (period) {
      case '24h':
        startDate.setHours(now.getHours() - 24)
        break
      case '7d':
        startDate.setDate(now.getDate() - 7)
        break
      case '30d':
        startDate.setDate(now.getDate() - 30)
        break
      case '90d':
        startDate.setDate(now.getDate() - 90)
        break
    }

    // Fetch notification logs
    const { data: logs } = await supabase
      .from('notification_log')
      .select('*')
      .gte('created_at', startDate.toISOString())

    // Fetch tasks
    const { data: tasks } = await supabase
      .from('user_activities')
      .select('*')
      .gte('created_at', startDate.toISOString())

    // Calculate stats
    const stats = {
      total_sent: logs?.length || 0,
      email: {
        sent: logs?.filter(l => l.email_sent).length || 0,
        delivered: logs?.filter(l => l.email_delivered_at).length || 0,
        opened: logs?.filter(l => l.email_opened_at).length || 0,
        clicked: logs?.filter(l => l.email_clicked_at).length || 0,
        bounced: logs?.filter(l => l.email_bounced_at).length || 0,
      },
      sms: {
        sent: logs?.filter(l => l.sms_sent).length || 0,
        delivered: logs?.filter(l => l.sms_status === 'delivered').length || 0,
        failed: logs?.filter(l => l.sms_status === 'failed').length || 0,
      },
      push: {
        sent: logs?.filter(l => l.push_sent).length || 0,
        delivered: logs?.filter(l => l.push_status === 'delivered').length || 0,
        failed: logs?.filter(l => l.push_status === 'failed').length || 0,
      },
      in_app: {
        sent: logs?.filter(l => l.in_app_sent).length || 0,
        read: 0, // Would need to query in_app_notifications
      },
      tasks: {
        created: tasks?.length || 0,
        completed: tasks?.filter(t => t.status === 'completed').length || 0,
        pending: tasks?.filter(t => t.status === 'pending').length || 0,
        overdue: tasks?.filter(t =>
          t.status === 'pending' && t.due_date && new Date(t.due_date) < now
        ).length || 0,
        avg_completion_hours: calculateAvgCompletion(tasks || []),
      },
      by_type: {
        transactional: 0,
        operational: 0,
        reminder: 0,
        marketing: 0,
      },
      recent_activity: [],
    }

    return NextResponse.json(stats)
  } catch (err: any) {
    console.error('Error fetching stats:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

function calculateAvgCompletion(tasks: any[]): number {
  const completed = tasks.filter(t => t.status === 'completed' && t.time_to_complete_minutes)
  if (completed.length === 0) return 0

  const totalMinutes = completed.reduce((sum, t) => sum + (t.time_to_complete_minutes || 0), 0)
  return (totalMinutes / completed.length) / 60 // Convert to hours
}
