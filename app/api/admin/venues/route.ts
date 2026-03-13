// =============================================================================
// app/api/admin/venues/route.ts
// Admin API for Venues - WITH location_partners join and ROI tracking
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Helper: Get current coin prices
async function getCoinPrices() {
  const { data } = await supabase
    .from('coin_prices')
    .select('xnet_30d_avg, hnt_30d_avg')
    .order('date', { ascending: false })
    .limit(1)
    .single()

  return {
    xnetPrice: data?.xnet_30d_avg || 0.011,
    hntPrice: data?.hnt_30d_avg || 2.00
  }
}

// Helper: Calculate venue ROI from device earnings
async function calculateVenueROI(venues: any[], deviceData: Record<string, any>, includeROI: boolean = true) {
  if (!includeROI || venues.length === 0) {
    return venues.map(v => ({
      ...v,
      device_count: deviceData[v.id]?.count || 0,
      total_device_cost: 0,
      cumulative_return_usd: 0,
      roi_percentage: 0,
      breakeven_status: 'not_hit'
    }))
  }

  const { xnetPrice, hntPrice } = await getCoinPrices()
  const venueIds = venues.map(v => v.id)

  // Get all devices for these venues with their purchase costs
  const { data: devices } = await supabase
    .from('devices')
    .select('id, venue_id, mac_address, purchase_cost')
    .in('venue_id', venueIds)

  // Get MAC addresses for earnings lookup
  const macAddresses = devices?.map(d => d.mac_address).filter(Boolean) || []

  // Fetch XNET earnings by venue_id
  const { data: xnetEarnings } = await supabase
    .from('xnet_earnings')
    .select('venue_id, total_rewards')
    .in('venue_id', venueIds)

  // Fetch Helium earnings by venue_id
  const { data: heliumEarnings } = await supabase
    .from('helium_earnings')
    .select('venue_id, total_rewards')
    .in('venue_id', venueIds)

  // Build venue data map
  const venueDataMap = new Map<string, {
    deviceCount: number,
    totalCost: number,
    xnetEarnings: number,
    heliumEarnings: number
  }>()

  // Initialize from devices
  devices?.forEach(d => {
    const existing = venueDataMap.get(d.venue_id) || {
      deviceCount: 0,
      totalCost: 0,
      xnetEarnings: 0,
      heliumEarnings: 0
    }
    existing.deviceCount++
    existing.totalCost += parseFloat(d.purchase_cost) || 0
    venueDataMap.set(d.venue_id, existing)
  })

  // Add earnings
  xnetEarnings?.forEach(e => {
    const existing = venueDataMap.get(e.venue_id) || {
      deviceCount: 0,
      totalCost: 0,
      xnetEarnings: 0,
      heliumEarnings: 0
    }
    existing.xnetEarnings += parseFloat(e.total_rewards) || 0
    venueDataMap.set(e.venue_id, existing)
  })

  heliumEarnings?.forEach(e => {
    const existing = venueDataMap.get(e.venue_id) || {
      deviceCount: 0,
      totalCost: 0,
      xnetEarnings: 0,
      heliumEarnings: 0
    }
    existing.heliumEarnings += parseFloat(e.total_rewards) || 0
    venueDataMap.set(e.venue_id, existing)
  })

  // Calculate ROI for each venue
  return venues.map(venue => {
    const data = venueDataMap.get(venue.id) || {
      deviceCount: deviceData[venue.id]?.count || 0,
      totalCost: 0,
      xnetEarnings: 0,
      heliumEarnings: 0
    }

    const earningsUsd = (data.xnetEarnings * xnetPrice) + (data.heliumEarnings * hntPrice)
    const roi = data.totalCost > 0 ? ((earningsUsd / data.totalCost) * 100) : 0
    const breakevenHit = data.totalCost > 0 && earningsUsd >= data.totalCost

    let breakevenStatus: 'hit' | 'approaching' | 'not_hit' = 'not_hit'
    if (breakevenHit) {
      breakevenStatus = 'hit'
    } else if (roi >= 75) {
      breakevenStatus = 'approaching'
    }

    return {
      ...venue,
      device_count: data.deviceCount,
      total_device_cost: Math.round(data.totalCost * 100) / 100,
      cumulative_return_usd: Math.round(earningsUsd * 100) / 100,
      xnet_earnings_tokens: Math.round(data.xnetEarnings * 100) / 100,
      helium_earnings_tokens: Math.round(data.heliumEarnings * 100) / 100,
      roi_percentage: Math.round(roi * 10) / 10,
      breakeven_status: breakevenStatus,
      breakeven_hit: breakevenHit
    }
  })
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    const partnerId = searchParams.get('partnerId')
    const status = searchParams.get('status')
    const includeROI = searchParams.get('includeROI') !== 'false'

    // Single venue fetch
    if (id) {
      const { data: venue, error } = await supabase
        .from('venues')
        .select(`
          *,
          location_partners (
            id,
            partner_id,
            company_legal_name,
            contact_first_name,
            contact_last_name,
            contact_email
          )
        `)
        .eq('id', id)
        .single()

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // Get device count
      const { count } = await supabase
        .from('devices')
        .select('*', { count: 'exact', head: true })
        .eq('venue_id', id)

      const [enrichedVenue] = await calculateVenueROI(
        [{ ...venue, device_count: count || 0 }],
        { [id]: { count: count || 0 } },
        includeROI
      )

      return NextResponse.json({ venue: enrichedVenue })
    }

    // List all venues with partner info
    let query = supabase
      .from('venues')
      .select(`
        *,
        location_partners (
          id,
          partner_id,
          company_legal_name,
          contact_first_name,
          contact_last_name,
          contact_email
        )
      `)
      .order('created_at', { ascending: false })

    if (partnerId) {
      query = query.eq('location_partner_id', partnerId)
    }
    if (status) {
      query = query.eq('status', status)
    }

    const { data: venues, error } = await query.limit(200)

    if (error) {
      console.error('Venues fetch error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Get device counts for each venue
    const venueIds = venues?.map(v => v.id) || []
    let deviceData: Record<string, { count: number }> = {}

    if (venueIds.length > 0) {
      const { data: devices } = await supabase
        .from('devices')
        .select('venue_id')
        .in('venue_id', venueIds)

      if (devices) {
        devices.forEach(d => {
          deviceData[d.venue_id] = {
            count: (deviceData[d.venue_id]?.count || 0) + 1
          }
        })
      }
    }

    // Calculate ROI for all venues
    const enrichedVenues = await calculateVenueROI(venues || [], deviceData, includeROI)

    // Calculate summary stats
    const stats = {
      total: enrichedVenues.length,
      totalCost: enrichedVenues.reduce((sum, v) => sum + (v.total_device_cost || 0), 0),
      totalEarnings: enrichedVenues.reduce((sum, v) => sum + (v.cumulative_return_usd || 0), 0),
      breakevenCount: enrichedVenues.filter(v => v.breakeven_hit).length,
      approachingCount: enrichedVenues.filter(v => v.breakeven_status === 'approaching').length,
      avgROI: enrichedVenues.length > 0
        ? enrichedVenues.reduce((sum, v) => sum + (v.roi_percentage || 0), 0) / enrichedVenues.length
        : 0
    }

    return NextResponse.json({
      venues: enrichedVenues,
      stats: {
        ...stats,
        totalCost: Math.round(stats.totalCost * 100) / 100,
        totalEarnings: Math.round(stats.totalEarnings * 100) / 100,
        avgROI: Math.round(stats.avgROI * 10) / 10
      }
    })

  } catch (error) {
    console.error('GET /api/admin/venues error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Generate venue_id
    const { count } = await supabase
      .from('venues')
      .select('*', { count: 'exact', head: true })

    const venueId = `VEN-${String((count || 0) + 1).padStart(3, '0')}`

    const { data, error } = await supabase
      .from('venues')
      .insert({
        venue_id: venueId,
        venue_name: body.venue_name,
        venue_type: body.venue_type,
        address_line_1: body.address_line_1,
        city: body.city,
        state: body.state,
        zip: body.zip,
        location_partner_id: body.location_partner_id || null,
        status: body.status || 'pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select(`
        *,
        location_partners (
          id,
          partner_id,
          company_legal_name
        )
      `)
      .single()

    if (error) {
      console.error('Venue create error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, venue: data })

  } catch (error) {
    console.error('POST /api/admin/venues error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, ...updateData } = body

    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('venues')
      .update({
        ...updateData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select(`
        *,
        location_partners (
          id,
          partner_id,
          company_legal_name
        )
      `)
      .single()

    if (error) {
      console.error('Venue update error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, venue: data })

  } catch (error) {
    console.error('PUT /api/admin/venues error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 })
    }

    const { error } = await supabase
      .from('venues')
      .delete()
      .eq('id', id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('DELETE /api/admin/venues error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
