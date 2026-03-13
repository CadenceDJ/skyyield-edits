import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET /api/admin/automations/[id]/versions — List all versions
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const { data: versions, error } = await supabase
      .from('automation_versions')
      .select('*')
      .eq('automation_id', id)
      .order('version_number', { ascending: false })

    if (error) throw error

    return NextResponse.json({ versions: versions || [] })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST /api/admin/automations/[id]/versions — Restore a specific version
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { version_number } = await request.json()

    // Get the version to restore
    const { data: version, error: versionError } = await supabase
      .from('automation_versions')
      .select('*')
      .eq('automation_id', id)
      .eq('version_number', version_number)
      .single()

    if (versionError || !version) {
      return NextResponse.json({ error: 'Version not found' }, { status: 404 })
    }

    // Update the automation with the version's config
    // This will trigger the version trigger, creating a NEW version
    const { error: updateError } = await supabase
      .from('automations')
      .update({
        name: version.name,
        description: version.description,
        workflow: version.workflow,
        trigger_type: version.trigger_type,
        trigger_config: version.trigger_config,
        conditions: version.conditions,
        actions: version.actions,
        is_active: version.is_active,
      })
      .eq('id', id)

    if (updateError) throw updateError

    return NextResponse.json({
      success: true,
      message: `Restored to version ${version_number}`,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
