// app/api/admin/commissions/schedule/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Fetch current schedule settings
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { data: user } = await supabase
      .from('users')
      .select('user_roles, is_admin')
      .eq('clerk_id', userId)
      .single()

    if (!user?.user_roles?.includes('admin') && !user?.is_admin) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 })
    }

    const { data: settings, error } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'commission_schedule')
      .single()

    if (error && error.code !== 'PGRST116') {
      throw error
    }

    const defaultSettings = {
      enabled: false,
      dayOfMonth: 1,
      hour: 9,
      autoApprove: false,
      notifyAdmin: true
    }

    return NextResponse.json({
      success: true,
      settings: settings?.value || defaultSettings
    })

  } catch (error: any) {
    console.error('GET /api/admin/commissions/schedule error:', error)
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to fetch schedule settings'
    }, { status: 500 })
  }
}

// PUT - Update schedule settings
export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { data: user } = await supabase
      .from('users')
      .select('user_roles, is_admin, full_name')
      .eq('clerk_id', userId)
      .single()

    if (!user?.user_roles?.includes('admin') && !user?.is_admin) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { enabled, dayOfMonth, hour, autoApprove, notifyAdmin } = body

    if (dayOfMonth < 1 || dayOfMonth > 28) {
      return NextResponse.json({
        success: false,
        error: 'Day of month must be between 1 and 28'
      }, { status: 400 })
    }

    if (hour < 0 || hour > 23) {
      return NextResponse.json({
        success: false,
        error: 'Hour must be between 0 and 23'
      }, { status: 400 })
    }

    const settings = {
      enabled: Boolean(enabled),
      dayOfMonth: Number(dayOfMonth),
      hour: Number(hour),
      autoApprove: Boolean(autoApprove),
      notifyAdmin: Boolean(notifyAdmin),
      updatedAt: new Date().toISOString(),
      updatedBy: user.full_name || userId
    }

    const { error } = await supabase
      .from('system_settings')
      .upsert({
        key: 'commission_schedule',
        value: settings,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'key'
      })

    if (error) throw error

    return NextResponse.json({
      success: true,
      settings,
      message: 'Schedule settings saved'
    })

  } catch (error: any) {
    console.error('PUT /api/admin/commissions/schedule error:', error)
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to save schedule settings'
    }, { status: 500 })
  }
}
