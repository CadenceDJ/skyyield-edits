// app/api/user/tab-folders/route.ts

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Fetch user's tab folders
export async function GET(request: Request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const portalType = searchParams.get('portalType')

    let query = supabase
      .from('user_tab_folders')
      .select('*')
      .eq('clerk_user_id', userId)
      .order('sort_order', { ascending: true })

    if (portalType) {
      query = query.eq('portal_type', portalType)
    }

    const { data, error } = await query

    if (error) {
      console.error('Error fetching tab folders:', error)
      return NextResponse.json({ error: 'Failed to fetch folders' }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: data || [] })
  } catch (error) {
    console.error('GET tab folders error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create folder
export async function POST(request: Request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, portalType } = body

    if (!name || !portalType) {
      return NextResponse.json({ error: 'name and portalType required' }, { status: 400 })
    }

    // Get next sort order
    const { data: existing } = await supabase
      .from('user_tab_folders')
      .select('sort_order')
      .eq('clerk_user_id', userId)
      .eq('portal_type', portalType)
      .order('sort_order', { ascending: false })
      .limit(1)

    const nextOrder = (existing?.[0]?.sort_order || 0) + 1

    const folderData = {
      id: crypto.randomUUID(),
      clerk_user_id: userId,
      portal_type: portalType,
      name: name.trim(),
      tabs: [],
      is_open: true,
      sort_order: nextOrder,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }

    const { data, error } = await supabase
      .from('user_tab_folders')
      .insert(folderData)
      .select()
      .single()

    if (error) {
      console.error('Error creating folder:', error)
      return NextResponse.json({ error: 'Failed to create folder' }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('POST tab folder error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - Update folder
export async function PUT(request: Request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { id, name, tabs, is_open, sort_order } = body

    if (!id) {
      return NextResponse.json({ error: 'Folder id required' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing } = await supabase
      .from('user_tab_folders')
      .select('clerk_user_id')
      .eq('id', id)
      .single()

    if (!existing || existing.clerk_user_id !== userId) {
      return NextResponse.json({ error: 'Folder not found or access denied' }, { status: 404 })
    }

    const updates: Record<string, any> = { updated_at: new Date().toISOString() }
    if (name !== undefined) updates.name = name.trim()
    if (tabs !== undefined) updates.tabs = tabs
    if (is_open !== undefined) updates.is_open = is_open
    if (sort_order !== undefined) updates.sort_order = sort_order

    const { data, error } = await supabase
      .from('user_tab_folders')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('Error updating folder:', error)
      return NextResponse.json({ error: 'Failed to update folder' }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('PUT tab folder error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Delete folder
export async function DELETE(request: Request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Folder id required' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing } = await supabase
      .from('user_tab_folders')
      .select('clerk_user_id')
      .eq('id', id)
      .single()

    if (!existing || existing.clerk_user_id !== userId) {
      return NextResponse.json({ error: 'Folder not found or access denied' }, { status: 404 })
    }

    const { error } = await supabase
      .from('user_tab_folders')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('Error deleting folder:', error)
      return NextResponse.json({ error: 'Failed to delete folder' }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: 'Folder deleted' })
  } catch (error) {
    console.error('DELETE tab folder error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
