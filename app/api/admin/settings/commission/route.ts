import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { data: user } = await supabase.from('users').select('roles').eq('clerk_user_id', userId).single()
    if (!user?.roles?.includes('admin')) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    const { data: settings, error } = await supabase.from('commission_settings').select('*').limit(1).single()
    if (error) throw error
    return NextResponse.json({ success: true, settings })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { data: user } = await supabase.from('users').select('roles').eq('clerk_user_id', userId).single()
    if (!user?.roles?.includes('admin')) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    const body = await request.json()
    const { data: existing } = await supabase.from('commission_settings').select('id').limit(1).single()
    if (!existing) return NextResponse.json({ error: 'No commission settings found' }, { status: 404 })
    const { data, error } = await supabase.from('commission_settings').update(body).eq('id', existing.id).select().single()
    if (error) throw error
    return NextResponse.json({ success: true, settings: data })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { data: user } = await supabase.from('users').select('roles').eq('clerk_user_id', userId).single()
    if (!user?.roles?.includes('admin')) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    const { action, period } = await request.json()
    if (action !== 'calculate') return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    const now = new Date()
    const targetPeriod = period || `${now.getFullYear()}-${String(now.getMonth()).padStart(2, '0')}`
    const { data: existingRun } = await supabase.from('commission_runs').select('id').eq('period', targetPeriod).single()
    if (existingRun) return NextResponse.json({ error: `Run exists for ${targetPeriod}` }, { status: 409 })
    return NextResponse.json({ success: true, message: `Calculation triggered for ${targetPeriod}` })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
