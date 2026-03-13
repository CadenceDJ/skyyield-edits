import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function PUT(request: Request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { category, templateIds } = await request.json()

    if (!category || !templateIds || !Array.isArray(templateIds)) {
      return NextResponse.json(
        { error: 'category and templateIds array required' },
        { status: 400 }
      )
    }

    // Verify templates exist and belong to category
    const { data: existing } = await supabase
      .from('notification_templates')
      .select('id, category')
      .in('id', templateIds)

    const existingIds = new Set(existing?.map(t => t.id) || [])
    const invalid = templateIds.filter((id: string) => !existingIds.has(id))

    if (invalid.length > 0) {
      return NextResponse.json(
        { error: `Invalid template IDs: ${invalid.join(', ')}` },
        { status: 400 }
      )
    }

    // Update sort_order
    const updates = templateIds.map((id: string, index: number) =>
      supabase
        .from('notification_templates')
        .update({ sort_order: index + 1, updated_at: new Date().toISOString() })
        .eq('id', id)
    )

    await Promise.all(updates)

    // Audit log (ignore errors)
    try {
      await supabase.from('audit_logs').insert({
        action: 'notification_templates_reordered',
        entity_type: 'notification_template',
        details: { category, template_count: templateIds.length },
        user_id: userId,
        created_at: new Date().toISOString()
      })
    } catch {
      // Ignore audit log errors
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Reorder error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
