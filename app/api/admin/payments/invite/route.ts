import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'
import { generateWidgetUrl } from '@/lib/trolley-api'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const TABLES: Record<string, string> = {
  location_partner: 'location_partners', referral_partner: 'referral_partners',
  channel_partner: 'channel_partners', relationship_partner: 'relationship_partners',
  contractor: 'contractors', investor: 'investors'
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { data: user } = await supabase.from('users').select('roles').eq('clerk_user_id', userId).single()
    if (!user?.roles?.includes('admin')) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })

    const { partnerId, partnerType } = await request.json()
    const tableName = TABLES[partnerType]
    if (!tableName) return NextResponse.json({ error: 'Invalid partner type' }, { status: 400 })

    const { data: partner } = await supabase.from(tableName).select('*').eq('id', partnerId).single()
    if (!partner) return NextResponse.json({ error: 'Partner not found' }, { status: 404 })

    const email = partner.contact_email || partner.email
    if (!email) return NextResponse.json({ error: 'No email' }, { status: 400 })

    const referenceId = `${partnerType.replace('_partner', '')}_${partnerId}`
    await supabase.from(tableName).update({ trolley_reference_id: referenceId, trolley_status: 'pending' }).eq('id', partnerId)

    const widgetUrl = generateWidgetUrl(email, referenceId, { products: ['pay', 'tax'] })
    const partnerName = partner.contact_name || partner.contact_full_name || partner.full_name || 'Partner'

    try {
      const { sendNotification } = await import('@/lib/notifications')

      await sendNotification(
        'payment_setup_invite',
        partnerType,
        partnerId,
        {
          first_name: partnerName?.split(' ')[0] || 'Partner',
          full_name: partnerName,
          email: email,
          partner_type: partnerType.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
          setup_url: widgetUrl,
          portal_url: process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io',
        }
      )
    } catch (notificationError) {
      console.error('[Payments Invite] Notification error:', notificationError)
    }
    return NextResponse.json({ success: true, message: `Invite sent to ${email}` })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
