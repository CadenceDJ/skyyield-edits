import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const SYNC_API_KEY = process.env.EARNINGS_SYNC_API_KEY || 'skyyield-sync-2024'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Frank Lopez's venue configuration - USE EXISTING VENUES
const FRANK_VENUES = [
  {
    venue_id: 'VEN-003', // Phenix Salon Suites - East Village
    location_partner_id: '896ae360-57a6-41e8-bc5e-180d143c2758',
    venue_name: 'Phenix East Village'
  },
  {
    venue_id: 'VEN-004', // Phenix Salon Suites - Seal Beach Village
    location_partner_id: '2bb90f6c-6409-4c55-9da9-e4bb11c1cada',
    venue_name: 'Phenix Seal Beach'
  },
  {
    venue_id: 'VEN-002', // Phenix Salon Suites - Whittier
    location_partner_id: '1f6c2921-4606-4347-b9ca-75f6cba30891',
    venue_name: 'Phenix Whittier'
  },
  {
    venue_id: 'VEN-001', // Phenix Salon Suites - Cypress
    location_partner_id: '7ce534a1-b78c-4db7-9a67-6a384c38e469',
    venue_name: 'Phenix Cypress'
  },
  {
    venue_id: 'VEN-005', // Phenix Salon Suites - Torrance Crossroads
    location_partner_id: '98ac3680-b836-43bd-ae5d-dbddc458a0e1',
    venue_name: 'Phenix Torrance'
  },
]

// MAC addresses from xnet_earnings that need to be registered
const UNMATCHED_MACS = [
  '0cea14fbed17',
  '0cea14fc3fd9',
  '0cea14fc4239',
  '0cea14fc5bc9',
  '0cea14fcb765',
  '1c6a1b4d54f5',
  '1c6a1b4d5cb1',
  '1c6a1b4d5f4d',
  '1c6a1b4d8559',
  '1c6a1b4d8ccd',
]

async function generateVenueId(): Promise<string> {
  const { count } = await supabase
    .from('venues')
    .select('*', { count: 'exact', head: true })
  return `VEN-${String((count || 0) + 1).padStart(3, '0')}`
}

async function generateDeviceId(): Promise<string> {
  const { count } = await supabase
    .from('devices')
    .select('*', { count: 'exact', head: true })
  return `DEV-${String((count || 0) + 1).padStart(5, '0')}`
}

export async function GET(request: NextRequest) {
  const apiKey = request.headers.get('x-api-key')
  if (apiKey !== SYNC_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Preview mode - show what would be created
  const venueAssignments = UNMATCHED_MACS.map((mac, index) => {
    const venueIndex = Math.floor(index / 2) // 2 devices per venue
    const deviceNum = (index % 2) + 1 // Device 1 or 2
    const venue = FRANK_VENUES[venueIndex]
    return {
      mac_address: mac,
      venue_name: venue.venue_name,
      location_partner_id: venue.location_partner_id,
      device_name: `${venue.venue_name} - Device ${deviceNum}`,
      placement: deviceNum === 1 ? 'Indoor' : 'Outdoor'
    }
  })

  return NextResponse.json({
    success: true,
    message: 'Preview of device registration. POST to execute.',
    venues_to_create: FRANK_VENUES.length,
    devices_to_create: UNMATCHED_MACS.length,
    assignments: venueAssignments
  })
}

export async function POST(request: NextRequest) {
  const apiKey = request.headers.get('x-api-key')
  if (apiKey !== SYNC_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const results = {
    venues_created: 0,
    venues_existing: 0,
    devices_created: 0,
    devices_existing: 0,
    earnings_linked: 0,
    errors: [] as string[]
  }

  try {
    // Step 1: Get existing venues by venue_id
    const venueMap = new Map<string, { uuid: string; location_partner_id: string }>()

    for (const venueConfig of FRANK_VENUES) {
      // Get existing venue by venue_id
      const { data: existingVenue } = await supabase
        .from('venues')
        .select('id, location_partner_id')
        .eq('venue_id', venueConfig.venue_id)
        .single()

      if (existingVenue) {
        venueMap.set(venueConfig.venue_id, {
          uuid: existingVenue.id,
          location_partner_id: venueConfig.location_partner_id // Use intended partner
        })
        results.venues_existing++
      } else {
        results.errors.push(`Venue ${venueConfig.venue_id} not found`)
      }
    }

    // Step 2: Create devices for each MAC address
    for (let i = 0; i < UNMATCHED_MACS.length; i++) {
      const mac = UNMATCHED_MACS[i]
      const venueIndex = Math.floor(i / 2) // 2 devices per venue
      const deviceNum = (i % 2) + 1
      const venueConfig = FRANK_VENUES[venueIndex]
      const venueInfo = venueMap.get(venueConfig.venue_id)

      if (!venueInfo) {
        results.errors.push(`No venue found for MAC ${mac} (looking for ${venueConfig.venue_id})`)
        continue
      }

      // Check if device already exists
      const { data: existingDevice } = await supabase
        .from('devices')
        .select('id')
        .eq('mac_address', mac)
        .limit(1)
        .single()

      if (existingDevice) {
        results.devices_existing++
        continue
      }

      // Create new device with correct column names
      const deviceId = await generateDeviceId()
      const { error } = await supabase
        .from('devices')
        .insert({
          device_id: deviceId,
          device_name: `${venueConfig.venue_name} - Device ${deviceNum}`,
          device_type: 'access_point',
          serial_number: mac.toUpperCase(),
          mac_address: mac,
          venue_id: venueInfo.uuid,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })

      if (error) {
        results.errors.push(`Failed to create device ${mac}: ${error.message}`)
      } else {
        results.devices_created++
      }
    }

    // Step 3: Link earnings to venues via devices
    // Get all devices we just created/found
    const { data: allDevices } = await supabase
      .from('devices')
      .select('mac_address, venue_id')
      .in('mac_address', UNMATCHED_MACS)

    if (allDevices && allDevices.length > 0) {
      // For each device, get the venue's location_partner_id
      for (const device of allDevices) {
        // Get the venue to find location_partner_id
        const { data: venue } = await supabase
          .from('venues')
          .select('location_partner_id')
          .eq('id', device.venue_id)
          .single()

        if (venue) {
          // Update all xnet_earnings for this MAC
          const { count } = await supabase
            .from('xnet_earnings')
            .update({
              venue_id: device.venue_id,
              location_partner_id: venue.location_partner_id
            })
            .eq('mac_address', device.mac_address)

          if (count) results.earnings_linked += count
        }
      }
    }

    // Get final count of linked earnings
    const { count: linkedCount } = await supabase
      .from('xnet_earnings')
      .select('*', { count: 'exact', head: true })
      .not('venue_id', 'is', null)
      .in('mac_address', UNMATCHED_MACS)

    results.earnings_linked = linkedCount || 0

    return NextResponse.json({
      success: true,
      message: 'Device registration and earnings linking complete',
      results
    })

  } catch (error) {
    console.error('Registration error:', error)
    return NextResponse.json({
      error: 'Registration failed',
      details: String(error),
      partial_results: results
    }, { status: 500 })
  }
}
