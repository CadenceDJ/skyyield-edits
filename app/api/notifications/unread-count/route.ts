import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

export async function GET() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ count: 0 })
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const { data: user } = await supabase.from('users').select('id').eq('clerk_id', clerkId).single()
    if (!user) return NextResponse.json({ count: 0 })
    const { count } = await supabase.from('in_app_notifications').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('is_read', false).eq('is_archived', false)
    return NextResponse.json({ count: count || 0 })
  } catch { return NextResponse.json({ count: 0 }) }
}
