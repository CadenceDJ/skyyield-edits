import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Debug endpoint to verify Frank's data chain
// Frank's user ID: 16de02c9-1501-4c99-b9c9-800dab376ec5
export async function GET() {
  const frankUserId = '16de02c9-1501-4c99-b9c9-800dab376ec5'

  try {
    // Step 1: Get Frank's user record
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, clerk_id, location_partner_ids, user_roles')
      .eq('id', frankUserId)
      .single()

    if (userError) {
      return NextResponse.json({
        success: false,
        step: 'user_fetch',
        error: userError.message,
        frankUserId
      })
    }

    // Step 2: Get all location partners for Frank
    let partners: any[] = []
    let partnerIds: string[] = []

    if (user?.location_partner_ids && Array.isArray(user.location_partner_ids) && user.location_partner_ids.length > 0) {
      partnerIds = user.location_partner_ids

      const { data: partnerData, error: partnerError } = await supabase
        .from('location_partners')
        .select('id, partner_id, company_legal_name, dba_name, contact_first_name, contact_last_name, contact_email, pipeline_stage')
        .in('id', partnerIds)

      if (partnerError) {
        return NextResponse.json({
          success: false,
          step: 'partners_fetch',
          error: partnerError.message,
          user,
          partnerIds
        })
      }

      partners = partnerData || []
    }

    // Step 3: Get all venues for these partners
    let venues: any[] = []
    if (partnerIds.length > 0) {
      const { data: venueData, error: venueError } = await supabase
        .from('venues')
        .select('id, venue_id, venue_name, city, state, status, location_partner_id')
        .in('location_partner_id', partnerIds)

      if (venueError) {
        return NextResponse.json({
          success: false,
          step: 'venues_fetch',
          error: venueError.message,
          user,
          partners,
          partnerIds
        })
      }

      venues = venueData || []
    }

    // Step 4: Get all devices for these venues
    let devices: any[] = []
    const venueIds = venues.map(v => v.id)
    if (venueIds.length > 0) {
      const { data: deviceData, error: deviceError } = await supabase
        .from('devices')
        .select('id, device_id, device_name, mac_address, status, venue_id, monthly_data_gb')
        .in('venue_id', venueIds)

      if (deviceError) {
        return NextResponse.json({
          success: false,
          step: 'devices_fetch',
          error: deviceError.message,
          user,
          partners,
          venues,
          venueIds
        })
      }

      devices = deviceData || []
    }

    // Step 5: Get earnings for these partners (via location_partner_id)
    let earnings: any[] = []
    if (partnerIds.length > 0) {
      const { data: earningsData, error: earningsError } = await supabase
        .from('xnet_earnings')
        .select('id, venue_id, location_partner_id, total_rewards, for_poc, for_data, bonus, date')
        .in('location_partner_id', partnerIds)
        .order('date', { ascending: false })
        .limit(20)

      if (earningsError) {
        return NextResponse.json({
          success: false,
          step: 'earnings_fetch',
          error: earningsError.message,
          user,
          partners,
          venues,
          devices
        })
      }

      earnings = earningsData || []
    }

    // Calculate totals
    const totalEarnings = earnings.reduce((sum, e) => sum + (e.total_rewards || 0), 0)
    const activeDevices = devices.filter(d => d.status === 'active').length

    return NextResponse.json({
      success: true,
      summary: {
        partnerCount: partners.length,
        venueCount: venues.length,
        deviceCount: devices.length,
        activeDeviceCount: activeDevices,
        earningsRecordCount: earnings.length,
        totalEarnings
      },
      data: {
        user: {
          id: user.id,
          email: user.email,
          location_partner_ids: user.location_partner_ids,
          user_roles: user.user_roles
        },
        partners: partners.map(p => ({
          id: p.id,
          partner_id: p.partner_id,
          company_legal_name: p.company_legal_name,
          contact_name: `${p.contact_first_name} ${p.contact_last_name}`,
          pipeline_stage: p.pipeline_stage
        })),
        venues: venues.map(v => ({
          id: v.id,
          venue_name: v.venue_name,
          city: v.city,
          state: v.state,
          status: v.status,
          location_partner_id: v.location_partner_id
        })),
        devices: devices.map(d => ({
          id: d.id,
          device_id: d.device_id,
          device_name: d.device_name,
          status: d.status,
          venue_id: d.venue_id,
          monthly_data_gb: d.monthly_data_gb
        })),
        recentEarnings: earnings.slice(0, 5)
      }
    })
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message,
      stack: error.stack
    }, { status: 500 })
  }
}
