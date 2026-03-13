import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const SYNC_API_KEY = process.env.EARNINGS_SYNC_API_KEY || 'skyyield-sync-2024'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Mapping: location_partner_id -> correct venue_id (the original venues)
const CORRECT_VENUE_MAPPING = [
  {
    location_partner_id: '896ae360-57a6-41e8-bc5e-180d143c2758',
    correct_venue_id: 'VEN-003', // Phenix Salon Suites - East Village
    name: 'Phenix East Village'
  },
  {
    location_partner_id: '2bb90f6c-6409-4c55-9da9-e4bb11c1cada',
    correct_venue_id: 'VEN-004', // Phenix Salon Suites - Seal Beach Village
    name: 'Phenix Seal Beach'
  },
  {
    location_partner_id: '1f6c2921-4606-4347-b9ca-75f6cba30891',
    correct_venue_id: 'VEN-002', // Phenix Salon Suites - Whittier
    name: 'Phenix Whittier'
  },
  {
    location_partner_id: '7ce534a1-b78c-4db7-9a67-6a384c38e469',
    correct_venue_id: 'VEN-001', // Phenix Salon Suites - Cypress
    name: 'Phenix Cypress'
  },
  {
    location_partner_id: '98ac3680-b836-43bd-ae5d-dbddc458a0e1',
    correct_venue_id: 'VEN-005', // Phenix Salon Suites - Torrance Crossroads
    name: 'Phenix Torrance'
  },
]

// Duplicate venue_ids to delete
const DUPLICATE_VENUE_IDS = ['VEN-006', 'VEN-007', 'VEN-008', 'VEN-009']

// Duplicate device_ids to delete
const DUPLICATE_DEVICE_IDS = [
  'DEV-00021', 'DEV-00022', 'DEV-00023', 'DEV-00024', 'DEV-00025',
  'DEV-00026', 'DEV-00027', 'DEV-00028', 'DEV-00029', 'DEV-00030'
]

export async function GET(request: NextRequest) {
  const apiKey = request.headers.get('x-api-key')
  if (apiKey !== SYNC_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Preview mode - show what will be cleaned up
  const { data: duplicateVenues } = await supabase
    .from('venues')
    .select('id, venue_id, venue_name, created_at')
    .in('venue_id', DUPLICATE_VENUE_IDS)

  const { data: duplicateDevices } = await supabase
    .from('devices')
    .select('id, device_id, device_name, mac_address, status, created_at')
    .in('device_id', DUPLICATE_DEVICE_IDS)

  // Get correct venues
  const { data: correctVenues } = await supabase
    .from('venues')
    .select('id, venue_id, venue_name, location_partner_id')
    .in('venue_id', CORRECT_VENUE_MAPPING.map(v => v.correct_venue_id))

  // Count earnings that need re-linking
  const { count: earningsToRelink } = await supabase
    .from('xnet_earnings')
    .select('*', { count: 'exact', head: true })
    .not('venue_id', 'is', null)

  return NextResponse.json({
    success: true,
    message: 'Preview of cleanup. POST to execute.',
    duplicates_to_delete: {
      venues: duplicateVenues,
      devices: duplicateDevices
    },
    correct_venues: correctVenues,
    earnings_to_relink: earningsToRelink,
    mapping: CORRECT_VENUE_MAPPING
  })
}

export async function POST(request: NextRequest) {
  const apiKey = request.headers.get('x-api-key')
  if (apiKey !== SYNC_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const results = {
    devices_deleted: 0,
    venues_deleted: 0,
    earnings_relinked: 0,
    earnings_cleared: 0,
    errors: [] as string[]
  }

  try {
    // Step 1: Get the correct venue UUIDs
    const venueUuidMap = new Map<string, { uuid: string; location_partner_id: string }>()

    for (const mapping of CORRECT_VENUE_MAPPING) {
      const { data: venue } = await supabase
        .from('venues')
        .select('id, location_partner_id')
        .eq('venue_id', mapping.correct_venue_id)
        .single()

      if (venue) {
        venueUuidMap.set(mapping.correct_venue_id, {
          uuid: venue.id,
          location_partner_id: mapping.location_partner_id // Use the intended partner, not what's in DB
        })
      } else {
        results.errors.push(`Could not find venue ${mapping.correct_venue_id}`)
      }
    }

    // Step 2: Get the duplicate venue UUIDs so we can clear references
    const { data: duplicateVenueRecords } = await supabase
      .from('venues')
      .select('id, venue_id')
      .in('venue_id', DUPLICATE_VENUE_IDS)

    const duplicateVenueUuids = duplicateVenueRecords?.map(v => v.id) || []

    // Step 3: Clear xnet_earnings references to duplicate venues (set to null temporarily)
    if (duplicateVenueUuids.length > 0) {
      const { count: clearedCount } = await supabase
        .from('xnet_earnings')
        .update({ venue_id: null, location_partner_id: null })
        .in('venue_id', duplicateVenueUuids)

      results.earnings_cleared = clearedCount || 0
    }

    // Step 4: Delete duplicate devices
    const { data: deletedDevices, error: deviceError } = await supabase
      .from('devices')
      .delete()
      .in('device_id', DUPLICATE_DEVICE_IDS)
      .select('device_id')

    if (deviceError) {
      results.errors.push(`Device deletion error: ${deviceError.message}`)
    } else {
      results.devices_deleted = deletedDevices?.length || 0
    }

    // Step 5: Now delete duplicate venues (no more FK references)
    const { data: deletedVenues, error: venueError } = await supabase
      .from('venues')
      .delete()
      .in('venue_id', DUPLICATE_VENUE_IDS)
      .select('venue_id')

    if (venueError) {
      results.errors.push(`Venue deletion error: ${venueError.message}`)
    } else {
      results.venues_deleted = deletedVenues?.length || 0
    }

    // Step 6: Re-link xnet_earnings using existing devices
    const { data: existingDevices } = await supabase
      .from('devices')
      .select('mac_address, venue_id')
      .not('mac_address', 'is', null)
      .not('venue_id', 'is', null)

    if (existingDevices && existingDevices.length > 0) {
      for (const device of existingDevices) {
        // Get the venue to find location_partner_id
        const { data: venue } = await supabase
          .from('venues')
          .select('id, location_partner_id')
          .eq('id', device.venue_id)
          .single()

        if (venue) {
          // Update earnings for this device
          const { count } = await supabase
            .from('xnet_earnings')
            .update({
              venue_id: venue.id,
              location_partner_id: venue.location_partner_id
            })
            .eq('mac_address', device.mac_address)

          if (count) results.earnings_relinked += count
        }
      }
    }

    // Get final linked count
    const { count: finalLinkedCount } = await supabase
      .from('xnet_earnings')
      .select('*', { count: 'exact', head: true })
      .not('venue_id', 'is', null)

    const { count: stillUnlinkedCount } = await supabase
      .from('xnet_earnings')
      .select('*', { count: 'exact', head: true })
      .is('venue_id', null)

    return NextResponse.json({
      success: true,
      message: 'Cleanup complete',
      results: {
        ...results,
        final_linked_earnings: finalLinkedCount,
        still_unlinked: stillUnlinkedCount
      }
    })

  } catch (error) {
    console.error('Cleanup error:', error)
    return NextResponse.json({
      error: 'Cleanup failed',
      details: String(error),
      partial_results: results
    }, { status: 500 })
  }
}
