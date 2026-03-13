// app/api/admin/settings/role-permissions/route.ts
// Single master list of tabs - permissions control which roles see what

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
    const role = searchParams.get('role')

    // Fetch master tab list (admin tabs only now)
    const { data: tabs, error: tabsError } = await supabase
      .from('portal_tabs')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')

    if (tabsError) throw tabsError

    // Fetch permissions
    let permQuery = supabase.from('role_tab_permissions').select('*')
    if (role) permQuery = permQuery.eq('role', role)

    const { data: permissions, error: permError } = await permQuery
    if (permError) throw permError

    // Normalize permissions to use tab_key for frontend compatibility
    const normalizedPermissions = (permissions || []).map(p => ({
      ...p,
      tab_key: p.tab_id // Use tab_id as tab_key for frontend
    }))

    console.log('[role-permissions] GET:', { role, permissionsCount: normalizedPermissions.length })

    return NextResponse.json({
      tabs: tabs || [],
      permissions: normalizedPermissions,
    })
  } catch (error: any) {
    console.error('[role-permissions] GET error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { role, tab_key, can_view, can_edit } = await request.json()
    console.log('[role-permissions] POST request:', { role, tab_key, can_view, can_edit })

    if (!role || !tab_key) return NextResponse.json({ error: 'Role and tab_key required' }, { status: 400 })

    const { data, error } = await supabase
      .from('role_tab_permissions')
      .upsert({
        role,
        tab_id: tab_key, // Use tab_id as the primary column
        can_view: can_view ?? true,
        can_edit: can_edit ?? false,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'role,tab_id' })
      .select()
      .single()

    if (error) {
      console.error('[role-permissions] POST error:', error)
      throw error
    }

    console.log('[role-permissions] POST success:', data)
    return NextResponse.json({ permission: data })
  } catch (error: any) {
    console.error('[role-permissions] POST exception:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { role, permissions } = await request.json()
    console.log('[role-permissions] PUT request:', { role, permissions })

    if (!role || !Array.isArray(permissions)) {
      return NextResponse.json({ error: 'Role and permissions array required' }, { status: 400 })
    }

    const updates = permissions.map(p => ({
      role,
      tab_id: p.tab_key, // Use tab_id as the primary column
      can_view: p.can_view ?? true,
      can_edit: p.can_edit ?? false,
      updated_at: new Date().toISOString(),
    }))

    console.log('[role-permissions] Upserting:', updates)

    // Use role,tab_id as the conflict target (matching table's unique constraint)
    const { data, error } = await supabase
      .from('role_tab_permissions')
      .upsert(updates, { onConflict: 'role,tab_id' })
      .select()

    if (error) {
      console.error('[role-permissions] PUT error:', error)
      throw error
    }

    console.log('[role-permissions] PUT success:', data)
    return NextResponse.json({ permissions: data })
  } catch (error: any) {
    console.error('[role-permissions] PUT exception:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const role = searchParams.get('role')
    const tabKey = searchParams.get('tab_key')

    if (!role || !tabKey) return NextResponse.json({ error: 'Role and tab_key required' }, { status: 400 })

    const { error } = await supabase
      .from('role_tab_permissions')
      .delete()
      .eq('role', role)
      .eq('tab_key', tabKey)

    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
