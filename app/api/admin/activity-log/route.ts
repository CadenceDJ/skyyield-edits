// app/api/admin/activity-log/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

interface UnifiedLogEntry {
  id: string
  source: string
  timestamp: string
  action: string
  category: string
  entityType: string
  entityId: string
  entityName: string
  description: string
  performedBy: string
  performedByName: string
  severity?: string
  status?: string
  metadata?: any
  oldValues?: any
  newValues?: any
}

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    // Check admin access
    const { data: user } = await supabase
      .from('users')
      .select('user_roles, is_admin')
      .eq('clerk_id', userId)
      .single()

    if (!user?.user_roles?.includes('admin') && !user?.is_admin) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const source = searchParams.get('source') || 'all'
    const page = parseInt(searchParams.get('page') || '1')
    const pageSize = parseInt(searchParams.get('pageSize') || '50')
    const entityType = searchParams.get('entityType')
    const category = searchParams.get('category')
    const search = searchParams.get('search')
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    const partnerId = searchParams.get('partnerId')

    const offset = (page - 1) * pageSize
    const logs: UnifiedLogEntry[] = []

    // Helper to build date filters
    const buildDateFilter = (query: any) => {
      if (from) query = query.gte('created_at', `${from}T00:00:00Z`)
      if (to) query = query.lte('created_at', `${to}T23:59:59Z`)
      return query
    }

    // Fetch from activity_log
    if (source === 'all' || source === 'activity' || source === 'automation') {
      let query = supabase
        .from('activity_log')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1)

      query = buildDateFilter(query)
      if (entityType && entityType !== 'all') query = query.eq('entity_type', entityType)
      // For automation source, filter by action_category = 'automation'
      if (source === 'automation') {
        query = query.eq('action_category', 'automation')
      } else if (category && category !== 'all') {
        query = query.eq('action_category', category)
      }
      if (partnerId) query = query.eq('entity_id', partnerId)
      if (search) query = query.or(`description.ilike.%${search}%,entity_name.ilike.%${search}%,action.ilike.%${search}%`)

      const { data: activityLogs } = await query

      activityLogs?.forEach(log => {
        logs.push({
          id: log.id,
          source: 'activity',
          timestamp: log.created_at,
          action: log.action || 'unknown',
          category: log.action_category || log.event_category || '',
          entityType: log.entity_type || '',
          entityId: log.entity_id || '',
          entityName: log.entity_name || '',
          description: log.description || '',
          performedBy: log.user_id || '',
          performedByName: log.user_email || 'System',
          severity: log.severity,
          oldValues: log.old_values,
          newValues: log.new_values,
          metadata: log.related_entities
        })
      })
    }

    // Fetch from email_log
    if (source === 'all' || source === 'email') {
      let query = supabase
        .from('email_log')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1)

      query = buildDateFilter(query)
      if (entityType && entityType !== 'all') query = query.eq('entity_type', entityType)
      if (partnerId) query = query.eq('entity_id', partnerId)
      if (search) query = query.or(`subject.ilike.%${search}%,to_email.ilike.%${search}%,to_name.ilike.%${search}%`)

      const { data: emailLogs } = await query

      emailLogs?.forEach(log => {
        logs.push({
          id: log.id,
          source: 'email',
          timestamp: log.created_at,
          action: 'email_sent',
          category: 'send',
          entityType: log.entity_type || 'email',
          entityId: log.entity_id || '',
          entityName: log.to_name || log.to_email || '',
          description: `${log.subject} → ${log.to_email}`,
          performedBy: '',
          performedByName: 'System',
          status: log.status,
          metadata: {
            template_id: log.template_id,
            resend_id: log.resend_id,
            delivered_at: log.delivered_at,
            opened_at: log.opened_at,
            error_message: log.error_message,
            ...log.metadata
          }
        })
      })
    }

    // Fetch from commission_audit_log
    if (source === 'all' || source === 'commission') {
      let query = supabase
        .from('commission_audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1)

      query = buildDateFilter(query)
      if (entityType && entityType !== 'all' && ['location_partner', 'referral_partner', 'channel_partner', 'relationship_partner', 'contractor'].includes(entityType)) {
        query = query.eq('partner_type', entityType)
      }
      if (category && category !== 'all') query = query.eq('event_category', category)
      if (partnerId) query = query.eq('partner_id', partnerId)
      if (search) query = query.or(`description.ilike.%${search}%,partner_name.ilike.%${search}%`)

      const { data: commissionLogs } = await query

      commissionLogs?.forEach(log => {
        logs.push({
          id: log.id,
          source: 'commission',
          timestamp: log.created_at,
          action: log.event_type || 'commission_event',
          category: log.event_category || '',
          entityType: log.partner_type || 'commission',
          entityId: log.partner_id || log.commission_run_id || '',
          entityName: log.partner_name || '',
          description: log.description || '',
          performedBy: log.performed_by || '',
          performedByName: log.performed_by_name || 'System',
          oldValues: log.old_values,
          newValues: log.new_values,
          metadata: {
            commission_run_id: log.commission_run_id,
            commission_run_item_id: log.commission_run_item_id,
            partner_payout_id: log.partner_payout_id,
            trolley_reference: log.trolley_reference,
            qbo_reference: log.qbo_reference,
            ...log.metadata
          }
        })
      })
    }

    // Fetch from notification_log
    if (source === 'all' || source === 'notification') {
      let query = supabase
        .from('notification_log')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1)

      query = buildDateFilter(query)
      if (search) query = query.ilike('message', `%${search}%`)

      const { data: notificationLogs } = await query

      notificationLogs?.forEach((log: any) => {
        logs.push({
          id: log.id,
          source: 'notification',
          timestamp: log.created_at,
          action: log.type || 'notification',
          category: log.category || 'notification',
          entityType: log.entity_type || 'notification',
          entityId: log.entity_id || '',
          entityName: log.recipient_name || log.recipient_email || '',
          description: log.message || log.title || '',
          performedBy: '',
          performedByName: 'System',
          status: log.status,
          metadata: log.metadata
        })
      })
    }

    // Fetch from consent_log
    if (source === 'all' || source === 'consent') {
      let query = supabase
        .from('consent_log')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1)

      query = buildDateFilter(query)

      const { data: consentLogs } = await query

      consentLogs?.forEach((log: any) => {
        logs.push({
          id: log.id,
          source: 'consent',
          timestamp: log.created_at,
          action: log.consent_type || 'consent',
          category: 'consent',
          entityType: 'user',
          entityId: log.user_id || '',
          entityName: log.user_email || '',
          description: `${log.consent_type}: ${log.granted ? 'Granted' : 'Revoked'}`,
          performedBy: log.user_id || '',
          performedByName: log.user_email || 'User',
          status: log.granted ? 'approved' : 'rejected',
          metadata: {
            ip_address: log.ip_address,
            user_agent: log.user_agent,
            ...log.metadata
          }
        })
      })
    }

    // Sort all logs by timestamp descending
    logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

    // Limit to pageSize
    const paginatedLogs = logs.slice(0, pageSize)

    return NextResponse.json({
      success: true,
      logs: paginatedLogs,
      page,
      pageSize,
      total: logs.length
    })

  } catch (error: any) {
    console.error('GET /api/admin/activity-log error:', error)
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to fetch activity logs'
    }, { status: 500 })
  }
}
