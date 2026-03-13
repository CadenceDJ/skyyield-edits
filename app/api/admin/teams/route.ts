import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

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
    const activeOnly = searchParams.get('active') !== 'false'

    let query = supabase
      .from('admin_teams')
      .select('*')
      .order('team_name')

    if (activeOnly) {
      query = query.eq('is_active', true)
    }

    const { data: teams, error } = await query

    if (error) throw error

    return NextResponse.json({ teams: teams || [] })
  } catch (error: any) {
    console.error('Error fetching teams:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if user is admin
    const { data: user } = await supabase
      .from('users')
      .select('is_admin')
      .eq('id', userId)
      .single()

    if (!user?.is_admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { team_code, team_name, description, member_user_ids, team_email } = body

    if (!team_code || !team_name) {
      return NextResponse.json({ error: 'team_code and team_name are required' }, { status: 400 })
    }

    const { data: team, error } = await supabase
      .from('admin_teams')
      .insert({
        team_code,
        team_name,
        description,
        member_user_ids: member_user_ids || [],
        team_email,
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ team })
  } catch (error: any) {
    console.error('Error creating team:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if user is admin
    const { data: user } = await supabase
      .from('users')
      .select('is_admin')
      .eq('id', userId)
      .single()

    if (!user?.is_admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'Team ID required' }, { status: 400 })
    }

    const { data: team, error } = await supabase
      .from('admin_teams')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ team })
  } catch (error: any) {
    console.error('Error updating team:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
