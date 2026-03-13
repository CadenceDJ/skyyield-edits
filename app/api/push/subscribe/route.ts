import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const subscription = await request.json()

    if (!subscription?.endpoint || !subscription?.keys) {
      return NextResponse.json({ error: 'Invalid subscription data' }, { status: 400 })
    }

    const { error } = await supabase
      .from('notification_preferences')
      .upsert({
        user_id: userId,
        push_enabled: true,
        push_subscription: subscription,
        push_enabled_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' })

    if (error) {
      console.error('Error saving push subscription:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    await supabase.from('consent_log').insert({
      user_id: userId,
      consent_type: 'push',
      action: 'granted',
      new_value: true,
      ip_address: request.headers.get('x-forwarded-for') || 'unknown',
      user_agent: request.headers.get('user-agent') || 'unknown',
      source: 'push_subscription_manager'
    })

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('Push subscription error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { error } = await supabase
      .from('notification_preferences')
      .update({
        push_enabled: false,
        push_subscription: null,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId)

    if (error) {
      console.error('Error removing push subscription:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    await supabase.from('consent_log').insert({
      user_id: userId,
      consent_type: 'push',
      action: 'revoked',
      new_value: false,
      ip_address: request.headers.get('x-forwarded-for') || 'unknown',
      user_agent: request.headers.get('user-agent') || 'unknown',
      source: 'push_subscription_manager'
    })

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('Push unsubscribe error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
