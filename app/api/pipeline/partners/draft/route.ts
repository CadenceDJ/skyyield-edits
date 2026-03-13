// app/api/pipeline/partners/draft/route.ts
// Save form draft data to partner record for auto-save/restore functionality
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Table mapping
const TABLE_MAP: Record<string, string> = {
  location_partner: 'location_partners',
  referral_partner: 'referral_partners',
  channel_partner: 'channel_partners',
  relationship_partner: 'relationship_partners',
  contractor: 'contractors',
  employee: 'employees',
}

// POST - Save form draft data to partner record
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { partner_id, partner_type, form_data } = body

    if (!partner_id) {
      return NextResponse.json({ error: 'partner_id required' }, { status: 400 })
    }

    if (!form_data || typeof form_data !== 'object') {
      return NextResponse.json({ error: 'form_data must be an object' }, { status: 400 })
    }

    // Find the partner table
    let table = partner_type ? TABLE_MAP[partner_type] : null
    let foundPartnerType = partner_type

    // If no partner_type provided, search all tables
    if (!table) {
      const tables = [
        { name: 'location_partners', type: 'location_partner' },
        { name: 'referral_partners', type: 'referral_partner' },
        { name: 'channel_partners', type: 'channel_partner' },
        { name: 'relationship_partners', type: 'relationship_partner' },
        { name: 'contractors', type: 'contractor' },
        { name: 'employees', type: 'employee' },
      ]

      for (const t of tables) {
        const { data } = await supabase
          .from(t.name)
          .select('id')
          .eq('id', partner_id)
          .single()

        if (data) {
          table = t.name
          foundPartnerType = t.type
          break
        }
      }
    }

    if (!table) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
    }

    // Update the partner record with draft data
    const { data, error } = await supabase
      .from(table)
      .update({
        form_draft_data: form_data,
        form_draft_saved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', partner_id)
      .select('id, form_draft_data, form_draft_saved_at')
      .single()

    if (error) {
      console.error('[Draft Save] Error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    console.log(`[Draft Save] Saved draft for ${foundPartnerType} ${partner_id}`)

    return NextResponse.json({
      success: true,
      message: 'Draft saved',
      saved_at: data.form_draft_saved_at,
    })

  } catch (error: any) {
    console.error('[Draft Save] Error:', error)
    return NextResponse.json({
      error: 'Failed to save draft',
      details: error.message
    }, { status: 500 })
  }
}

// DELETE - Clear draft data from partner record
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const partner_id = searchParams.get('partner_id')
    const partner_type = searchParams.get('partner_type')

    if (!partner_id) {
      return NextResponse.json({ error: 'partner_id required' }, { status: 400 })
    }

    // Find the partner table
    let table = partner_type ? TABLE_MAP[partner_type] : null

    // If no partner_type provided, search all tables
    if (!table) {
      const tables = [
        'location_partners', 'referral_partners', 'channel_partners',
        'relationship_partners', 'contractors', 'employees'
      ]

      for (const t of tables) {
        const { data } = await supabase
          .from(t)
          .select('id')
          .eq('id', partner_id)
          .single()

        if (data) {
          table = t
          break
        }
      }
    }

    if (!table) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
    }

    // Clear the draft data
    const { error } = await supabase
      .from(table)
      .update({
        form_draft_data: null,
        form_draft_saved_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', partner_id)

    if (error) {
      console.error('[Draft Clear] Error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    console.log(`[Draft Clear] Cleared draft for ${partner_id}`)

    return NextResponse.json({
      success: true,
      message: 'Draft cleared',
    })

  } catch (error: any) {
    console.error('[Draft Clear] Error:', error)
    return NextResponse.json({
      error: 'Failed to clear draft',
      details: error.message
    }, { status: 500 })
  }
}
