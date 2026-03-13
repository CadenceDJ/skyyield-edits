// lib/notifications/in-app.ts

import { getSupabaseAdmin } from '@/lib/supabase/client'
import type { InAppNotification } from './types'

interface CreateInAppOptions {
  title: string
  body: string
  icon?: string
  actionUrl?: string
  notificationKey?: string
  entityType?: string
  entityId?: string
  priority?: 'low' | 'normal' | 'high' | 'urgent'
}

export async function createInAppNotification(
  userId: string,
  options: CreateInAppOptions
): Promise<{ sent: boolean; id?: string; error?: string }> {
  try {
    const supabase = getSupabaseAdmin()

    const { data, error } = await supabase
      .from('in_app_notifications')
      .insert({
        user_id: userId,
        title: options.title,
        body: options.body,
        icon: options.icon || 'bell',
        action_url: options.actionUrl,
        notification_key: options.notificationKey,
        entity_type: options.entityType,
        entity_id: options.entityId,
        priority: options.priority || 'normal',
        is_read: false,
        is_archived: false
      })
      .select('id')
      .single()

    if (error) {
      return { sent: false, error: error.message }
    }

    return { sent: true, id: data.id }
  } catch (err: any) {
    return { sent: false, error: err.message }
  }
}

export async function markAsRead(notificationId: string, userId: string): Promise<boolean> {
  try {
    const supabase = getSupabaseAdmin()
    const { error } = await supabase
      .from('in_app_notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('user_id', userId)
    return !error
  } catch {
    return false
  }
}

export async function markAllAsRead(userId: string): Promise<number> {
  try {
    const supabase = getSupabaseAdmin()
    const { data } = await supabase
      .from('in_app_notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('is_read', false)
      .select('id')
    return data?.length || 0
  } catch {
    return 0
  }
}

export async function getUnreadCount(userId: string): Promise<number> {
  try {
    const supabase = getSupabaseAdmin()
    const { count } = await supabase
      .from('in_app_notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false)
      .eq('is_archived', false)
    return count || 0
  } catch {
    return 0
  }
}

export async function getNotifications(
  userId: string,
  options?: { limit?: number; includeRead?: boolean }
): Promise<InAppNotification[]> {
  try {
    const supabase = getSupabaseAdmin()

    let query = supabase
      .from('in_app_notifications')
      .select('*')
      .eq('user_id', userId)
      .eq('is_archived', false)
      .order('created_at', { ascending: false })

    if (!options?.includeRead) {
      query = query.or('is_read.eq.false,read_at.gte.' + new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
    }

    if (options?.limit) {
      query = query.limit(options.limit)
    }

    const { data } = await query
    return data || []
  } catch {
    return []
  }
}
