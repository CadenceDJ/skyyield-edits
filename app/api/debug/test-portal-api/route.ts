import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const FRANK_USER_ID = '16de02c9-1501-4c99-b9c9-800dab376ec5'

export async function GET() {
  // Simulate exactly what location-partner API does during impersonation

  // Step 1: Get user with location_partner_ids
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, email, location_partner_ids')
    .eq('id', FRANK_USER_ID)
    .single()

  if (userError || !user) {
    return NextResponse.json({ error: 'User not found', userError })
  }

  // Step 2: Check if location_partner_ids is array
  const lpIds = user.location_partner_ids
  const isArray = Array.isArray(lpIds)
  const hasItems = isArray && lpIds.length > 0

  // Step 3: If array, get all partners
  let partners: any[] = []
  if (hasItems) {
    const { data, error } = await supabase
      .from('location_partners')
      .select('*')
      .in('id', lpIds)
    partners = data || []
  }

  // Step 4: Get venues for all partners
  let venues: any[] = []
  const partnerIds = partners.map(p => p.id)
  if (partnerIds.length > 0) {
    const { data } = await supabase
      .from('venues')
      .select('id, venue_id, venue_name, city, state, status, location_partner_id')
      .in('location_partner_id', partnerIds)
    venues = data || []
  }

  // Step 5: Get devices for all venues
  let devices: any[] = []
  const venueIds = venues.map(v => v.id)
  if (venueIds.length > 0) {
    const { data } = await supabase
      .from('devices')
      .select('id, device_id, device_name, status, venue_id')
      .in('venue_id', venueIds)
    devices = data || []
  }

  // Build the EXACT same response structure as location-partner API
  const totalVenues = venues.length
  const totalDevices = devices.length
  const activeDevices = devices.filter(d => d.status === 'online' || d.status === 'active').length

  // Enhance venues with device counts (same as location-partner API)
  const venuesWithDevices = venues.map(venue => ({
    ...venue,
    deviceCount: devices.filter(d => d.venue_id === venue.id).length,
    activeDeviceCount: devices.filter(d => d.venue_id === venue.id && (d.status === 'online' || d.status === 'active')).length,
  }))

  return NextResponse.json({
    success: true,
    // Debug section
    _test: {
      user: {
        id: user.id,
        email: user.email,
        location_partner_ids: lpIds,
        isArray,
        hasItems,
        arrayLength: isArray ? lpIds.length : 0
      },
      partnerIds: partners.map(p => p.id),
      venueIds: venues.map(v => v.id),
    },
    // Same structure as location-partner API
    partner: partners[0] ? {
      id: partners[0].id,
      partner_id: partners[0].partner_id,
      company_legal_name: partners[0].company_legal_name,
      contact_first_name: partners[0].contact_first_name,
      contact_last_name: partners[0].contact_last_name,
    } : null,
    stats: {
      totalVenues,
      totalDevices,
      activeDevices,
      totalEarnings: 0,
      thisMonthEarnings: 0,
    },
    venues: venuesWithDevices,
    devices: devices,
  })
}
