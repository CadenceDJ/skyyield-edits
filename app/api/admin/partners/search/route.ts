import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const table = searchParams.get('table') || 'location_partners'
    const q = searchParams.get('q') || ''
    const limit = parseInt(searchParams.get('limit') || '5')

    // Validate table name to prevent SQL injection
    const allowedTables = [
      'location_partners',
      'referral_partners',
      'channel_partners',
      'relationship_partners',
      'contractors',
      'employees',
    ]

    if (!allowedTables.includes(table)) {
      return NextResponse.json({ error: 'Invalid table' }, { status: 400 })
    }

    if (!q || q.length < 2) {
      return NextResponse.json({ partners: [] })
    }

    const { data: partners, error } = await supabase
      .from(table)
      .select('id, company_name, contact_name, contact_full_name, full_name, email, contact_email')
      .or(`company_name.ilike.%${q}%,contact_name.ilike.%${q}%,contact_full_name.ilike.%${q}%,full_name.ilike.%${q}%`)
      .limit(limit)

    if (error) {
      console.error('[Partner Search] Error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ partners: partners || [] })

  } catch (error: any) {
    console.error('[Partner Search] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
