import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'
import { generateWidgetUrl } from '@/lib/trolley-api'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const TABLES: Record<string, string> = {
  location_partner: 'location_partners', referral_partner: 'referral_partners',
  channel_partner: 'channel_partners', relationship_partner: 'relationship_partners', contractor: 'contractors'
}

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const partnerId = searchParams.get('partnerId')
    const partnerType = searchParams.get('partnerType')
    if (!partnerId || !partnerType) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

    const tableName = TABLES[partnerType]
    if (!tableName) return NextResponse.json({ error: 'Invalid type' }, { status: 400 })

    const { data: partner } = await supabase.from(tableName).select('*').eq('id', partnerId).single()
    if (!partner) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    if (partner.payment_setup_complete) {
      return NextResponse.json({ success: true, status: 'complete', trolleyStatus: partner.trolley_status })
    }

    const email = partner.contact_email || partner.email
    const referenceId = `${partnerType.replace('_partner', '')}_${partnerId}`
    const widgetUrl = generateWidgetUrl(email, referenceId, { products: ['pay', 'tax'], colors: { primary: '#0EA5E9' } })

    return NextResponse.json({ success: true, status: 'pending', widgetUrl, partnerInfo: { email } })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
