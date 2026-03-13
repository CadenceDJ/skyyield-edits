// app/api/admin/investors/route.ts
// Admin Investors CRUD API
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Verify admin access
async function verifyAdmin(clerkId: string): Promise<boolean> {
  const { data: user } = await supabase
    .from('users')
    .select('is_admin')
    .eq('clerk_id', clerkId)
    .single()
  return user?.is_admin === true
}

// Generate unique investor ID
function generateInvestorId(): string {
  const date = new Date()
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '')
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0')
  return `INV-${dateStr}-${random}`
}

// GET - List all investors with filters
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const isAdmin = await verifyAdmin(userId)
    if (!isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const pipelineStage = searchParams.get('pipeline_stage')
    const search = searchParams.get('search')
    const limit = parseInt(searchParams.get('limit') || '100', 10)
    const offset = parseInt(searchParams.get('offset') || '0', 10)

    // Build query
    let query = supabase
      .from('investors')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    // Apply filters
    if (status && status !== 'all') {
      query = query.eq('status', status)
    }
    if (pipelineStage && pipelineStage !== 'all') {
      query = query.eq('pipeline_stage', pipelineStage)
    }
    if (search) {
      query = query.or(`contact_email.ilike.%${search}%,contact_first_name.ilike.%${search}%,contact_last_name.ilike.%${search}%,company_name.ilike.%${search}%`)
    }

    const { data: investors, error, count } = await query

    if (error) {
      console.error('[Investors] Query error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Get summary stats
    const { data: stats } = await supabase
      .from('investors')
      .select('status, pipeline_stage')

    const summary = {
      total: stats?.length || 0,
      active: stats?.filter(s => s.status === 'active').length || 0,
      inactive: stats?.filter(s => s.status === 'inactive').length || 0,
      by_stage: {
        lead: stats?.filter(s => s.pipeline_stage === 'lead').length || 0,
        qualified: stats?.filter(s => s.pipeline_stage === 'qualified').length || 0,
        due_diligence: stats?.filter(s => s.pipeline_stage === 'due_diligence').length || 0,
        committed: stats?.filter(s => s.pipeline_stage === 'committed').length || 0,
        funded: stats?.filter(s => s.pipeline_stage === 'funded').length || 0,
        active: stats?.filter(s => s.pipeline_stage === 'active').length || 0,
      }
    }

    // Fetch investment counts per investor
    const investorIds = investors?.map(i => i.id) || []
    let investmentCounts: Record<string, number> = {}
    let investmentTotals: Record<string, number> = {}

    if (investorIds.length > 0) {
      const { data: investments } = await supabase
        .from('investments')
        .select('investor_id, purchase_amount')
        .in('investor_id', investorIds)

      if (investments) {
        for (const inv of investments) {
          investmentCounts[inv.investor_id] = (investmentCounts[inv.investor_id] || 0) + 1
          investmentTotals[inv.investor_id] = (investmentTotals[inv.investor_id] || 0) + Number(inv.purchase_amount || 0)
        }
      }
    }

    // Format investors with investment data
    const formattedInvestors = (investors || []).map(investor => ({
      ...investor,
      investment_count: investmentCounts[investor.id] || 0,
      calculated_invested: investmentTotals[investor.id] || investor.total_invested || 0,
    }))

    return NextResponse.json({
      success: true,
      investors: formattedInvestors,
      total: count || 0,
      summary,
      pagination: {
        limit,
        offset,
        hasMore: (count || 0) > offset + limit
      }
    })
  } catch (error: any) {
    console.error('[Investors] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Create new investor
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const isAdmin = await verifyAdmin(userId)
    if (!isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const {
      contact_first_name,
      contact_last_name,
      contact_email,
      contact_phone,
      company_name,
      entity_type = 'individual',
      address_line_1,
      address_line_2,
      city,
      state,
      zip,
      country = 'US',
      pipeline_stage = 'lead',
      status = 'active',
      accredited_investor = false,
      commission_percentage = 0,
      notes,
      tags,
      source,
      referred_by,
    } = body

    if (!contact_email) {
      return NextResponse.json({ error: 'Contact email is required' }, { status: 400 })
    }

    // Check for existing investor with same email
    const { data: existing } = await supabase
      .from('investors')
      .select('id')
      .eq('contact_email', contact_email)
      .single()

    if (existing) {
      return NextResponse.json({ error: 'An investor with this email already exists' }, { status: 400 })
    }

    // Generate investor ID
    const investor_id = generateInvestorId()

    // Get admin user info for logging
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, email')
      .eq('clerk_id', userId)
      .single()

    const { data: newInvestor, error } = await supabase
      .from('investors')
      .insert({
        investor_id,
        contact_first_name,
        contact_last_name,
        contact_email,
        contact_phone,
        company_name,
        entity_type,
        address_line_1,
        address_line_2,
        city,
        state,
        zip,
        country,
        pipeline_stage,
        status,
        accredited_investor,
        commission_percentage,
        notes,
        tags,
        source,
        referred_by,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single()

    if (error) {
      console.error('[Investors] Create error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Log activity
    await supabase.from('activity_log').insert({
      entity_type: 'investor',
      entity_id: newInvestor.id,
      entity_name: company_name || `${contact_first_name} ${contact_last_name}`,
      user_id: adminUser?.id,
      action: 'created',
      action_category: 'investor',
      description: `Investor created: ${company_name || contact_email}`,
      metadata: {
        investor_id,
        email: contact_email,
        created_by: adminUser?.email
      }
    })

    return NextResponse.json({
      success: true,
      investor: newInvestor
    })
  } catch (error: any) {
    console.error('[Investors] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PUT - Update investor
export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const isAdmin = await verifyAdmin(userId)
    if (!isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'Investor ID required' }, { status: 400 })
    }

    // Get current investor
    const { data: currentInvestor } = await supabase
      .from('investors')
      .select('*')
      .eq('id', id)
      .single()

    if (!currentInvestor) {
      return NextResponse.json({ error: 'Investor not found' }, { status: 404 })
    }

    // Get admin user info
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, email')
      .eq('clerk_id', userId)
      .single()

    // Build update object
    const allowedFields = [
      'contact_first_name', 'contact_last_name', 'contact_email', 'contact_phone',
      'company_name', 'entity_type', 'address_line_1', 'address_line_2',
      'city', 'state', 'zip', 'country', 'pipeline_stage', 'status',
      'accredited_investor', 'accreditation_verified_at', 'accreditation_expires_at',
      'total_invested', 'total_earned', 'commission_percentage',
      'trolley_recipient_id', 'trolley_status', 'trolley_invite_sent', 'trolley_invite_sent_at',
      'portal_invite_sent', 'portal_invite_sent_at', 'portal_activated', 'portal_activated_at',
      'agreement_status', 'agreement_signed_at', 'agreement_docuseal_id',
      'notes', 'tags', 'source', 'referred_by', 'metadata'
    ]

    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString()
    }

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        updateData[field] = updates[field]
      }
    }

    const { data: updatedInvestor, error } = await supabase
      .from('investors')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('[Investors] Update error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Log activity
    const changedFields = Object.keys(updateData).filter(k => k !== 'updated_at')
    await supabase.from('activity_log').insert({
      entity_type: 'investor',
      entity_id: id,
      entity_name: currentInvestor.company_name || currentInvestor.contact_email,
      user_id: adminUser?.id,
      action: 'updated',
      action_category: 'investor',
      description: `Investor updated: ${changedFields.join(', ')}`,
      old_values: currentInvestor,
      new_values: updateData,
      metadata: {
        changed_fields: changedFields,
        updated_by: adminUser?.email
      }
    })

    return NextResponse.json({
      success: true,
      investor: updatedInvestor
    })
  } catch (error: any) {
    console.error('[Investors] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// DELETE - Delete investor
export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const isAdmin = await verifyAdmin(userId)
    if (!isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Investor ID required' }, { status: 400 })
    }

    // Get current investor
    const { data: currentInvestor } = await supabase
      .from('investors')
      .select('*')
      .eq('id', id)
      .single()

    if (!currentInvestor) {
      return NextResponse.json({ error: 'Investor not found' }, { status: 404 })
    }

    // Check for investments
    const { data: investments } = await supabase
      .from('investments')
      .select('id')
      .eq('investor_id', id)
      .limit(1)

    if (investments && investments.length > 0) {
      return NextResponse.json({
        error: 'Cannot delete investor with existing investments. Please remove investments first or set status to inactive.'
      }, { status: 400 })
    }

    // Get admin user info
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, email')
      .eq('clerk_id', userId)
      .single()

    const { error } = await supabase
      .from('investors')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('[Investors] Delete error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Log activity
    await supabase.from('activity_log').insert({
      entity_type: 'investor',
      entity_id: id,
      entity_name: currentInvestor.company_name || currentInvestor.contact_email,
      user_id: adminUser?.id,
      action: 'deleted',
      action_category: 'investor',
      description: `Investor deleted: ${currentInvestor.company_name || currentInvestor.contact_email}`,
      old_values: currentInvestor,
      metadata: {
        deleted_by: adminUser?.email
      }
    })

    return NextResponse.json({
      success: true,
      message: 'Investor deleted'
    })
  } catch (error: any) {
    console.error('[Investors] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
