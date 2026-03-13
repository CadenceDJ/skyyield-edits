// app/api/admin/settings/portal-tabs/route.ts
// CRUD for portal_tabs table

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const portal = searchParams.get('portal')
    const includeInactive = searchParams.get('include_inactive') === 'true'

    let query = supabase.from('portal_tabs').select('*').order('portal').order('sort_order')

    if (portal) query = query.eq('portal', portal)
    if (!includeInactive) query = query.eq('is_active', true)

    const { data, error } = await query
    if (error) throw error

    return NextResponse.json({ tabs: data || [] })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json()
    const { tab_key, tab_name, portal, section, icon, sort_order, description } = body

    if (!tab_key || !tab_name || !portal || !section) {
      return NextResponse.json({ error: 'tab_key, tab_name, portal, and section are required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('portal_tabs')
      .insert({ tab_key, tab_name, portal, section, icon: icon || 'Circle', sort_order: sort_order || 99, description, is_active: true })
      .select()
      .single()

    if (error) {
      if (error.code === '23505') return NextResponse.json({ error: 'Tab key already exists' }, { status: 409 })
      throw error
    }

    return NextResponse.json({ tab: data })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json()
    const { id, tab_key, tab_name, portal, section, icon, sort_order, is_active, description } = body

    if (!id && !tab_key) return NextResponse.json({ error: 'id or tab_key required' }, { status: 400 })

    const updates: Record<string, any> = { updated_at: new Date().toISOString() }
    if (tab_name !== undefined) updates.tab_name = tab_name
    if (portal !== undefined) updates.portal = portal
    if (section !== undefined) updates.section = section
    if (icon !== undefined) updates.icon = icon
    if (sort_order !== undefined) updates.sort_order = sort_order
    if (is_active !== undefined) updates.is_active = is_active
    if (description !== undefined) updates.description = description

    let query = supabase.from('portal_tabs').update(updates)
    if (id) query = query.eq('id', id)
    else query = query.eq('tab_key', tab_key)

    const { data, error } = await query.select().single()
    if (error) throw error

    return NextResponse.json({ tab: data })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const tabKey = searchParams.get('tab_key')
    const hardDelete = searchParams.get('hard') === 'true'

    if (!tabKey) return NextResponse.json({ error: 'tab_key required' }, { status: 400 })

    if (hardDelete) {
      await supabase.from('portal_tabs').delete().eq('tab_key', tabKey)
      await supabase.from('role_tab_permissions').delete().eq('tab_key', tabKey)
    } else {
      await supabase.from('portal_tabs').update({ is_active: false }).eq('tab_key', tabKey)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
