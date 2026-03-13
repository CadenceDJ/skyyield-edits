import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const partnerId = searchParams.get('partnerId')
    const partnerType = searchParams.get('partnerType')

    if (!partnerId || !partnerType) {
      return NextResponse.json({ success: true, commissions: [], payments: [], summary: { totalEarned: 0, totalPaid: 0, pendingPayment: 0 } })
    }

    const { data: commissions } = await supabase.from('commission_run_items')
      .select('*').eq('partner_id', partnerId).eq('partner_type', partnerType)
      .order('created_at', { ascending: false }).limit(50)

    const { data: payouts } = await supabase.from('partner_payouts')
      .select('*').eq('partner_id', partnerId).eq('partner_type', partnerType)
      .order('created_at', { ascending: false }).limit(50)

    const items = commissions || []
    const totalEarned = items.reduce((s, c) => s + (parseFloat(c.net_amount) || 0), 0)
    const totalPaid = items.filter(c => c.status === 'paid').reduce((s, c) => s + (parseFloat(c.net_amount) || 0), 0)
    const pendingPayment = items.filter(c => ['pending', 'approved'].includes(c.status)).reduce((s, c) => s + (parseFloat(c.net_amount) || 0), 0)

    return NextResponse.json({ success: true, commissions: items, payments: payouts || [], summary: { totalEarned, totalPaid, pendingPayment } })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
