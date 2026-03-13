import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createPartnerRecord, resolveReferralCode } from '@/lib/partners/create-partner'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Fetch relationship partners
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (id) {
      const { data, error } = await supabase
        .from('relationship_partners')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error
      return NextResponse.json(data)
    }

    const { data, error } = await supabase
      .from('relationship_partners')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error
    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Create relationship partner
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Resolve referral code if provided
    const referralCode = body.referred_by_code || body.referral_code
    const referredByPartnerId = referralCode ? await resolveReferralCode(referralCode) : null

    // Create the partner record through universal function
    const result = await createPartnerRecord({
      partnerType: 'relationship_partner',
      data: body,
      referredByPartnerId: referredByPartnerId || undefined,
    })

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const data = result.partner

    // Record form submission
    try {
      await supabase.from('form_submissions').insert({
        form_type: 'relationship_partner_application',
        form_name: 'Relationship Partner Application',
        email: data.contact_email,
        name: data.contact_name,
        data: body,
        status: 'new',
        created_entity_type: 'relationship_partner',
        created_entity_id: data.id,
        created_at: new Date().toISOString(),
      })
    } catch (e) {
      console.error('Form submission log error:', e)
    }

    // Log activity
    try {
      await supabase.from('activity_log').insert({
        entity_type: 'relationship_partner',
        entity_id: data.id,
        entity_name: data.company_name || data.contact_name,
        action: 'application_submitted',
        action_category: 'pipeline',
        description: `New relationship partner application: ${data.contact_name}`,
        metadata: { partner_id: result.partnerId, email: data.contact_email },
      })
    } catch (e) {
      console.error('Activity log error:', e)
    }

    return NextResponse.json({ success: true, partner: data }, { status: 201 })
  } catch (error: any) {
    console.error('Relationship partners POST error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
