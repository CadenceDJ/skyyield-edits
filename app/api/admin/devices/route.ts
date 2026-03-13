// =============================================================================
// app/api/admin/devices/route.ts
// Admin API for Devices - WITH venues, location_partners joins, and ROI tracking
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Helper: Calculate days since a date
function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null
  const date = new Date(dateStr)
  const now = new Date()
  return Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
}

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

// Helper: Calculate device ROI from earnings
async function calculateDeviceROI(devices: any[], includeEarnings: boolean = true) {
  if (!includeEarnings || devices.length === 0) {
    return devices.map(d => ({
      ...d,
      cumulative_earnings_usd: 0,
      days_since_purchase: daysSince(d.purchase_date),
      roi_percentage: 0,
      breakeven_hit: false,
      breakeven_date: null
    }))
  }

  const { xnetPrice, hntPrice } = await getCoinPrices()

  // Get all MAC addresses
  const macAddresses = devices
    .map(d => d.mac_address)
    .filter(Boolean)

  if (macAddresses.length === 0) {
    return devices.map(d => ({
      ...d,
      cumulative_earnings_usd: 0,
      days_since_purchase: daysSince(d.purchase_date),
      roi_percentage: 0,
      breakeven_hit: false,
      breakeven_date: null
    }))
  }

  // Fetch XNET earnings by MAC address
  const { data: xnetEarnings } = await supabase
    .from('xnet_earnings')
    .select('mac_address, total_rewards, date')
    .in('mac_address', macAddresses)

  // Fetch Helium earnings by MAC address
  const { data: heliumEarnings } = await supabase
    .from('helium_earnings')
    .select('mac_address, total_rewards, month')
    .in('mac_address', macAddresses)

  // Build earnings map by MAC address
  const earningsMap = new Map<string, { xnet: number; helium: number; firstDate: string | null }>()

  xnetEarnings?.forEach(e => {
    const existing = earningsMap.get(e.mac_address) || { xnet: 0, helium: 0, firstDate: null }
    existing.xnet += parseFloat(e.total_rewards) || 0
    if (!existing.firstDate || e.date < existing.firstDate) {
      existing.firstDate = e.date
    }
    earningsMap.set(e.mac_address, existing)
  })

  heliumEarnings?.forEach(e => {
    const existing = earningsMap.get(e.mac_address) || { xnet: 0, helium: 0, firstDate: null }
    existing.helium += parseFloat(e.total_rewards) || 0
    if (!existing.firstDate || e.month < existing.firstDate) {
      existing.firstDate = e.month
    }
    earningsMap.set(e.mac_address, existing)
  })

  // Calculate ROI for each device
  return devices.map(device => {
    const earnings = earningsMap.get(device.mac_address) || { xnet: 0, helium: 0, firstDate: null }
    const earningsUsd = (earnings.xnet * xnetPrice) + (earnings.helium * hntPrice)
    const cost = parseFloat(device.purchase_cost) || 0
    const daysSincePurchase = daysSince(device.purchase_date)
    const roi = cost > 0 ? ((earningsUsd / cost) * 100) : 0
    const breakevenHit = cost > 0 && earningsUsd >= cost

    return {
      ...device,
      cumulative_earnings_usd: Math.round(earningsUsd * 100) / 100,
      xnet_earnings: Math.round(earnings.xnet * 100) / 100,
      helium_earnings: Math.round(earnings.helium * 100) / 100,
      days_since_purchase: daysSincePurchase,
      roi_percentage: Math.round(roi * 10) / 10,
      breakeven_hit: breakevenHit,
      breakeven_date: breakevenHit ? earnings.firstDate : null // Simplified - actual would need more logic
    }
  })
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    const venueId = searchParams.get('venueId')
    const partnerId = searchParams.get('partnerId')
    const status = searchParams.get('status')
    const includeROI = searchParams.get('includeROI') !== 'false'

    // Single device fetch
    if (id) {
      const { data: device, error } = await supabase
        .from('devices')
        .select(`
          *,
          venues (
            id,
            venue_id,
            venue_name,
            city,
            state,
            location_partner_id,
            location_partners (
              id,
              partner_id,
              company_legal_name,
              contact_first_name,
              contact_last_name
            )
          )
        `)
        .eq('id', id)
        .single()

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      const [enrichedDevice] = await calculateDeviceROI([device], includeROI)
      return NextResponse.json({ device: enrichedDevice })
    }

    // List all devices with venue and partner info
    let query = supabase
      .from('devices')
      .select(`
        *,
        venues (
          id,
          venue_id,
          venue_name,
          city,
          state,
          location_partner_id,
          location_partners (
            id,
            partner_id,
            company_legal_name,
            contact_first_name,
            contact_last_name
          )
        )
      `)
      .order('created_at', { ascending: false })

    if (venueId) {
      query = query.eq('venue_id', venueId)
    }
    if (status) {
      query = query.eq('status', status)
    }

    const { data: devices, error } = await query.limit(500)

    if (error) {
      console.error('Devices fetch error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Filter by partnerId if provided (devices -> venues -> location_partner_id)
    let filteredDevices = devices || []
    if (partnerId) {
      filteredDevices = filteredDevices.filter(d =>
        d.venues?.location_partner_id === partnerId
      )
    }

    // Calculate ROI for all devices
    const enrichedDevices = await calculateDeviceROI(filteredDevices, includeROI)

    // Calculate summary stats
    const stats = {
      total: enrichedDevices.length,
      totalCost: enrichedDevices.reduce((sum, d) => sum + (parseFloat(d.purchase_cost) || 0), 0),
      totalEarnings: enrichedDevices.reduce((sum, d) => sum + (d.cumulative_earnings_usd || 0), 0),
      breakevenCount: enrichedDevices.filter(d => d.breakeven_hit).length,
      avgROI: enrichedDevices.length > 0
        ? enrichedDevices.reduce((sum, d) => sum + (d.roi_percentage || 0), 0) / enrichedDevices.length
        : 0
    }

    return NextResponse.json({
      devices: enrichedDevices,
      stats: {
        ...stats,
        totalCost: Math.round(stats.totalCost * 100) / 100,
        totalEarnings: Math.round(stats.totalEarnings * 100) / 100,
        avgROI: Math.round(stats.avgROI * 10) / 10
      }
    })

  } catch (error) {
    console.error('GET /api/admin/devices error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Generate device_id
    const { count } = await supabase
      .from('devices')
      .select('*', { count: 'exact', head: true })

    const deviceId = `DEV-${String((count || 0) + 1).padStart(5, '0')}`

    const { data, error } = await supabase
      .from('devices')
      .insert({
        device_id: deviceId,
        device_name: body.device_name,
        device_type: body.device_type || 'access_point',
        serial_number: body.serial_number,
        mac_address: body.mac_address,
        venue_id: body.venue_id || null,
        status: body.status || 'pending',
        purchase_date: body.purchase_date || null,
        purchase_cost: body.purchase_cost || 0,
        installed_date: body.installed_date || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select(`
        *,
        venues (
          id,
          venue_id,
          venue_name,
          city,
          state,
          location_partner_id,
          location_partners (
            company_legal_name
          )
        )
      `)
      .single()

    if (error) {
      console.error('Device create error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, device: data })

  } catch (error) {
    console.error('POST /api/admin/devices error:', error)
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
      .from('devices')
      .update({
        ...updateData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select(`
        *,
        venues (
          id,
          venue_id,
          venue_name,
          city,
          state,
          location_partner_id,
          location_partners (
            company_legal_name
          )
        )
      `)
      .single()

    if (error) {
      console.error('Device update error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, device: data })

  } catch (error) {
    console.error('PUT /api/admin/devices error:', error)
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
      .from('devices')
      .delete()
      .eq('id', id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('DELETE /api/admin/devices error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
