// =============================================================================
// app/api/user-preferences/route.ts
// User Preferences API - Store and retrieve user-specific settings
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Retrieve a user preference
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const key = searchParams.get('key')
    const allForUser = searchParams.get('all') === 'true'

    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 })
    }

    // Get all preferences for user
    if (allForUser) {
      const { data, error } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId)

      if (error) {
        console.error('Get user preferences error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        preferences: data || [],
      })
    }

    // Get specific preference
    if (!key) {
      return NextResponse.json({ error: 'key required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .eq('preference_key', key)
      .single()

    if (error && error.code !== 'PGRST116') {
      console.error('Get user preference error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      value: data?.preference_value || null,
    })
  } catch (error) {
    console.error('GET /api/user-preferences error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Save a user preference
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, key, value } = body

    if (!userId || !key) {
      return NextResponse.json({ error: 'userId and key required' }, { status: 400 })
    }

    // Upsert the preference
    const { data, error } = await supabase
      .from('user_preferences')
      .upsert({
        user_id: userId,
        preference_key: key,
        preference_value: value,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,preference_key',
      })
      .select()
      .single()

    if (error) {
      console.error('Save user preference error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      preference: data,
    })
  } catch (error) {
    console.error('POST /api/user-preferences error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Remove a user preference
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const key = searchParams.get('key')

    if (!userId || !key) {
      return NextResponse.json({ error: 'userId and key required' }, { status: 400 })
    }

    const { error } = await supabase
      .from('user_preferences')
      .delete()
      .eq('user_id', userId)
      .eq('preference_key', key)

    if (error) {
      console.error('Delete user preference error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('DELETE /api/user-preferences error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
