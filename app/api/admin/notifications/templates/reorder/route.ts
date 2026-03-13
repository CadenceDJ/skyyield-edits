import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { templateId, newOrder } = await request.json()

    if (!templateId || newOrder === undefined) {
      return NextResponse.json(
        { error: 'templateId and newOrder are required' },
        { status: 400 }
      )
    }

    const { error } = await supabase
      .from('notification_templates')
      .update({
        display_order: newOrder,
        updated_at: new Date().toISOString(),
      })
      .eq('id', templateId)

    if (error) {
      console.error('Reorder error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('POST /api/admin/notifications/templates/reorder error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
