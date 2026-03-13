// =============================================================================
// app/api/portal/purchase-history/route.ts
// Purchase History API - Admin sees ALL, Partners see referred customers only
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    // Filter parameters
    const partnerId = searchParams.get('partnerId') // For partner view - filter by referred_by
    const isAdmin = searchParams.get('isAdmin') === 'true'
    const status = searchParams.get('status')
    const locationPartnerId = searchParams.get('locationPartnerId') // Filter by specific location partner
    const productId = searchParams.get('productId')
    const dateFrom = searchParams.get('dateFrom')
    const dateTo = searchParams.get('dateTo')
    const search = searchParams.get('search')

    // Build query with joins
    let query = supabase
      .from('device_purchase_requests')
      .select(`
        *,
        location_partners (
          id,
          partner_id,
          company_legal_name,
          dba_name,
          referred_by_partner_id
        ),
        venues (
          id,
          venue_id,
          venue_name,
          city,
          state
        ),
        products (
          id,
          name,
          sku,
          our_cost
        )
      `)
      .order('created_at', { ascending: false })

    // Apply status filter
    if (status) {
      query = query.eq('status', status)
    }

    // Apply location partner filter (admin can filter by specific partner)
    if (locationPartnerId) {
      query = query.eq('location_partner_id', locationPartnerId)
    }

    // Apply product filter
    if (productId) {
      query = query.eq('product_id', productId)
    }

    // Apply date range filter
    if (dateFrom) {
      query = query.gte('created_at', dateFrom)
    }
    if (dateTo) {
      query = query.lte('created_at', dateTo)
    }

    // Apply search filter
    if (search) {
      query = query.or(`request_number.ilike.%${search}%,product_name.ilike.%${search}%`)
    }

    const { data: purchases, error } = await query.limit(500)

    if (error) {
      console.error('Purchase history fetch error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Filter for partner view - only show purchases from customers they referred
    let filteredPurchases = purchases || []

    if (!isAdmin && partnerId) {
      // Partner view: filter by referred_by_partner_id matching this partner's UUID
      filteredPurchases = filteredPurchases.filter(p =>
        p.location_partners?.referred_by_partner_id === partnerId
      )
    }

    // Calculate summary stats
    const summary = {
      total: filteredPurchases.length,
      pending: filteredPurchases.filter(p => ['auto_created', 'pending_approval'].includes(p.status)).length,
      approved: filteredPurchases.filter(p => p.status === 'approved').length,
      ordered: filteredPurchases.filter(p => p.status === 'ordered').length,
      shipped: filteredPurchases.filter(p => p.status === 'shipped').length,
      received: filteredPurchases.filter(p => p.status === 'received').length,
      assigned: filteredPurchases.filter(p => p.status === 'assigned').length,
      cancelled: filteredPurchases.filter(p => p.status === 'cancelled').length,
      totalValue: filteredPurchases.reduce((sum, p) => sum + ((p.unit_cost || 0) * (p.quantity || 1)), 0)
    }

    // Transform data for response
    const transformedPurchases = filteredPurchases.map(p => ({
      id: p.id,
      request_number: p.request_number,
      status: p.status,
      source: p.source,

      // Product info
      product_id: p.product_id,
      product_name: p.product_name || p.products?.name,
      product_sku: p.product_sku || p.products?.sku,
      quantity: p.quantity,
      unit_cost: p.unit_cost,
      total_cost: (p.unit_cost || 0) * (p.quantity || 1),

      // Location partner info
      location_partner_id: p.location_partner_id,
      location_partner_name: p.location_partners?.company_legal_name || p.location_partners?.dba_name,

      // Venue info
      venue_id: p.venue_id,
      venue_name: p.venues?.venue_name,
      venue_location: p.venues ? `${p.venues.city}, ${p.venues.state}` : null,

      // Dates
      created_at: p.created_at,
      approved_at: p.approved_at,
      ordered_at: p.ordered_at,
      shipped_at: p.shipped_at,
      received_at: p.received_at,
      assigned_at: p.assigned_at,

      // Tracking
      tracking_number: p.tracking_number,
      order_reference: p.order_reference,

      // Notes
      notes: p.notes,

      // Ownership
      ownership: p.ownership
    }))

    return NextResponse.json({
      success: true,
      purchases: transformedPurchases,
      stats: summary
    })

  } catch (error) {
    console.error('GET /api/portal/purchase-history error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
