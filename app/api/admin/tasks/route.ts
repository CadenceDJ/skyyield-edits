import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const category = searchParams.get('category')
    const priority = searchParams.get('priority')
    const assignedTo = searchParams.get('assigned_to')
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    // Build query
    let query = supabase
      .from('user_activities')
      .select('*', { count: 'exact' })
      .eq('activity_type', 'task')

    // Apply filters
    if (status) {
      query = query.eq('status', status)
    }
    if (category) {
      query = query.eq('category', category)
    }
    if (priority) {
      query = query.eq('priority', priority)
    }
    if (assignedTo) {
      query = query.eq('assigned_to', assignedTo)
    }

    // Apply pagination and ordering
    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    const { data: tasks, error, count } = await query

    if (error) {
      console.error('Error fetching tasks:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Calculate task summary counts
    const now = new Date().toISOString()

    const [pendingResult, inProgressResult, completedResult, overdueResult] = await Promise.all([
      supabase
        .from('user_activities')
        .select('id', { count: 'exact', head: true })
        .eq('activity_type', 'task')
        .eq('status', 'pending'),
      supabase
        .from('user_activities')
        .select('id', { count: 'exact', head: true })
        .eq('activity_type', 'task')
        .eq('status', 'in_progress'),
      supabase
        .from('user_activities')
        .select('id', { count: 'exact', head: true })
        .eq('activity_type', 'task')
        .eq('status', 'completed'),
      supabase
        .from('user_activities')
        .select('id', { count: 'exact', head: true })
        .eq('activity_type', 'task')
        .in('status', ['pending', 'in_progress'])
        .lt('due_date', now)
    ])

    const summary = {
      total: (pendingResult.count || 0) + (inProgressResult.count || 0) + (completedResult.count || 0),
      pending: pendingResult.count || 0,
      in_progress: inProgressResult.count || 0,
      completed: completedResult.count || 0,
      overdue: overdueResult.count || 0
    }

    return NextResponse.json({
      tasks: tasks || [],
      total: count || 0,
      hasMore: offset + limit < (count || 0),
      summary
    })
  } catch (err: any) {
    console.error('Error in tasks GET:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      title,
      description,
      category,
      priority = 'medium',
      assigned_to,
      due_date,
      metadata
    } = body

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    }

    const { data: task, error } = await supabase
      .from('user_activities')
      .insert({
        activity_type: 'task',
        title,
        description,
        category,
        priority,
        assigned_to,
        due_date,
        status: 'pending',
        created_by: userId,
        metadata
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating task:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ task })
  } catch (err: any) {
    console.error('Error in tasks POST:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'Task ID is required' }, { status: 400 })
    }

    // If completing a task, set completed_at
    if (updates.status === 'completed' && !updates.completed_at) {
      updates.completed_at = new Date().toISOString()
    }

    // If reopening a task, clear completed_at
    if (updates.status && updates.status !== 'completed') {
      updates.completed_at = null
    }

    updates.updated_at = new Date().toISOString()

    const { data: task, error } = await supabase
      .from('user_activities')
      .update(updates)
      .eq('id', id)
      .eq('activity_type', 'task')
      .select()
      .single()

    if (error) {
      console.error('Error updating task:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ task })
  } catch (err: any) {
    console.error('Error in tasks PUT:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Task ID is required' }, { status: 400 })
    }

    const { error } = await supabase
      .from('user_activities')
      .delete()
      .eq('id', id)
      .eq('activity_type', 'task')

    if (error) {
      console.error('Error deleting task:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('Error in tasks DELETE:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
