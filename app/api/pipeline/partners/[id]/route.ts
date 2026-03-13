import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Fetch single partner
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    const { data, error } = await supabase
      .from('location_partners')
      .select('*')
      .eq('id', id)
      .single()
    
    if (error) throw error
    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PATCH - Update partner (stage, status, etc.)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    
    const { data, error } = await supabase
      .from('location_partners')
      .update({ ...body, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// DELETE - Remove partner permanently
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    // Fetch partner data first (for email fallback on user cleanup)
    // location_partners uses 'contact_email' — NO 'email' column!
    const { data: partnerData } = await supabase
      .from('location_partners')
      .select('contact_email')
      .eq('id', id)
      .single()

    // Delete associated user record from users table (cascade)
    const { data: deletedUsers } = await supabase
      .from('users')
      .delete()
      .contains('location_partner_ids', [id])
      .select('id')

    // Fallback: delete by email if no user found via FK
    if (!deletedUsers?.length && partnerData?.contact_email) {
      await supabase.from('users').delete().eq('email', partnerData.contact_email).neq('user_type', 'employee')
    }

    const { error } = await supabase
      .from('location_partners')
      .delete()
      .eq('id', id)

    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
