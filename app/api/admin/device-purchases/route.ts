// app/api/admin/device-purchases/route.ts
// Device Purchase Requests API
// Manages equipment purchase requests from LOI signings and manual entries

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

// GET - List all device purchase requests with filters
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
    const partnerId = searchParams.get('partner_id')
    const venueId = searchParams.get('venue_id')
    const source = searchParams.get('source')
    const urgency = searchParams.get('urgency')
    const limit = parseInt(searchParams.get('limit') || '50', 10)
    const offset = parseInt(searchParams.get('offset') || '0', 10)

    // Build query
    let query = supabase
      .from('device_purchase_requests')
      .select(`
        *,
        location_partner:location_partners(id, company_legal_name, dba_name, contact_first_name, contact_last_name, contact_email),
        venue:venues(id, venue_name, city, state),
        product:products(id, name, sku, our_cost, partner_price)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    // Apply filters
    if (status) {
      if (status === 'pending') {
        query = query.in('status', ['pending_approval', 'approved', 'pending_order'])
      } else {
        query = query.eq('status', status)
      }
    }
    if (partnerId) query = query.eq('location_partner_id', partnerId)
    if (venueId) query = query.eq('venue_id', venueId)
    if (source) query = query.eq('source', source)
    if (urgency) query = query.eq('urgency', urgency)

    const { data: requests, error, count } = await query

    if (error) {
      console.error('[Device Purchases] Query error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Get summary stats
    const { data: stats } = await supabase
      .from('device_purchase_requests')
      .select('status')

    const summary = {
      total: stats?.length || 0,
      pending_approval: stats?.filter(s => s.status === 'pending_approval').length || 0,
      approved: stats?.filter(s => s.status === 'approved').length || 0,
      ordered: stats?.filter(s => s.status === 'ordered').length || 0,
      shipped: stats?.filter(s => s.status === 'shipped').length || 0,
      delivered: stats?.filter(s => s.status === 'delivered').length || 0,
      installed: stats?.filter(s => s.status === 'installed').length || 0,
      cancelled: stats?.filter(s => s.status === 'cancelled').length || 0,
    }

    return NextResponse.json({
      success: true,
      requests: requests || [],
      total: count || 0,
      summary,
      pagination: {
        limit,
        offset,
        hasMore: (count || 0) > offset + limit
      }
    })
  } catch (error: any) {
    console.error('[Device Purchases] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Create new purchase request manually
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
      location_partner_id,
      venue_id,
      product_id,
      product_name,
      product_sku,
      quantity,
      unit_cost,
      ownership = 'skyyield',
      urgency = 'normal',
      notes,
      requires_approval = true
    } = body

    if (!location_partner_id || !quantity) {
      return NextResponse.json({
        error: 'location_partner_id and quantity are required'
      }, { status: 400 })
    }

    // Get product details if product_id provided
    let productDetails: any = null
    if (product_id) {
      const { data: product } = await supabase
        .from('products')
        .select('*')
        .eq('id', product_id)
        .single()
      productDetails = product
    }

    // Generate request number
    const requestNumber = `DPR-${Date.now().toString(36).toUpperCase()}`

    // Get admin user info
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, email')
      .eq('clerk_id', userId)
      .single()

    // Calculate total cost
    const finalUnitCost = unit_cost || productDetails?.our_cost || 0
    const totalCost = finalUnitCost * quantity

    const { data: newRequest, error } = await supabase
      .from('device_purchase_requests')
      .insert({
        request_number: requestNumber,
        source: 'manual',
        location_partner_id,
        venue_id: venue_id || null,
        product_id: product_id || null,
        product_name: product_name || productDetails?.name || 'Unspecified',
        product_sku: product_sku || productDetails?.sku || null,
        quantity,
        unit_cost: finalUnitCost,
        total_cost: totalCost,
        ownership,
        status: requires_approval ? 'pending_approval' : 'approved',
        requires_approval,
        urgency,
        requested_by: adminUser?.id || userId,
        requested_at: new Date().toISOString(),
        notes,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single()

    if (error) {
      console.error('[Device Purchases] Create error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Log activity
    const { data: partner } = await supabase
      .from('location_partners')
      .select('company_legal_name, dba_name')
      .eq('id', location_partner_id)
      .single()

    await supabase.from('activity_log').insert({
      entity_type: 'device_purchase_request',
      entity_id: newRequest.id,
      entity_name: requestNumber,
      user_id: adminUser?.id,
      action: 'created',
      action_category: 'equipment',
      description: `Device purchase request created: ${quantity}x ${product_name || productDetails?.name || 'device'}`,
      metadata: {
        partner: partner?.dba_name || partner?.company_legal_name,
        quantity,
        product_name: product_name || productDetails?.name
      }
    })

    return NextResponse.json({
      success: true,
      request: newRequest
    })
  } catch (error: any) {
    console.error('[Device Purchases] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PUT - Update purchase request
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
      return NextResponse.json({ error: 'Request ID required' }, { status: 400 })
    }

    // Get current request
    const { data: currentRequest } = await supabase
      .from('device_purchase_requests')
      .select('*')
      .eq('id', id)
      .single()

    if (!currentRequest) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    // Get admin user info
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, email')
      .eq('clerk_id', userId)
      .single()

    // Build update object
    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString()
    }

    // Handle status transitions
    if (updates.status && updates.status !== currentRequest.status) {
      updateData.status = updates.status

      // Set timestamps based on status changes
      switch (updates.status) {
        case 'approved':
          updateData.approved_by = adminUser?.id || userId
          updateData.approved_at = new Date().toISOString()
          break
        case 'ordered':
          updateData.ordered_at = new Date().toISOString()
          if (updates.order_reference) updateData.order_reference = updates.order_reference
          break
        case 'shipped':
          updateData.shipped_at = new Date().toISOString()
          if (updates.tracking_number) updateData.tracking_number = updates.tracking_number
          break
        case 'delivered':
          updateData.received_at = new Date().toISOString()
          break
        case 'installed':
          updateData.installed_at = new Date().toISOString()
          break
        case 'cancelled':
          updateData.cancelled_at = new Date().toISOString()
          updateData.cancelled_by = adminUser?.id || userId
          if (updates.cancellation_reason) updateData.cancellation_reason = updates.cancellation_reason
          break
      }
    }

    // Copy other allowed fields
    const allowedFields = [
      'product_id', 'product_name', 'product_sku', 'quantity',
      'unit_cost', 'total_cost', 'venue_id', 'urgency', 'notes',
      'order_reference', 'tracking_number', 'supplier', 'expected_delivery_date'
    ]

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        updateData[field] = updates[field]
      }
    }

    // Recalculate total if unit cost or quantity changed
    if (updates.unit_cost || updates.quantity) {
      const qty = updates.quantity || currentRequest.quantity
      const cost = updates.unit_cost || currentRequest.unit_cost || 0
      updateData.total_cost = qty * cost
    }

    const { data: updatedRequest, error } = await supabase
      .from('device_purchase_requests')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('[Device Purchases] Update error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Log activity
    const statusChanged = updates.status && updates.status !== currentRequest.status
    await supabase.from('activity_log').insert({
      entity_type: 'device_purchase_request',
      entity_id: id,
      entity_name: currentRequest.request_number,
      user_id: adminUser?.id,
      action: statusChanged ? `status_${updates.status}` : 'updated',
      action_category: 'equipment',
      description: statusChanged
        ? `Device purchase request ${updates.status}: ${currentRequest.request_number}`
        : `Device purchase request updated: ${currentRequest.request_number}`,
      old_values: currentRequest,
      new_values: updateData,
      metadata: {
        status_change: statusChanged ? { from: currentRequest.status, to: updates.status } : null
      }
    })

    return NextResponse.json({
      success: true,
      request: updatedRequest
    })
  } catch (error: any) {
    console.error('[Device Purchases] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// DELETE - Cancel/remove request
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
    const hardDelete = searchParams.get('hard') === 'true'

    if (!id) {
      return NextResponse.json({ error: 'Request ID required' }, { status: 400 })
    }

    // Get current request
    const { data: currentRequest } = await supabase
      .from('device_purchase_requests')
      .select('*')
      .eq('id', id)
      .single()

    if (!currentRequest) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    // Get admin user info
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, email')
      .eq('clerk_id', userId)
      .single()

    if (hardDelete) {
      // Only allow hard delete for cancelled requests
      if (currentRequest.status !== 'cancelled') {
        return NextResponse.json({
          error: 'Only cancelled requests can be permanently deleted'
        }, { status: 400 })
      }

      const { error } = await supabase
        .from('device_purchase_requests')
        .delete()
        .eq('id', id)

      if (error) {
        console.error('[Device Purchases] Delete error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    } else {
      // Soft delete - mark as cancelled
      const { error } = await supabase
        .from('device_purchase_requests')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancelled_by: adminUser?.id || userId,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)

      if (error) {
        console.error('[Device Purchases] Cancel error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    }

    // Log activity
    await supabase.from('activity_log').insert({
      entity_type: 'device_purchase_request',
      entity_id: id,
      entity_name: currentRequest.request_number,
      user_id: adminUser?.id,
      action: hardDelete ? 'deleted' : 'cancelled',
      action_category: 'equipment',
      description: `Device purchase request ${hardDelete ? 'deleted' : 'cancelled'}: ${currentRequest.request_number}`,
      metadata: {
        previous_status: currentRequest.status,
        hard_delete: hardDelete
      }
    })

    return NextResponse.json({
      success: true,
      message: hardDelete ? 'Request deleted' : 'Request cancelled'
    })
  } catch (error: any) {
    console.error('[Device Purchases] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
