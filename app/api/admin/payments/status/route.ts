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

    const tables = [
      { table: 'location_partners', type: 'location_partner' },
      { table: 'referral_partners', type: 'referral_partner' },
      { table: 'channel_partners', type: 'channel_partner' },
      { table: 'relationship_partners', type: 'relationship_partner' },
      { table: 'contractors', type: 'contractor' }
    ]

    const partners: any[] = []
    const summary: Record<string, any> = {}

    for (const { table, type } of tables) {
      const { data } = await supabase.from(table).select('id, trolley_recipient_id, trolley_status, payment_setup_complete, status, created_at').eq('status', 'active')
      const records = data || []
      partners.push(...records.map((p: any) => ({ ...p, partner_type: type, partner_id: p.id })))
      summary[type] = {
        total: records.length,
        setupComplete: records.filter((p: any) => p.payment_setup_complete).length,
        setupPending: records.filter((p: any) => !p.payment_setup_complete).length
      }
    }
    return NextResponse.json({ success: true, partners, summary })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
