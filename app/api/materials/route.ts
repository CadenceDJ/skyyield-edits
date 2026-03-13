import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

// GET - Fetch materials (optionally filtered by partner type)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const partnerType = searchParams.get('partnerType')
    const activeOnly = searchParams.get('activeOnly') === 'true'

    let query = supabase
      .from('materials')
      .select('*')
      .order('created_at', { ascending: false })

    // Filter active materials for non-admin views
    if (activeOnly) {
      query = query.eq('is_active', true)
    }

    const { data, error } = await query

    if (error) throw error

    // Filter by partner type if specified
    let filteredData = data || []
    if (partnerType && partnerType !== 'all') {
      filteredData = filteredData.filter(m => {
        const types = m.partner_types || []
        // If no partner types specified, material is available to all
        if (types.length === 0) return true
        return types.includes('all') || types.includes(partnerType)
      })
    }

    return NextResponse.json({ materials: filteredData })
  } catch (error: any) {
    console.error('Error fetching materials:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Create new material
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const insertData: Record<string, any> = {
      title: body.title,
      description: body.description || null,
      type: body.type || 'document',
      category: body.category || null,
      url: body.url || null,
      file_path: body.file_path || null,
      file_type: body.file_type || null,
      file_size: body.file_size || null,
      thumbnail_url: body.thumbnail_url || null,
      is_required: body.is_required || false,
      is_active: body.is_active !== false,
      partner_types: body.partner_types || [],
    }

    const { data, error } = await supabase
      .from('materials')
      .insert(insertData)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ material: data })
  } catch (error: any) {
    console.error('Error creating material:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PUT - Update material
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()

    if (!body.id) {
      return NextResponse.json({ error: 'Material ID required' }, { status: 400 })
    }

    const updateData: Record<string, any> = {
      title: body.title,
      description: body.description || null,
      type: body.type || 'document',
      category: body.category || null,
      url: body.url || null,
      file_path: body.file_path || null,
      file_type: body.file_type || null,
      file_size: body.file_size || null,
      thumbnail_url: body.thumbnail_url || null,
      is_required: body.is_required || false,
      is_active: body.is_active !== false,
      partner_types: body.partner_types || [],
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('materials')
      .update(updateData)
      .eq('id', body.id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ material: data })
  } catch (error: any) {
    console.error('Error updating material:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// DELETE - Delete material
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Material ID required' }, { status: 400 })
    }

    // First get the material to check for file_path
    const { data: material } = await supabase
      .from('materials')
      .select('file_path')
      .eq('id', id)
      .single()

    // Delete from storage if file exists
    if (material?.file_path) {
      const { error: storageError } = await supabase.storage
        .from('partner-materials')
        .remove([material.file_path])

      if (storageError) {
        console.error('Error deleting file from storage:', storageError)
        // Continue with database deletion even if storage deletion fails
      }
    }

    // Delete from database
    const { error } = await supabase
      .from('materials')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error deleting material:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
