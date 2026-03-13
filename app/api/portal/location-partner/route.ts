// app/api/portal/location-partner/route.ts
// Updated to support multi-location partners (parent-child relationship)
// Now supports admin impersonation via cookies
// Derives devices from XNET earnings if devices table is empty

import { NextRequest, NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

// Fallback prices if API fails
const FALLBACK_XNET_PRICE = 0.01
const FALLBACK_HNT_PRICE = 5.00

// Cache for crypto prices (refresh every 5 minutes)
let priceCache: { xnet: number; hnt: number; timestamp: number } | null = null
const PRICE_CACHE_DURATION = 5 * 60 * 1000 // 5 minutes

async function getTokenPrices(): Promise<{ xnet: number; hnt: number }> {
  // Return cached prices if fresh
  if (priceCache && Date.now() - priceCache.timestamp < PRICE_CACHE_DURATION) {
    return { xnet: priceCache.xnet, hnt: priceCache.hnt }
  }

  try {
    // Fetch 30-day average prices from CoinGecko
    const API_KEY = process.env.COINGECKO_API_KEY || ''
    const [hntRes, xnetRes] = await Promise.all([
      fetch(`https://api.coingecko.com/api/v3/coins/helium/market_chart?vs_currency=usd&days=30&interval=daily&x_cg_demo_api_key=${API_KEY}`),
      fetch(`https://api.coingecko.com/api/v3/coins/xnet-mobile-2/market_chart?vs_currency=usd&days=30&interval=daily&x_cg_demo_api_key=${API_KEY}`)
    ])

    let xnetPrice = FALLBACK_XNET_PRICE
    let hntPrice = FALLBACK_HNT_PRICE

    if (xnetRes.ok) {
      const xnetData = await xnetRes.json()
      const prices = xnetData.prices as [number, number][]
      if (prices?.length > 0) {
        xnetPrice = prices.reduce((sum, p) => sum + p[1], 0) / prices.length // 30-day avg
      }
    }

    if (hntRes.ok) {
      const hntData = await hntRes.json()
      const prices = hntData.prices as [number, number][]
      if (prices?.length > 0) {
        hntPrice = prices.reduce((sum, p) => sum + p[1], 0) / prices.length // 30-day avg
      }
    }

    // Update cache
    priceCache = { xnet: xnetPrice, hnt: hntPrice, timestamp: Date.now() }

    console.log('[Location Portal] Fetched dynamic token prices:', { xnetPrice, hntPrice })
    return { xnet: xnetPrice, hnt: hntPrice }
  } catch (error) {
    console.error('[Location Portal] Error fetching token prices, using fallback:', error)
    return { xnet: FALLBACK_XNET_PRICE, hnt: FALLBACK_HNT_PRICE }
  }
}

export async function GET(_request: NextRequest) {
  try {
    // Check for preview mode with partnerId parameter
    const { searchParams } = new URL(_request.url)
    const previewPartnerId = searchParams.get('partnerId')

    // PREVIEW MODE: Admin requesting specific partner's data
    if (previewPartnerId) {
      const { userId: currentClerkId } = await auth()

      // Must be logged in
      if (!currentClerkId) {
        console.log('[location-partner API] Preview mode attempted without auth')
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      }

      // Verify requester is admin
      const { data: requester } = await supabase
        .from('users')
        .select('is_admin, email')
        .eq('clerk_id', currentClerkId)
        .single()

      if (!requester?.is_admin) {
        console.log('[location-partner API] Non-admin attempted preview access:', requester?.email)
        return NextResponse.json({ error: 'Unauthorized - Admin only' }, { status: 403 })
      }

      console.log('[location-partner API] Admin preview mode for partner:', previewPartnerId, 'by:', requester.email)

      // Get the specified partner's data
      const { data: partner, error: partnerError } = await supabase
        .from('location_partners')
        .select('*')
        .eq('id', previewPartnerId)
        .single()

      if (partnerError || !partner) {
        console.log('[location-partner API] Partner not found:', previewPartnerId, partnerError?.message)
        return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
      }

      // Get venues for this partner
      const { data: venues } = await supabase
        .from('venues')
        .select('*')
        .eq('location_partner_id', previewPartnerId)
        .order('venue_name')

      const venueIds = venues?.map(v => v.id) || []

      // Get devices for these venues
      const { data: devices } = venueIds.length > 0
        ? await supabase.from('devices').select('*').in('venue_id', venueIds)
        : { data: [] }

      // Get XNET earnings for this partner
      const { data: xnetEarnings } = await supabase
        .from('xnet_earnings')
        .select('*')
        .eq('location_partner_id', previewPartnerId)
        .order('date', { ascending: false })
        .limit(500)

      // Get Helium earnings for this partner
      const { data: heliumEarnings } = await supabase
        .from('helium_earnings')
        .select('*')
        .eq('location_partner_id', previewPartnerId)
        .order('month', { ascending: false })
        .limit(500)

      // Get Trolley payments if partner has recipient ID
      let trolleyPayments: any[] = []
      if (partner.trolley_recipient_id) {
        const { data: payments } = await supabase
          .from('trolley_payments')
          .select('*')
          .eq('recipient_id', partner.trolley_recipient_id)
          .order('paid_at', { ascending: false })
        trolleyPayments = payments || []
      }

      // Get token prices
      const tokenPrices = await getTokenPrices()

      // Calculate basic stats
      const totalVenues = venues?.length || 0
      const totalDevices = devices?.length || 0
      const activeDevices = devices?.filter(d => d.status === 'active' || d.status === 'online').length || 0

      // Calculate earnings
      const xnetTokensTotal = xnetEarnings?.reduce((sum, e) =>
        sum + (e.for_poc || 0) + (e.for_data || 0) + (e.bonus || 0), 0) || 0
      const heliumTokensTotal = heliumEarnings?.reduce((sum, e) =>
        sum + (e.total_rewards || e.rewards || 0) + (e.poc || 0), 0) || 0
      const totalEarnings = (xnetTokensTotal * tokenPrices.xnet) + (heliumTokensTotal * tokenPrices.hnt)

      // Enhance venues with device counts
      const venuesWithDevices = venues?.map(venue => ({
        ...venue,
        deviceCount: devices?.filter(d => d.venue_id === venue.id).length || 0,
        activeDeviceCount: devices?.filter(d => d.venue_id === venue.id && (d.status === 'active' || d.status === 'online')).length || 0,
      }))

      console.log('[location-partner API] Preview mode returning data:', {
        partnerId: partner.id,
        partnerName: partner.company_legal_name,
        venues: totalVenues,
        devices: totalDevices,
        xnetEarnings: xnetEarnings?.length || 0,
      })

      // Return partner data for preview
      return NextResponse.json({
        success: true,
        isPreviewMode: true,
        partner: {
          id: partner.id,
          partner_id: partner.partner_id,
          company_legal_name: partner.company_legal_name,
          dba_name: partner.dba_name,
          contact_first_name: partner.contact_first_name,
          contact_last_name: partner.contact_last_name,
          contact_email: partner.contact_email,
          contact_phone: partner.contact_phone,
          pipeline_stage: partner.pipeline_stage,
          commission_type: partner.commission_type,
          commission_percentage: partner.commission_percentage,
          commission_flat_fee: partner.commission_flat_fee,
          trolley_recipient_id: partner.trolley_recipient_id,
          trolley_status: partner.trolley_status,
          allTrolleyRecipientIds: partner.trolley_recipient_id ? [partner.trolley_recipient_id] : [],
          trial_status: partner.trial_status,
          trial_end_date: partner.trial_end_date,
          contract_status: partner.contract_status,
          loi_status: partner.loi_status,
          hasChildPartners: false,
          managedLocationCount: 0,
        },
        stats: {
          totalVenues,
          totalDevices,
          activeDevices,
          totalEarnings,
          thisMonthEarnings: 0, // Simplified for preview
          xnetEarningsCount: xnetEarnings?.length || 0,
          heliumEarningsCount: heliumEarnings?.length || 0,
        },
        venues: venuesWithDevices || [],
        devices: devices || [],
        xnetEarnings: xnetEarnings || [],
        heliumEarnings: heliumEarnings || [],
        trolleyPayments,
        tokenPrices: {
          xnet: tokenPrices.xnet,
          hnt: tokenPrices.hnt,
          source: '30d_average',
        },
        _debug: {
          isPreviewMode: true,
          previewPartnerId,
          adminEmail: requester.email,
        }
      })
    }

    // NORMAL MODE: Check for impersonation cookies first
    const cookieStore = await cookies()
    const impersonateUserId = cookieStore.get('impersonate_user_id')?.value
    const originalAdminClerkId = cookieStore.get('original_admin_clerk_id')?.value

    let partner = null
    let allPartners: any[] = []  // Store ALL partner records for this user
    let partnerIds: string[] = []
    let userEmail: string | undefined
    let isImpersonating = false
    let effectiveUserId: string | null = null

    // If impersonating, verify admin and use impersonated partner
    if (impersonateUserId && originalAdminClerkId) {
      isImpersonating = true
      effectiveUserId = impersonateUserId
      const { userId: currentClerkId } = await auth()

      // Verify the current session is the original admin
      if (currentClerkId !== originalAdminClerkId) {
        return NextResponse.json({
          success: false,
          error: 'Invalid impersonation session'
        }, { status: 401 })
      }

      // Verify original user is still an admin
      const { data: adminCheck } = await supabase
        .from('users')
        .select('is_admin')
        .eq('clerk_id', originalAdminClerkId)
        .single()

      if (!adminCheck?.is_admin) {
        return NextResponse.json({
          success: false,
          error: 'Admin privileges required'
        }, { status: 403 })
      }

      // Get the impersonated user to check for location_partner_ids array
      const { data: impersonatedUser } = await supabase
        .from('users')
        .select('id, email, location_partner_ids')
        .eq('id', impersonateUserId)
        .single()

      if (impersonatedUser) {
        userEmail = impersonatedUser.email

        // Check if user has multiple partners (location_partner_ids array)
        const lpIds = impersonatedUser.location_partner_ids
        if (lpIds && Array.isArray(lpIds) && lpIds.length > 0) {
          const { data: foundPartners } = await supabase
            .from('location_partners')
            .select('*')
            .in('id', lpIds)

          if (foundPartners && foundPartners.length > 0) {
            // Sort partners to match the order in location_partner_ids array
            const orderedPartners = lpIds
              .map((id: string) => foundPartners.find((p: any) => p.id === id))
              .filter(Boolean)

            partner = orderedPartners[0]
            allPartners = orderedPartners
            partnerIds = orderedPartners.map((p: any) => p.id)
          }
        }

        // If no partners found via array, try by user_id link (might have multiple)
        if (!partner) {
          const { data: userLinkedPartners } = await supabase
            .from('location_partners')
            .select('*')
            .eq('user_id', impersonatedUser.id)

          if (userLinkedPartners && userLinkedPartners.length > 0) {
            partner = userLinkedPartners[0]
            allPartners = userLinkedPartners
            partnerIds = userLinkedPartners.map(p => p.id)
          }
        }

        // Fallback: try by email - get ALL partners with matching email
        if (!partner && userEmail) {
          const { data: emailMatchedPartners } = await supabase
            .from('location_partners')
            .select('*')
            .eq('contact_email', userEmail)

          if (emailMatchedPartners && emailMatchedPartners.length > 0) {
            partner = emailMatchedPartners[0]
            allPartners = emailMatchedPartners
            partnerIds = emailMatchedPartners.map(p => p.id)

            console.log('[Location Portal] Impersonation: Found multiple partners by email:', {
              email: userEmail,
              partnerCount: emailMatchedPartners.length,
              partnerIds,
            })
          }
        }
      }
    } else {
      // Normal auth flow - not impersonating
      const { userId } = await auth()
      const user = await currentUser()

      if (!userId || !user) {
        return NextResponse.json({
          success: false,
          error: 'Not authenticated'
        }, { status: 401 })
      }

      effectiveUserId = userId
      userEmail = user.emailAddresses[0]?.emailAddress

      // First, find user in users table - check for location_partner_ids array
      const { data: userData } = await supabase
        .from('users')
        .select('id, user_type, location_partner_ids')
        .eq('clerk_id', userId)
        .single()

      // Check if user has multiple partners (location_partner_ids array)
      if (userData?.location_partner_ids && userData.location_partner_ids.length > 0) {
        const { data: foundPartners } = await supabase
          .from('location_partners')
          .select('*')
          .in('id', userData.location_partner_ids)

        if (foundPartners && foundPartners.length > 0) {
          // Sort partners to match the order in location_partner_ids array
          const orderedPartners = userData.location_partner_ids
            .map((id: string) => foundPartners.find((p: any) => p.id === id))
            .filter(Boolean)

          partner = orderedPartners[0]
          allPartners = orderedPartners
          partnerIds = orderedPartners.map((p: any) => p.id)
        }
      }

      // If no partners found via array, try by user_id link (might have multiple)
      if (!partner && userData?.id) {
        const { data: userLinkedPartners } = await supabase
          .from('location_partners')
          .select('*')
          .eq('user_id', userData.id)

        if (userLinkedPartners && userLinkedPartners.length > 0) {
          partner = userLinkedPartners[0]
          allPartners = userLinkedPartners
          partnerIds = userLinkedPartners.map(p => p.id)
        }
      }

      // Fallback: try by email - get ALL partners with matching email
      if (!partner && userEmail) {
        const { data: emailMatchedPartners } = await supabase
          .from('location_partners')
          .select('*')
          .eq('contact_email', userEmail)

        if (emailMatchedPartners && emailMatchedPartners.length > 0) {
          partner = emailMatchedPartners[0]
          allPartners = emailMatchedPartners
          partnerIds = emailMatchedPartners.map(p => p.id)

          console.log('[Location Portal] Found multiple partners by email:', {
            email: userEmail,
            partnerCount: emailMatchedPartners.length,
            partnerIds,
            partners: emailMatchedPartners.map(p => ({
              id: p.id,
              partner_id: p.partner_id,
              company_legal_name: p.company_legal_name,
              trolley_recipient_id: p.trolley_recipient_id,
            })),
          })

          // Auto-link ALL partners if not linked
          if (userData?.id) {
            for (const p of emailMatchedPartners) {
              if (!p.user_id) {
                await supabase
                  .from('location_partners')
                  .update({ user_id: userData.id })
                  .eq('id', p.id)
              }
            }
          }
        }
      }
    }

    if (!partner) {
      return NextResponse.json({
        success: false,
        error: 'No location partner account found for this user',
        _debug: {
          isImpersonating,
          effectiveUserId,
          impersonateUserId: impersonateUserId || null,
          hasOriginalAdminClerkId: !!originalAdminClerkId,
          userEmail: userEmail || null,
        }
      }, { status: 404 })
    }

    // If partnerIds wasn't set earlier (multi-partner case), set it now
    if (partnerIds.length === 0) {
      partnerIds = [partner.id]
      allPartners = [partner]
    }

    // Find child partners (locations that roll up to ANY of the user's partners)
    const { data: childPartners } = await supabase
      .from('location_partners')
      .select('id, partner_id, company_legal_name, contact_email, pipeline_stage, trolley_recipient_id')
      .in('parent_partner_id', partnerIds)

    // Collect ALL Trolley recipient IDs from all partner records AND managed locations
    // trolley_recipient_id must be set in the database (no hardcoded fallbacks)
    const partnerTrolleyIds = allPartners
      .map(p => p.trolley_recipient_id)
      .filter(Boolean) as string[]

    const managedLocationTrolleyIds = (childPartners || [])
      .map(p => p.trolley_recipient_id)
      .filter(Boolean) as string[]

    const allTrolleyRecipientIds = [...new Set([...partnerTrolleyIds, ...managedLocationTrolleyIds])]

    console.log('[Location Portal] All partners and Trolley IDs:', {
      partnerCount: allPartners.length,
      managedLocationCount: childPartners?.length || 0,
      partnerTrolleyIds,
      managedLocationTrolleyIds,
      allTrolleyRecipientIds,
      partners: allPartners.map(p => ({
        id: p.id,
        partner_id: p.partner_id,
        company_legal_name: p.company_legal_name,
        trolley_recipient_id: p.trolley_recipient_id,
      })),
      managedLocations: (childPartners || []).map(p => ({
        id: p.id,
        partner_id: p.partner_id,
        company_legal_name: p.company_legal_name,
        trolley_recipient_id: p.trolley_recipient_id,
      })),
    })

    if (childPartners && childPartners.length > 0) {
      partnerIds = [...partnerIds, ...childPartners.map(c => c.id)]
    }

    // DIRECT DEVICE LOOKUP: Get all unique MAC addresses from xnet_earnings first
    // This bypasses venue linking issues and ensures we find devices by their actual MACs
    const { data: allXnetMacs } = await supabase
      .from('xnet_earnings')
      .select('mac_address')
      .in('location_partner_id', partnerIds)

    const uniqueMacsFromXnet = [...new Set((allXnetMacs || []).map(e => e.mac_address).filter(Boolean))]

    console.log('[Location Portal] DIRECT MAC LOOKUP from xnet_earnings:', {
      partnerIds,
      uniqueMacsFound: uniqueMacsFromXnet.length,
      macs: uniqueMacsFromXnet,
    })

    // Fetch devices directly by MAC address (bypasses venue linking)
    let rawDevices: any[] = []
    if (uniqueMacsFromXnet.length > 0) {
      const { data: devicesByMac, error: macError } = await supabase
        .from('devices')
        .select('id, device_id, device_name, device_type, mac_address, status, venue_id, monthly_data_gb, monthly_earnings')
        .in('mac_address', uniqueMacsFromXnet)

      rawDevices = devicesByMac || []
      console.log('[Location Portal] DEVICES FOUND BY DIRECT MAC LOOKUP:', {
        count: rawDevices.length,
        error: macError?.message || null,
        devices: rawDevices.map(d => ({
          mac_address: d.mac_address,
          device_name: d.device_name,
          device_id: d.device_id,
        })),
      })
    }

    // Fetch ALL venues for this partner and any child partners
    const { data: venues, error: venuesError } = await supabase
      .from('venues')
      .select(`
        id,
        venue_id,
        venue_name,
        city,
        state,
        square_footage,
        venue_type,
        status,
        location_partner_id
      `)
      .in('location_partner_id', partnerIds)
      .order('venue_name')

    const venueIds = venues?.map(v => v.id) || []

    // CRITICAL DEBUG: Log partnerIds and venueIds before device query
    console.log('[Location Portal] VENUE QUERY DEBUG:', {
      partnerIdsUsed: partnerIds,
      partnerCount: partnerIds.length,
      venuesError: venuesError?.message || null,
      venuesFound: venues?.length || 0,
      venueIds,
      venues: venues?.map(v => ({
        id: v.id,
        venue_id: v.venue_id,
        venue_name: v.venue_name,
        location_partner_id: v.location_partner_id,
      })) || [],
    })

    // rawDevices was already populated by DIRECT MAC LOOKUP above
    // If direct MAC lookup found devices, we use those (they have correct device_name)
    // Additional venue-based lookup is skipped since MAC lookup is more reliable

    // Fetch XNET earnings for ALL partners
    const { data: xnetEarnings, error: xnetError } = await supabase
      .from('xnet_earnings')
      .select('*')
      .in('location_partner_id', partnerIds)
      .order('date', { ascending: false })
      .limit(1000)

    // Debug: Check if xnet_earnings exist but aren't linked to this partner
    const { data: allXnetEarnings, count: totalXnetCount } = await supabase
      .from('xnet_earnings')
      .select('*', { count: 'exact' })
      .limit(5)

    // Debug: Also try fetching by venue_id directly
    const { data: xnetByVenue } = venueIds.length > 0 ? await supabase
      .from('xnet_earnings')
      .select('*')
      .in('venue_id', venueIds)
      .order('date', { ascending: false })
      .limit(100) : { data: null }

    console.log('[Location Portal] XNET Earnings Query Debug:', {
      partnerIds,
      venueIds: venueIds.slice(0, 5),
      queryByPartnerId: {
        count: xnetEarnings?.length || 0,
        error: xnetError?.message,
      },
      queryByVenueId: {
        count: xnetByVenue?.length || 0,
      },
      allXnetInDb: {
        totalCount: totalXnetCount,
        sample: allXnetEarnings?.slice(0, 2).map(e => ({
          mac: e.mac_address,
          location_partner_id: e.location_partner_id,
          venue_id: e.venue_id,
          total_rewards: e.total_rewards,
        })),
      },
    })

    // Use xnetByVenue as fallback if xnetEarnings is empty
    const effectiveXnetEarnings = (xnetEarnings && xnetEarnings.length > 0) ? xnetEarnings : (xnetByVenue || [])

    // Fetch Helium/HNT earnings for ALL partners
    const { data: heliumEarnings } = await supabase
      .from('helium_earnings')
      .select('*')
      .in('location_partner_id', partnerIds)
      .order('month', { ascending: false })
      .limit(1000)

    // Also try fetching Helium by venue_id directly as fallback
    const { data: heliumByVenue } = venueIds.length > 0 ? await supabase
      .from('helium_earnings')
      .select('*')
      .in('venue_id', venueIds)
      .order('month', { ascending: false })
      .limit(100) : { data: null }

    const effectiveHeliumEarnings = (heliumEarnings && heliumEarnings.length > 0) ? heliumEarnings : (heliumByVenue || [])

    console.log('[Location Portal] Helium Earnings Query Debug:', {
      partnerIds,
      heliumByPartnerId: heliumEarnings?.length || 0,
      heliumByVenueId: heliumByVenue?.length || 0,
      effectiveCount: effectiveHeliumEarnings.length,
      sample: effectiveHeliumEarnings.slice(0, 2).map(e => ({
        mac: e.mac_address,
        month: e.month,
        rewards: e.rewards,
        poc: e.poc,
        total_rewards: e.total_rewards,
      })),
    })

    // Fetch dynamic token prices (30-day average from CoinGecko)
    const tokenPrices = await getTokenPrices()
    const XNET_PRICE_USD = tokenPrices.xnet
    const HNT_PRICE_USD = tokenPrices.hnt

    // Build a lookup map from devices table by normalized MAC address
    const devicesTableByMac = new Map<string, any>()
    if (rawDevices && rawDevices.length > 0) {
      for (const device of rawDevices) {
        if (device.mac_address) {
          const normalizedMac = device.mac_address.toLowerCase().replace(/[:-]/g, '')
          devicesTableByMac.set(normalizedMac, device)
        }
      }
    }

    // AGGRESSIVE DEBUG: Log ENTIRE devices table map
    console.log('[Location Portal] DEVICES TABLE MAP (FULL):', {
      rawDevicesCount: rawDevices?.length || 0,
      devicesWithMac: devicesTableByMac.size,
      // Show ALL entries in the map
      allMapEntries: Array.from(devicesTableByMac.entries()).map(([key, device]) => ({
        normalizedMacKey: key,
        device_name: device.device_name,
        original_mac: device.mac_address,
      })),
      // Show ALL raw devices
      allRawDevices: rawDevices?.map(d => ({
        id: d.id,
        device_name: d.device_name,
        mac_address: d.mac_address,
        normalizedMac: d.mac_address?.toLowerCase().replace(/[:-]/g, ''),
        venue_id: d.venue_id,
      })) || [],
    })

    // Derive devices from XNET earnings (for cases where devices table is empty)
    // XNET earnings are keyed by mac_address, not device_id
    const xnetDeviceMap = new Map<string, any>()
    if (effectiveXnetEarnings && effectiveXnetEarnings.length > 0) {
      for (const earning of effectiveXnetEarnings) {
        // XNET earnings use mac_address as the identifier (not device_id)
        if (earning.mac_address && earning.venue_id) {
          const key = earning.mac_address.toLowerCase().replace(/[:-]/g, '')

          // Try to find device name from devices table
          const matchedDevice = devicesTableByMac.get(key)

          // Debug: log each MAC address lookup
          console.log('[Location Portal] MAC lookup:', {
            earningMac: earning.mac_address,
            normalizedKey: key,
            matchedDevice: matchedDevice ? {
              id: matchedDevice.id,
              device_name: matchedDevice.device_name,
              mac_address: matchedDevice.mac_address,
            } : null,
            devicesTableKeys: Array.from(devicesTableByMac.keys()).slice(0, 5),
          })

          if (!xnetDeviceMap.has(key)) {
            xnetDeviceMap.set(key, {
              id: matchedDevice?.id || `xnet-${earning.mac_address}`,
              device_id: matchedDevice?.device_id || earning.mac_address,
              device_name: matchedDevice?.device_name || null,  // Use device name from devices table
              device_type: matchedDevice?.device_type || 'xnet_radio',
              mac_address: earning.mac_address,
              status: matchedDevice?.status || 'active',
              venue_id: earning.venue_id,
              last_seen: earning.date,
              monthly_data_gb: 0,
              monthly_earnings: 0,
              // XNET-specific fields
              totalXnetTokens: 0,
              totalPocTokens: 0,
              totalDataTokens: 0,
              totalBonusTokens: 0,
              derivedFromXnet: !matchedDevice,
            })
          }
          // Accumulate earnings per device
          const device = xnetDeviceMap.get(key)!
          device.totalXnetTokens += earning.total_rewards || 0
          device.totalPocTokens += earning.for_poc || 0
          device.totalDataTokens += earning.for_data || 0
          device.totalBonusTokens += earning.bonus || 0
        }
      }
    }

    // Merge devices: ALWAYS prefer devices table records, only use XNET-derived as fallback
    const deviceMap = new Map<string, any>()

    // Create lookup maps for matching devices by multiple identifiers
    const devicesByDeviceId = new Map<string, any>()
    const devicesByMac = new Map<string, any>()

    // First, add all devices from devices table (these have proper names)
    if (rawDevices && rawDevices.length > 0) {
      for (const device of rawDevices) {
        const enrichedDevice = {
          ...device,
          totalXnetTokens: 0,
          totalPocTokens: 0,
          totalDataTokens: 0,
          totalBonusTokens: 0,
          derivedFromXnet: false,
        }

        // Use internal id as primary key to avoid null device_id issues
        deviceMap.set(device.id, enrichedDevice)

        // Build lookup indexes for matching with XNET data
        if (device.device_id) {
          devicesByDeviceId.set(device.device_id.toLowerCase(), enrichedDevice)
        }
        if (device.mac_address) {
          devicesByMac.set(device.mac_address.toLowerCase().replace(/[:-]/g, ''), enrichedDevice)
        }
      }
    }

    // Now process XNET earnings - merge into existing devices or create new ones
    // The xnetDeviceMap is keyed by normalized MAC address
    for (const [normalizedMac, xnetDevice] of xnetDeviceMap) {
      // Try to find matching device from devices table by MAC address
      const existingDevice = devicesByMac.get(normalizedMac)

      if (existingDevice) {
        // Merge XNET token data into existing device (keep device table's name/info)
        existingDevice.totalXnetTokens = xnetDevice.totalXnetTokens
        existingDevice.totalPocTokens = xnetDevice.totalPocTokens
        existingDevice.totalDataTokens = xnetDevice.totalDataTokens
        existingDevice.totalBonusTokens = xnetDevice.totalBonusTokens
      } else {
        // No matching device in devices table - add XNET-derived device
        deviceMap.set(xnetDevice.id, xnetDevice)
      }
    }

    const devices = Array.from(deviceMap.values())

    // Calculate XNET totals per venue
    const venueXnetTotals = new Map<string, { tokens: number, poc: number, data: number, bonus: number }>()
    for (const device of devices) {
      const venueId = device.venue_id
      if (venueId) {
        if (!venueXnetTotals.has(venueId)) {
          venueXnetTotals.set(venueId, { tokens: 0, poc: 0, data: 0, bonus: 0 })
        }
        const totals = venueXnetTotals.get(venueId)!
        totals.tokens += device.totalXnetTokens || 0
        totals.poc += device.totalPocTokens || 0
        totals.data += device.totalDataTokens || 0
        totals.bonus += device.totalBonusTokens || 0
      }
    }

    // Calculate overall XNET totals
    const totalXnetTokens = devices.reduce((sum, d) => sum + (d.totalXnetTokens || 0), 0)
    const totalPocTokens = devices.reduce((sum, d) => sum + (d.totalPocTokens || 0), 0)
    const totalDataTokens = devices.reduce((sum, d) => sum + (d.totalDataTokens || 0), 0)
    const totalBonusTokens = devices.reduce((sum, d) => sum + (d.totalBonusTokens || 0), 0)

    // Get this month's XNET earnings
    const now = new Date()
    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const thisMonthXnetEarnings = effectiveXnetEarnings?.filter(e => e.date?.startsWith(thisMonth)) || []
    const thisMonthXnetTokens = thisMonthXnetEarnings.reduce((sum, e) => sum + (e.total_rewards || 0), 0)

    // Fetch commission history for ALL partners
    const { data: commissions } = await supabase
      .from('commissions')
      .select('*')
      .in('location_partner_id', partnerIds)
      .order('commission_month', { ascending: false })
      .limit(24)

    // Fetch Trolley payment history from Supabase (synced by admin portal)
    let trolleyPayments: any[] = []
    if (allTrolleyRecipientIds.length > 0) {
      console.log('[Location Portal] Fetching Trolley payments for:', allTrolleyRecipientIds)

      const { data: payments, error: paymentsError } = await supabase
        .from('trolley_payments')
        .select('*')
        .in('recipient_id', allTrolleyRecipientIds)
        .order('paid_at', { ascending: false })

      if (paymentsError) {
        console.error('[Location Portal] Trolley payments query error:', paymentsError.message)
      }

      trolleyPayments = payments || []
      console.log('[Location Portal] Trolley payments found:', trolleyPayments.length)

      // Calculate totals
      const paidPayments = trolleyPayments.filter(p => ['paid', 'completed'].includes(p.status?.toLowerCase()))
      const pendingPayments = trolleyPayments.filter(p => ['pending', 'processing'].includes(p.status?.toLowerCase()))
      console.log('[Location Portal] Trolley payment totals:', {
        recipientIds: allTrolleyRecipientIds,
        totalPaid: paidPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
        totalPending: pendingPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
        paidCount: paidPayments.length,
        pendingCount: pendingPayments.length,
      })
    }

    // Debug: Log earnings data sources
    console.log('[Location Portal] Earnings debug:', {
      xnetEarningsCount: effectiveXnetEarnings?.length || 0,
      xnetEarningsSample: effectiveXnetEarnings?.slice(0, 2).map(e => ({
        date: e.date,
        mac: e.mac_address,
        for_poc: e.for_poc,
        for_data: e.for_data,
        bonus: e.bonus,
        total_rewards: e.total_rewards
      })),
      commissionsCount: commissions?.length || 0,
      commissionsSample: commissions?.slice(0, 2),
      totalXnetTokens,
      totalPocTokens,
      totalDataTokens,
      totalBonusTokens,
    })

    // Calculate totals
    const totalVenues = venues?.length || 0
    const totalDevices = devices.length
    const activeDevices = devices.filter(d => d.status === 'online' || d.status === 'active').length

    // Primary earnings from XNET tokens - convert to USD
    const xnetTokensTotal = effectiveXnetEarnings?.reduce((sum, e) =>
      sum + (e.for_poc || 0) + (e.for_data || 0) + (e.bonus || 0), 0) || 0
    const thisMonthXnetTokens_calc = thisMonthXnetEarnings.reduce((sum, e) =>
      sum + (e.for_poc || 0) + (e.for_data || 0) + (e.bonus || 0), 0)

    // Helium/HNT earnings - convert to USD
    const heliumTokensTotal = effectiveHeliumEarnings?.reduce((sum, e) =>
      sum + (e.total_rewards || e.rewards || 0) + (e.poc || 0), 0) || 0
    const thisMonthHelium = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const thisMonthHeliumEarnings = effectiveHeliumEarnings?.filter(e => e.month?.startsWith(thisMonthHelium)) || []
    const thisMonthHeliumTokens = thisMonthHeliumEarnings.reduce((sum, e) =>
      sum + (e.total_rewards || e.rewards || 0) + (e.poc || 0), 0)

    // Convert tokens to USD
    const xnetTotalUSD = xnetTokensTotal * XNET_PRICE_USD
    const thisMonthXnetUSD = thisMonthXnetTokens_calc * XNET_PRICE_USD
    const heliumTotalUSD = heliumTokensTotal * HNT_PRICE_USD
    const thisMonthHeliumUSD = thisMonthHeliumTokens * HNT_PRICE_USD

    // Combined network earnings (XNET + Helium)
    const combinedNetworkEarningsUSD = xnetTotalUSD + heliumTotalUSD
    const thisMonthCombinedUSD = thisMonthXnetUSD + thisMonthHeliumUSD

    // Use commissions if available, otherwise use combined network earnings
    const commissionsTotal = commissions?.reduce((sum, c) => sum + (c.amount || 0), 0) || 0
    const totalEarnings = commissionsTotal > 0 ? commissionsTotal : combinedNetworkEarningsUSD
    const thisMonthEarnings = commissionsTotal > 0 ? (commissions?.[0]?.amount || 0) : thisMonthCombinedUSD

    console.log('[Location Portal] Earnings breakdown:', {
      xnet: { tokens: xnetTokensTotal, usd: xnetTotalUSD },
      helium: { tokens: heliumTokensTotal, usd: heliumTotalUSD },
      combined: combinedNetworkEarningsUSD,
      commissionsTotal,
      totalEarnings,
    })

    // Calculate per-venue earnings in USD (sum XNET + Helium tokens for venue * prices)
    const venueEarningsUSD = new Map<string, number>()
    for (const earning of effectiveXnetEarnings) {
      if (earning.venue_id) {
        const tokens = (earning.for_poc || 0) + (earning.for_data || 0) + (earning.bonus || 0)
        const usd = tokens * XNET_PRICE_USD
        venueEarningsUSD.set(earning.venue_id, (venueEarningsUSD.get(earning.venue_id) || 0) + usd)
      }
    }
    // Add Helium earnings to venue totals
    for (const earning of effectiveHeliumEarnings) {
      if (earning.venue_id) {
        const tokens = (earning.total_rewards || earning.rewards || 0) + (earning.poc || 0)
        const usd = tokens * HNT_PRICE_USD
        venueEarningsUSD.set(earning.venue_id, (venueEarningsUSD.get(earning.venue_id) || 0) + usd)
      }
    }

    // Enhance venues with device counts and XNET totals
    const venuesWithDevices = venues?.map(venue => {
      const venueDevices = devices.filter(d => d.venue_id === venue.id)
      const xnetTotals = venueXnetTotals.get(venue.id) || { tokens: 0, poc: 0, data: 0, bonus: 0 }
      const venueEarnings = venueEarningsUSD.get(venue.id) || 0
      return {
        ...venue,
        deviceCount: venueDevices.length,
        activeDeviceCount: venueDevices.filter(d => d.status === 'active' || d.status === 'online').length,
        totalXnetTokens: xnetTotals.tokens,
        totalPocTokens: xnetTotals.poc,
        totalDataTokens: xnetTotals.data,
        totalBonusTokens: xnetTotals.bonus,
        earningsUSD: venueEarnings,  // Per-venue earnings in USD
      }
    })

    // Include child partner info for reference
    const managedLocations = childPartners?.map(cp => ({
      id: cp.id,
      partnerId: cp.partner_id,
      companyName: cp.company_legal_name,
      email: cp.contact_email,
      stage: cp.pipeline_stage,
    })) || []

    return NextResponse.json({
      success: true,
      partner: {
        id: partner.id,
        partner_id: partner.partner_id,
        company_legal_name: partner.company_legal_name,
        dba_name: partner.dba_name,
        contact_first_name: partner.contact_first_name,
        contact_last_name: partner.contact_last_name,
        contact_email: partner.contact_email,
        contact_phone: partner.contact_phone,
        pipeline_stage: partner.pipeline_stage,
        commission_type: partner.commission_type,
        commission_percentage: partner.commission_percentage,
        commission_flat_fee: partner.commission_flat_fee,
        trolley_recipient_id: partner.trolley_recipient_id,
        trolley_status: partner.trolley_status,
        // All Trolley recipient IDs for multi-partner users
        allTrolleyRecipientIds,
        last_payment_amount: partner.last_payment_amount,
        last_payment_date: partner.last_payment_date,
        trial_status: partner.trial_status,
        trial_end_date: partner.trial_end_date,
        contract_status: partner.contract_status,
        loi_status: partner.loi_status,
        loi_document_url: partner.loi_document_url,
        contract_document_url: partner.contract_document_url,
        // Multi-location fields
        hasChildPartners: managedLocations.length > 0,
        managedLocationCount: managedLocations.length,
      },
      // Stats
      stats: {
        totalVenues,
        totalDevices,
        activeDevices,
        totalEarnings,
        thisMonthEarnings,
        managedLocations: managedLocations.length,
        // XNET token earnings
        totalXnetTokens,
        totalPocTokens,
        totalDataTokens,
        totalBonusTokens,
        thisMonthXnetTokens,
        xnetEarningsCount: effectiveXnetEarnings?.length || 0,
        // Helium/HNT token earnings
        totalHeliumTokens: heliumTokensTotal,
        thisMonthHeliumTokens,
        heliumEarningsCount: effectiveHeliumEarnings?.length || 0,
        // USD breakdowns
        xnetTotalUSD,
        heliumTotalUSD,
        combinedNetworkEarningsUSD,
      },
      // Data
      venues: venuesWithDevices || [],
      devices: devices,
      commissions: commissions || [],
      xnetEarnings: effectiveXnetEarnings || [],
      heliumEarnings: effectiveHeliumEarnings || [],
      trolleyPayments: trolleyPayments || [],
      managedLocations,
      // Dynamic token prices (30-day average)
      tokenPrices: {
        xnet: XNET_PRICE_USD,
        hnt: HNT_PRICE_USD,
        source: '30d_average',
        cached: priceCache ? true : false,
      },
      // Debug info
      _debug: {
        isImpersonating,
        effectiveUserId,
        partnerIdUsed: partner.id,
        partnerIds,
        venueCount: venues?.length || 0,
        venueIds,
        rawDeviceCount: rawDevices?.length || 0,
        xnetDerivedDeviceCount: xnetDeviceMap.size,
        mergedDeviceCount: devices.length,
        xnetEarningsCount: effectiveXnetEarnings?.length || 0,
        xnetQueryInfo: {
          byPartnerId: xnetEarnings?.length || 0,
          byVenueId: xnetByVenue?.length || 0,
          totalInDb: totalXnetCount,
        },
        trolleyPaymentsCount: trolleyPayments?.length || 0,
        // Device matching debug - MAC addresses are normalized (lowercase, no separators)
        rawDeviceSample: rawDevices?.slice(0, 3).map(d => ({
          id: d.id,
          device_id: d.device_id,
          device_name: d.device_name,
          mac_address: d.mac_address,
          normalizedMac: d.mac_address?.toLowerCase().replace(/[:-]/g, ''),
        })),
        xnetDeviceSample: Array.from(xnetDeviceMap.entries()).slice(0, 3).map(([normalizedMacKey, d]) => ({
          normalizedMacKey,
          mac_address: d.mac_address,
          device_name: d.device_name,
          venue_id: d.venue_id,
          totalXnetTokens: d.totalXnetTokens,
        })),
        // Show which MAC addresses matched vs didn't match
        devicesByMacKeys: Array.from(devicesByMac.keys()).slice(0, 5),
        xnetMapKeys: Array.from(xnetDeviceMap.keys()).slice(0, 5),
        // Earnings breakdown
        earnings: {
          commissionsTotal,
          xnetTokensTotal,
          xnetTotalUSD,
          totalEarnings,
          thisMonthEarnings,
          tokenPrices: { XNET_PRICE_USD, HNT_PRICE_USD },
          xnetEarningsSample: effectiveXnetEarnings?.slice(0, 2).map(e => ({
            date: e.date,
            for_poc: e.for_poc,
            for_data: e.for_data,
            bonus: e.bonus,
            total_rewards: e.total_rewards,
          })),
        },
      }
    })

  } catch (error) {
    console.error('Location partner portal error:', error)
    return NextResponse.json({
      success: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
}

// POST - Update partner profile or add venue
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const body = await request.json()
    const { action } = body

    // Get user's partner record
    const { data: userData } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { data: partner } = await supabase
      .from('location_partners')
      .select('id')
      .eq('user_id', userData.id)
      .single()

    if (!partner) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
    }

    switch (action) {
      case 'update_profile':
        const { contact_phone, company_address, company_city, company_state, company_zip } = body
        await supabase
          .from('location_partners')
          .update({
            contact_phone,
            company_address1: company_address,
            company_city,
            company_state,
            company_zip,
            updated_at: new Date().toISOString(),
          })
          .eq('id', partner.id)
        return NextResponse.json({ success: true, message: 'Profile updated' })

      case 'add_venue':
        const { venue_name, address, city, state, zip, venue_type, square_footage } = body
        const { data: newVenue, error: venueError } = await supabase
          .from('venues')
          .insert({
            location_partner_id: partner.id,
            venue_name,
            address,
            city,
            state,
            zip,
            venue_type,
            square_footage,
            status: 'pending',
          })
          .select()
          .single()

        if (venueError) {
          return NextResponse.json({ error: venueError.message }, { status: 500 })
        }
        return NextResponse.json({ success: true, venue: newVenue })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

  } catch (error) {
    console.error('Location partner POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
