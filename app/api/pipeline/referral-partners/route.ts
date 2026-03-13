import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createPartnerRecord, resolveReferralCode } from '@/lib/partners/create-partner'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Fetch referral partners
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (id) {
      const { data, error } = await supabase
        .from('referral_partners')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error
      return NextResponse.json(data)
    }

    const { data, error } = await supabase
      .from('referral_partners')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error
    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Create referral partner
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Resolve referral code if provided
    const referralCode = body.referred_by_code || body.referredByCode || body.referral_code
    const referredByPartnerId = referralCode ? await resolveReferralCode(referralCode) : null

    // Create the partner record through universal function
    const result = await createPartnerRecord({
      partnerType: 'referral_partner',
      data: body,
      referredByPartnerId: referredByPartnerId || undefined,
    })

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const data = result.partner

    // Record form submission log
    try {
      await supabase.from('form_submissions').insert({
        form_type: 'referral_partner_application',
        form_name: 'Referral Partner Application',
        email: data.contact_email,
        name: data.contact_name,
        data: body,
        status: 'new',
        created_entity_type: 'referral_partner',
        created_entity_id: data.id,
        created_at: new Date().toISOString(),
      })
    } catch (e) {
      console.error('Form submission log error:', e)
    }

    // Log activity
    try {
      await supabase.from('activity_log').insert({
        entity_type: 'referral_partner',
        entity_id: data.id,
        action: 'application_submitted',
        description: `New referral partner application: ${data.contact_name}`,
        metadata: { partner_id: result.partnerId, email: data.contact_email },
      })
    } catch (e) {
      console.error('Activity log error:', e)
    }

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('POST error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PUT - Update referral partner
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('referral_partners')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// DELETE - Soft delete (set to inactive)
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('referral_partners')
      .update({
        pipeline_stage: 'inactive',
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
