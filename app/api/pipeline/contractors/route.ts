// app/api/pipeline/contractors/route.ts
// Contractors CRUD API
// ===========================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'
import { createPartnerRecord } from '@/lib/partners/create-partner'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Fetch contractors
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  const stage = searchParams.get('stage')
  const status = searchParams.get('status')
  const state = searchParams.get('state') // Filter by service area
  const limit = parseInt(searchParams.get('limit') || '100')

  try {
    if (id) {
      const { data: contractor, error } = await supabase
        .from('contractors')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error

      // Get installations done by this contractor
      const { data: installations } = await supabase
        .from('venues')
        .select('id, venue_id, venue_name, installation_date, status')
        .eq('installation_contractor_id', id)
        .order('installation_date', { ascending: false })

      // Get activity log
      const { data: activityLog } = await supabase
        .from('activity_log')
        .select('*')
        .eq('entity_type', 'contractor')
        .eq('entity_id', id)
        .order('created_at', { ascending: false })
        .limit(50)

      return NextResponse.json({ 
        contractor, 
        installations: installations || [],
        activityLog: activityLog || [] 
      })
    }

    // List contractors with filters
    let query = supabase
      .from('contractors')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (stage) query = query.eq('pipeline_stage', stage)
    if (status) query = query.eq('status', status)
    if (state) query = query.eq('state', state)

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ contractors: data })
  } catch (error: any) {
    console.error('GET /api/pipeline/contractors error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Create new contractor (from application)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Create the contractor record through universal function
    const result = await createPartnerRecord({
      partnerType: 'contractor',
      data: body,
    })

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const data = result.partner

    // Log activity
    await supabase.from('activity_log').insert([{
      entity_type: 'contractor',
      entity_id: data.id,
      entity_name: data.legal_name || data.contact_full_name,
      action: 'application_submitted',
      action_category: 'pipeline',
      description: `Contractor application submitted from ${data.city || ''}, ${data.state || ''}`.replace(/, $/, ''),
      new_values: {
        pipeline_stage: 'application',
        status: 'pending',
        services: data.services_offered,
      },
    }])

    return NextResponse.json({ success: true, contractor: data })
  } catch (error: any) {
    console.error('POST /api/pipeline/contractors error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PUT - Update contractor
export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'Contractor ID required' }, { status: 400 })
    }

    // Get current state
    const { data: oldContractor } = await supabase
      .from('contractors')
      .select('pipeline_stage, status, agreement_status, legal_name, contact_full_name')
      .eq('id', id)
      .single()

    updates.updated_at = new Date().toISOString()

    const { data, error } = await supabase
      .from('contractors')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    // Log significant changes
    const changes: string[] = []
    if (updates.pipeline_stage && oldContractor?.pipeline_stage !== updates.pipeline_stage) {
      changes.push(`stage: ${oldContractor?.pipeline_stage} → ${updates.pipeline_stage}`)
    }
    if (updates.status && oldContractor?.status !== updates.status) {
      changes.push(`status: ${oldContractor?.status} → ${updates.status}`)
    }

    if (changes.length > 0) {
      await supabase.from('activity_log').insert([{
        entity_type: 'contractor',
        entity_id: id,
        entity_name: oldContractor?.legal_name || oldContractor?.contact_full_name,
        user_id: userId || null,
        action: updates.pipeline_stage ? 'stage_changed' : 'updated',
        action_category: 'pipeline',
        description: changes.join(', '),
        old_values: oldContractor,
        new_values: updates,
      }])
    }

    return NextResponse.json({ success: true, contractor: data })
  } catch (error: any) {
    console.error('PUT /api/pipeline/contractors error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// DELETE - Deactivate contractor
export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth()
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Contractor ID required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('contractors')
      .update({
        pipeline_stage: 'inactive',
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    await supabase.from('activity_log').insert([{
      entity_type: 'contractor',
      entity_id: id,
      entity_name: data.legal_name || data.contact_full_name,
      user_id: userId || null,
      action: 'deactivated',
      action_category: 'pipeline',
      description: 'Contractor deactivated',
    }])

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('DELETE /api/pipeline/contractors error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
