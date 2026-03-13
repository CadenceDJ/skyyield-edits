import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const referrerId = searchParams.get('referrerId')
    const partnerType = searchParams.get('partnerType')
    const includeCompleted = searchParams.get('includeCompleted') === 'true'

    const now = new Date()

    // PART 1: Get tasks from user_activities
    let tasksQuery = supabase
      .from('user_activities')
      .select('id, title, description, entity_type, entity_id, status, due_date, priority, severity, created_at, notification_key, referrer_id, is_archived')
      .eq('activity_type', 'task')
      .eq('is_archived', false)

    if (!includeCompleted) {
      tasksQuery = tasksQuery.eq('status', 'pending')
    }

    if (referrerId) {
      tasksQuery = tasksQuery.eq('referrer_id', referrerId)
    }

    const { data: tasks, error: tasksError } = await tasksQuery.order('due_date', { ascending: true, nullsFirst: false })

    if (tasksError) {
      console.error('Tasks query error:', tasksError)
    }

    // Get partner info for tasks (to enrich with company name, email)
    const entityIds = Array.from(new Set((tasks || []).map(t => t.entity_id).filter(Boolean)))
    let partnerInfoMap: Record<string, { name: string; email: string; pipeline_stage: string }> = {}

    if (entityIds.length > 0) {
      const { data: partnerInfo } = await supabase
        .from('location_partners')
        .select('id, company_legal_name, dba_name, contact_email, pipeline_stage')
        .in('id', entityIds)

      if (partnerInfo) {
        partnerInfoMap = partnerInfo.reduce((acc, p) => {
          acc[p.id] = {
            name: p.company_legal_name || p.dba_name || 'Unknown',
            email: p.contact_email || '',
            pipeline_stage: p.pipeline_stage || ''
          }
          return acc
        }, {} as Record<string, { name: string; email: string; pipeline_stage: string }>)
      }
    }

    // Map tasks to follow-up format with partner enrichment
    const taskFollowUps = (tasks || []).map(t => {
      const createdAt = new Date(t.created_at)
      const daysSince = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24))
      const dueDate = t.due_date ? new Date(t.due_date) : null
      const isOverdue = dueDate && dueDate < now && t.status === 'pending'
      const partnerInfo = partnerInfoMap[t.entity_id]

      return {
        id: t.id,
        type: 'task',
        partner_id: t.entity_id,
        name: t.title || 'Task',
        description: t.description,
        entity_type: t.entity_type,
        entity_id: t.entity_id,
        pipeline_stage: partnerInfo?.pipeline_stage || null,
        created_at: t.created_at,
        due_date: t.due_date,
        last_activity_at: t.created_at,
        days_since_activity: daysSince,
        priority: t.priority || t.severity || 'normal',
        notification_key: t.notification_key,
        reason: isOverdue ? 'Overdue task' : t.title || 'Pending task',
        is_overdue: isOverdue,
        status: t.status,
        // Enriched partner info
        company_name: partnerInfo?.name || null,
        email: partnerInfo?.email || null,
        referrer_id: t.referrer_id
      }
    })

    // PART 2: Get idle partners from location_partners (partners not in active stage)
    let partnersQuery = supabase
      .from('location_partners')
      .select('id, partner_id, company_legal_name, dba_name, contact_email, pipeline_stage, created_at, updated_at, referred_by_partner_id')
      .neq('pipeline_stage', 'active')

    if (referrerId) {
      partnersQuery = partnersQuery.eq('referred_by_partner_id', referrerId)
    }

    const { data: partners, error: partnersError } = await partnersQuery.order('updated_at', { ascending: true, nullsFirst: true })

    if (partnersError) {
      console.error('Partners query error:', partnersError)
    }

    // Map partners to follow-up format
    const partnerFollowUps = (partners || []).map(p => {
      const lastActivity = p.updated_at ? new Date(p.updated_at) : new Date(p.created_at)
      const daysSince = Math.floor((now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60 * 24))

      // Determine reason and priority based on stage and idle time
      let reason = ''
      let priority = 'normal'

      if (daysSince > 30) {
        reason = 'Critical: No activity for 30+ days'
        priority = 'urgent'
      } else if (daysSince > 14) {
        reason = 'Stale: No activity for 14+ days'
        priority = 'high'
      } else if (p.pipeline_stage === 'pending') {
        reason = 'Stuck in pending stage'
        priority = daysSince > 3 ? 'high' : 'normal'
      } else if (p.pipeline_stage === 'onboarding') {
        reason = 'Onboarding not complete'
        priority = daysSince > 7 ? 'high' : 'normal'
      } else if (p.pipeline_stage === 'trial') {
        reason = 'Trial period - check progress'
      } else if (daysSince > 7) {
        reason = 'No recent activity'
      } else {
        reason = 'Routine check-in'
      }

      return {
        id: p.id,
        type: 'partner',
        partner_id: p.partner_id,
        name: p.company_legal_name || p.dba_name || 'Unknown Partner',
        company_name: p.company_legal_name || p.dba_name,
        email: p.contact_email,
        entity_type: 'location_partner',
        entity_id: p.id,
        pipeline_stage: p.pipeline_stage,
        created_at: p.created_at,
        last_activity_at: p.updated_at || p.created_at,
        days_since_activity: daysSince,
        priority,
        reason,
        referred_by: p.referred_by_partner_id,
        is_overdue: false,
        status: 'idle'
      }
    })

    // Filter partners: only show those idle > 7 days OR stuck in pending/onboarding
    const filteredPartnerFollowUps = partnerFollowUps.filter(f =>
      f.days_since_activity > 7 ||
      ['pending', 'onboarding'].includes(f.pipeline_stage || '')
    )

    // Combine all follow-ups
    const allFollowUps = [...taskFollowUps, ...filteredPartnerFollowUps]

    // Sort by: overdue first, then priority, then days idle
    allFollowUps.sort((a, b) => {
      // Overdue tasks first
      if (a.is_overdue && !b.is_overdue) return -1
      if (!a.is_overdue && b.is_overdue) return 1

      // Then by priority
      const priorityOrder: Record<string, number> = { urgent: 0, critical: 0, high: 1, normal: 2, low: 3 }
      const aPriority = priorityOrder[a.priority] ?? 2
      const bPriority = priorityOrder[b.priority] ?? 2
      if (aPriority !== bPriority) return aPriority - bPriority

      // Then by days since activity (more days = higher priority)
      return b.days_since_activity - a.days_since_activity
    })

    // Calculate stats
    const overdueCount = taskFollowUps.filter(t => t.is_overdue).length
    const urgentCount = allFollowUps.filter(f => f.priority === 'urgent' || f.priority === 'critical').length
    const pendingTasks = taskFollowUps.filter(t => t.status === 'pending').length
    const completedTasks = taskFollowUps.filter(t => t.status === 'completed').length

    return NextResponse.json({
      success: true,
      followUps: allFollowUps,
      tasks: taskFollowUps,
      partners: filteredPartnerFollowUps,
      stats: {
        totalCount: allFollowUps.length,
        taskCount: taskFollowUps.length,
        partnerCount: filteredPartnerFollowUps.length,
        overdueCount,
        urgentCount,
        pendingTasks,
        completedTasks
      }
    })

  } catch (error) {
    console.error('Follow-ups API error:', error)
    return NextResponse.json({ success: false, error: 'Failed to fetch follow-ups' }, { status: 500 })
  }
}
