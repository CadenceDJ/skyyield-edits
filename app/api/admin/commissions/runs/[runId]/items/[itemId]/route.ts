import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function PUT(request: NextRequest, { params }: { params: Promise<{ runId: string; itemId: string }> }) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: user } = await supabase.from('users').select('user_roles, full_name, email, is_admin').eq('clerk_id', userId).single()
    if (!(user?.is_admin || user?.user_roles?.includes('admin') || user?.user_roles?.includes('super_admin'))) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })

    const { runId, itemId } = await params
    const body = await request.json()
    const { rate, notes, status } = body

    // Get current item
    const { data: item } = await supabase.from('commission_run_items').select('*').eq('id', itemId).eq('commission_run_id', runId).single()
    if (!item) return NextResponse.json({ error: 'Item not found' }, { status: 404 })

    // Only block editing items that are actively processing or already paid
    if (['processing', 'paid'].includes(item.status)) {
      return NextResponse.json({ error: 'Cannot edit items that are processing or already paid' }, { status: 400 })
    }

    // Calculate new net amount if rate changed
    const updates: any = { notes }
    if (status) updates.status = status
    if (rate !== undefined && rate !== item.commission_rate) {
      updates.commission_rate = rate
      updates.net_amount = (item.gross_amount * rate / 100).toFixed(2)
      updates.original_rate = item.commission_rate
      updates.rate_adjusted_by = user.full_name || user.email || userId
      updates.rate_adjusted_at = new Date().toISOString()
    }

    const { data: updated, error } = await supabase
      .from('commission_run_items')
      .update(updates)
      .eq('id', itemId)
      .select()
      .single()

    if (error) throw error

    // Log the change
    await supabase.from('commission_audit_log').insert({
      event_type: 'item_edited',
      event_category: 'review',
      commission_run_id: runId,
      commission_item_id: itemId,
      partner_id: item.partner_id,
      partner_type: item.partner_type,
      description: `Commission rate adjusted from ${item.commission_rate}% to ${rate}%`,
      old_values: { rate: item.commission_rate, net_amount: item.net_amount },
      new_values: { rate: updates.commission_rate, net_amount: updates.net_amount },
      performed_by: userId,
      performed_by_name: user.full_name || user.email || 'Admin'
    })

    return NextResponse.json({ success: true, item: updated })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
