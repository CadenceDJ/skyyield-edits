import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

export async function GET() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const { data: user } = await supabase.from('users').select('id, email').eq('clerk_id', clerkId).single()
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    let { data: prefs } = await supabase.from('notification_preferences').select('*').eq('user_id', user.id).single()
    if (!prefs) {
      const defaults = { user_id: user.id, email: user.email, email_transactional: true, email_operational: true, email_reminders: true, email_marketing: false, sms_transactional: false, sms_operational: false, sms_reminders: false, sms_marketing: false, sms_consent: false, push_transactional: true, push_operational: true, push_reminders: true, push_marketing: false, push_enabled: false, quiet_hours_enabled: false, quiet_hours_start: '22:00', quiet_hours_end: '08:00', quiet_hours_timezone: 'America/New_York' }
      const { data: newPrefs } = await supabase.from('notification_preferences').insert(defaults).select().single()
      prefs = newPrefs || defaults
    }
    return NextResponse.json({ preferences: prefs })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const body = await request.json()
    const { data: user } = await supabase.from('users').select('id').eq('clerk_id', clerkId).single()
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
    const { id, user_id, created_at, ...updateData } = body
    const { data } = await supabase.from('notification_preferences').update({ ...updateData, updated_at: new Date().toISOString() }).eq('user_id', user.id).select().single()
    return NextResponse.json({ preferences: data })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
