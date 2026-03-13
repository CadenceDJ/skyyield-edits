import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/client'
import { auth } from '@clerk/nextjs/server'

export async function GET(request: NextRequest) {
  try {
    const { userId: clerkUserId } = await auth()
    if (!clerkUserId) {
      return NextResponse.json({ notifications: [], total: 0, unread: 0, hasMore: false })
    }

    const supabase = getSupabaseAdmin()

    // First, get the user's UUID from their Clerk ID
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkUserId)
      .single()

    // If user doesn't exist in our database yet, return empty
    if (userError || !user) {
      return NextResponse.json({ notifications: [], total: 0, unread: 0, hasMore: false })
    }

    const userUuid = user.id
    const { searchParams } = new URL(request.url)

    // Parse query params
    const limit = parseInt(searchParams.get('limit') || '20')
    const offset = parseInt(searchParams.get('offset') || '0')
    const unreadOnly = searchParams.get('unread') === 'true'
    const category = searchParams.get('category')

    // Build query for notifications using the actual UUID
    let query = supabase
      .from('in_app_notifications')
      .select('*', { count: 'exact' })
      .eq('user_id', userUuid)
      .eq('is_archived', false)

    // Filter by unread if requested
    if (unreadOnly) {
      query = query.eq('is_read', false)
    }

    // Filter by category if provided
    if (category) {
      query = query.eq('category', category)
    }

    // Apply pagination and ordering
    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    const { data: notifications, error, count } = await query

    if (error) throw error

    // Get unread count separately
    const { count: unreadCount } = await supabase
      .from('in_app_notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userUuid)
      .eq('is_archived', false)
      .eq('is_read', false)

    const total = count || 0
    const hasMore = offset + limit < total

    return NextResponse.json({
      notifications: notifications || [],
      total,
      unread: unreadCount || 0,
      hasMore
    })
  } catch (err: any) {
    console.error('Error fetching notifications:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { userId: clerkUserId } = await auth()
    if (!clerkUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = getSupabaseAdmin()

    // First, get the user's UUID from their Clerk ID
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkUserId)
      .single()

    if (userError || !user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userUuid = user.id
    const body = await request.json()
    const { action, notificationIds } = body

    if (!action) {
      return NextResponse.json({ error: 'Action is required' }, { status: 400 })
    }

    let error

    switch (action) {
      case 'read':
        if (!notificationIds || notificationIds.length === 0) {
          return NextResponse.json({ error: 'notificationIds required for read action' }, { status: 400 })
        }
        ({ error } = await supabase
          .from('in_app_notifications')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('user_id', userUuid)
          .in('id', notificationIds))
        break

      case 'dismiss':
        if (!notificationIds || notificationIds.length === 0) {
          return NextResponse.json({ error: 'notificationIds required for dismiss action' }, { status: 400 })
        }
        ({ error } = await supabase
          .from('in_app_notifications')
          .update({ is_archived: true })
          .eq('user_id', userUuid)
          .in('id', notificationIds))
        break

      case 'read_all':
        ({ error } = await supabase
          .from('in_app_notifications')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('user_id', userUuid)
          .eq('is_read', false))
        break

      case 'dismiss_all':
        ({ error } = await supabase
          .from('in_app_notifications')
          .update({ is_archived: true })
          .eq('user_id', userUuid)
          .eq('is_archived', false))
        break

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 })
    }

    if (error) {
      console.error('Error updating notifications:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('Error updating notifications:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
