import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function POST(request: NextRequest, { params }: { params: Promise<{ runId: string; itemId: string }> }) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: user } = await supabase.from('users').select('roles, name').eq('clerk_user_id', userId).single()
    if (!user?.roles?.includes('admin')) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })

    const { runId, itemId } = await params
    const body = await request.json().catch(() => ({}))

    const { error } = await supabase
      .from('commission_run_items')
      .update({
        status: 'rejected',
        rejected_by_name: user.name || userId,
        rejected_at: new Date().toISOString(),
        rejection_reason: body.reason || null,
        status_changed_at: new Date().toISOString()
      })
      .eq('id', itemId)
      .eq('commission_run_id', runId)
      .in('status', ['calculated', 'adjusted', 'pending'])

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
