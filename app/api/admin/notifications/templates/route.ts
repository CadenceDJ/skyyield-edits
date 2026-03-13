import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/client'

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const { searchParams } = new URL(request.url)
    const createsTask = searchParams.get('creates_task')

    let query = supabase
      .from('notification_templates')
      .select('*')
      .order('category', { ascending: true })
      .order('display_order', { ascending: true, nullsFirst: false })
      .order('notification_key', { ascending: true })

    if (createsTask === 'true') {
      query = query.eq('creates_task', true)
    }

    const { data: templates, error } = await query

    if (error) throw error

    return NextResponse.json({ templates })
  } catch (err: any) {
    console.error('Error fetching templates:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const body = await request.json()

    // Validate required fields
    if (!body.notification_key || !body.name) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Check for duplicate key
    const { data: existing } = await supabase
      .from('notification_templates')
      .select('id')
      .eq('notification_key', body.notification_key)
      .single()

    if (existing) {
      return NextResponse.json({ error: 'Notification key already exists' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('notification_templates')
      .insert({
        ...body,
        is_system: false, // Custom templates are not system
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ template: data })
  } catch (err: any) {
    console.error('Error creating template:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
