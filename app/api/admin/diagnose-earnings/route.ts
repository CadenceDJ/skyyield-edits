import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const SYNC_API_KEY = process.env.EARNINGS_SYNC_API_KEY || 'skyyield-sync-2024'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const apiKey = request.headers.get('x-api-key')
  if (apiKey !== SYNC_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const partnerId = searchParams.get('partner_id')
  const userId = searchParams.get('user_id')

  try {
    const diagnostics: Record<string, any> = {}

    // 1. Count unlinked xnet_earnings
    const { count: unlinkedXnetCount } = await supabase
      .from('xnet_earnings')
      .select('*', { count: 'exact', head: true })
      .is('venue_id', null)

    diagnostics.unlinked_xnet_earnings = unlinkedXnetCount

    // 2. Count total xnet_earnings
    const { count: totalXnetCount } = await supabase
      .from('xnet_earnings')
      .select('*', { count: 'exact', head: true })

    diagnostics.total_xnet_earnings = totalXnetCount

    // 3. Sample MAC addresses from xnet_earnings
    const { data: xnetMacs } = await supabase
      .from('xnet_earnings')
      .select('mac_address')
      .limit(10)

    diagnostics.sample_xnet_macs = [...new Set(xnetMacs?.map(r => r.mac_address))]

    // 4. All MAC addresses from devices
    const { data: deviceMacs } = await supabase
      .from('devices')
      .select('mac_address, device_name, venue_id')

    diagnostics.devices = deviceMacs
    diagnostics.device_count = deviceMacs?.length || 0

    // 5. Find MAC format differences
    const deviceMacSet = new Set(deviceMacs?.map(d => d.mac_address?.toLowerCase()))
    const { data: allXnetMacs } = await supabase
      .from('xnet_earnings')
      .select('mac_address')

    const uniqueXnetMacs = [...new Set(allXnetMacs?.map(r => r.mac_address))]
    const unmatchedMacs = uniqueXnetMacs.filter(mac => !deviceMacSet.has(mac?.toLowerCase()))

    diagnostics.unmatched_earnings_macs = unmatchedMacs.slice(0, 20)
    diagnostics.unmatched_count = unmatchedMacs.length

    // 6. Check for case/format differences
    const formatAnalysis: Record<string, any> = {
      xnet_has_colons: uniqueXnetMacs.some(m => m?.includes(':')),
      xnet_has_uppercase: uniqueXnetMacs.some(m => m && m !== m.toLowerCase()),
      devices_has_colons: deviceMacs?.some(d => d.mac_address?.includes(':')),
      devices_has_uppercase: deviceMacs?.some(d => d.mac_address && d.mac_address !== d.mac_address.toLowerCase()),
    }
    diagnostics.format_analysis = formatAnalysis

    // 7. If user_id provided, get their partner chain
    if (userId) {
      const { data: user } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single()

      diagnostics.user = user

      if (user?.location_partner_id) {
        const { data: partner } = await supabase
          .from('location_partners')
          .select('id, contact_full_name, company_legal_name')
          .eq('id', user.location_partner_id)
          .single()

        diagnostics.location_partner = partner

        // Get venues for this partner
        const { data: venues } = await supabase
          .from('venues')
          .select('id, name, city, state')
          .eq('location_partner_id', user.location_partner_id)

        diagnostics.venues = venues
        diagnostics.venue_count = venues?.length || 0

        // Get devices for this partner's venues
        const venueIds = venues?.map(v => v.id) || []
        if (venueIds.length > 0) {
          const { data: partnerDevices } = await supabase
            .from('devices')
            .select('id, name, mac_address, venue_id')
            .in('venue_id', venueIds)

          diagnostics.partner_devices = partnerDevices
          diagnostics.partner_device_count = partnerDevices?.length || 0

          // Check if these devices have earnings
          const partnerMacs = partnerDevices?.map(d => d.mac_address).filter(Boolean) || []
          if (partnerMacs.length > 0) {
            const { data: partnerEarnings, count: earningsCount } = await supabase
              .from('xnet_earnings')
              .select('mac_address, date, total_rewards, venue_id, location_partner_id', { count: 'exact' })
              .in('mac_address', partnerMacs)
              .order('date', { ascending: false })
              .limit(20)

            diagnostics.partner_earnings_sample = partnerEarnings
            diagnostics.partner_earnings_count = earningsCount
          }
        }

        // Also check for earnings linked directly to this partner
        const { data: directLinkedEarnings, count: directCount } = await supabase
          .from('xnet_earnings')
          .select('mac_address, date, total_rewards', { count: 'exact' })
          .eq('location_partner_id', user.location_partner_id)
          .order('date', { ascending: false })
          .limit(10)

        diagnostics.direct_linked_earnings = directLinkedEarnings
        diagnostics.direct_linked_count = directCount
      }
    }

    // 8. If partner_id provided directly
    if (partnerId && !userId) {
      const { data: partner } = await supabase
        .from('location_partners')
        .select('id, contact_full_name, company_legal_name')
        .eq('id', partnerId)
        .single()

      diagnostics.location_partner = partner

      const { data: venues } = await supabase
        .from('venues')
        .select('id, name, city, state')
        .eq('location_partner_id', partnerId)

      diagnostics.venues = venues
      diagnostics.venue_count = venues?.length || 0

      const venueIds = venues?.map(v => v.id) || []
      if (venueIds.length > 0) {
        const { data: partnerDevices } = await supabase
          .from('devices')
          .select('id, name, mac_address, venue_id')
          .in('venue_id', venueIds)

        diagnostics.partner_devices = partnerDevices
        diagnostics.partner_device_count = partnerDevices?.length || 0
      }
    }

    return NextResponse.json({ success: true, diagnostics })
  } catch (error) {
    console.error('Diagnostics error:', error)
    return NextResponse.json({ error: 'Diagnostics failed', details: String(error) }, { status: 500 })
  }
}
