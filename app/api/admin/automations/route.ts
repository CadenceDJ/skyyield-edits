import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - List automations with optional filters and stats
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const workflow = searchParams.get('workflow')
    const triggerType = searchParams.get('trigger_type')
    const includeInactive = searchParams.get('include_inactive') === 'true'

    // Build query
    let query = supabase
      .from('automations')
      .select('*')
      .order('workflow', { ascending: true })
      .order('sort_order', { ascending: true })

    // Apply filters
    if (!includeInactive) {
      query = query.eq('is_active', true)
    }

    if (workflow && workflow !== 'all') {
      query = query.eq('workflow', workflow)
    }

    if (triggerType && triggerType !== 'all') {
      query = query.eq('trigger_type', triggerType)
    }

    const { data: automations, error } = await query

    if (error) {
      console.error('[Automations API] Error fetching automations:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Get 30-day stats from automation_log
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

    const { data: logs, error: logsError } = await supabase
      .from('automation_log')
      .select('automation_id, status')
      .gte('created_at', thirtyDaysAgo)

    if (logsError) {
      console.error('[Automations API] Error fetching logs:', logsError)
    }

    // Calculate stats per automation
    const statsMap: Record<string, { total: number; success: number; failed: number }> = {}

    if (logs) {
      for (const log of logs) {
        if (!log.automation_id) continue

        if (!statsMap[log.automation_id]) {
          statsMap[log.automation_id] = { total: 0, success: 0, failed: 0 }
        }

        statsMap[log.automation_id].total++
        if (log.status === 'success') {
          statsMap[log.automation_id].success++
        } else if (log.status === 'failed') {
          statsMap[log.automation_id].failed++
        }
      }
    }

    // Attach stats to automations
    const automationsWithStats = (automations || []).map(automation => ({
      ...automation,
      stats: statsMap[automation.id] || { total: 0, success: 0, failed: 0 }
    }))

    return NextResponse.json({ automations: automationsWithStats })

  } catch (err) {
    console.error('[Automations API] Unexpected error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create new automation
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Look up internal user UUID from Clerk ID
    let internalUserId: string | null = null
    try {
      const { data: userRecord } = await supabase
        .from('users')
        .select('id')
        .eq('clerk_id', userId)
        .single()
      internalUserId = userRecord?.id || null
    } catch {
      // User may not be in users table yet
    }

    const body = await request.json()

    const { data: automation, error } = await supabase
      .from('automations')
      .insert({
        name: body.name,
        description: body.description,
        workflow: body.workflow,
        trigger_type: body.trigger_type,
        trigger_config: body.trigger_config || {},
        conditions: body.conditions || [],
        actions: body.actions || [],
        sort_order: body.sort_order || 0,
        is_active: body.is_active !== false,
        created_by: internalUserId
      })
      .select()
      .single()

    if (error) {
      console.error('[Automations API] Error creating automation:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ automation }, { status: 201 })

  } catch (err) {
    console.error('[Automations API] Unexpected error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT - Update automation
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()

    if (!body.id) {
      return NextResponse.json({ error: 'Missing automation id' }, { status: 400 })
    }

    // Build update object with only provided fields
    const updateData: Record<string, any> = {}

    if (body.name !== undefined) updateData.name = body.name
    if (body.description !== undefined) updateData.description = body.description
    if (body.workflow !== undefined) updateData.workflow = body.workflow
    if (body.trigger_type !== undefined) updateData.trigger_type = body.trigger_type
    if (body.trigger_config !== undefined) updateData.trigger_config = body.trigger_config
    if (body.conditions !== undefined) updateData.conditions = body.conditions
    if (body.actions !== undefined) updateData.actions = body.actions
    if (body.sort_order !== undefined) updateData.sort_order = body.sort_order
    if (body.is_active !== undefined) updateData.is_active = body.is_active

    const { data: automation, error } = await supabase
      .from('automations')
      .update(updateData)
      .eq('id', body.id)
      .select()
      .single()

    if (error) {
      console.error('[Automations API] Error updating automation:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ automation })

  } catch (err) {
    console.error('[Automations API] Unexpected error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE - Delete automation
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Missing automation id' }, { status: 400 })
    }

    const { error } = await supabase
      .from('automations')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('[Automations API] Error deleting automation:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })

  } catch (err) {
    console.error('[Automations API] Unexpected error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
