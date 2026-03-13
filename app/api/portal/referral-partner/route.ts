// app/api/portal/referral-partner/route.ts
// Updated to support admin impersonation via cookies
import { NextRequest, NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

export async function GET(request: NextRequest) {
  try {
    // Check for preview mode with partnerId parameter
    const { searchParams } = new URL(request.url)
    const previewPartnerId = searchParams.get('partnerId')

    // PREVIEW MODE: Admin requesting specific partner's data
    if (previewPartnerId) {
      const { userId: currentClerkId } = await auth()

      // Must be logged in
      if (!currentClerkId) {
        console.log('[referral-partner API] Preview mode attempted without auth')
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      }

      // Verify requester is admin
      const { data: requester } = await supabase
        .from('users')
        .select('is_admin, email')
        .eq('clerk_id', currentClerkId)
        .single()

      if (!requester?.is_admin) {
        console.log('[referral-partner API] Non-admin attempted preview access:', requester?.email)
        return NextResponse.json({ error: 'Unauthorized - Admin only' }, { status: 403 })
      }

      console.log('[referral-partner API] Admin preview mode for partner:', previewPartnerId, 'by:', requester.email)

      // Get the specified partner's data
      const { data: partner, error: partnerError } = await supabase
        .from('referral_partners')
        .select('*')
        .eq('id', previewPartnerId)
        .single()

      if (partnerError || !partner) {
        console.log('[referral-partner API] Partner not found:', previewPartnerId, partnerError?.message)
        return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
      }

      // Get referrals made by this partner (location partners they referred)
      const { data: referrals } = await supabase
        .from('location_partners')
        .select(`
          id, partner_id, company_legal_name, dba_name,
          contact_first_name, contact_last_name, contact_email,
          pipeline_stage, created_at, referred_by_partner_id
        `)
        .eq('referred_by_partner_id', previewPartnerId)
        .order('created_at', { ascending: false })

      // Get venue/device counts for referrals
      const referralIds = referrals?.map(r => r.id) || []
      let venueCounts: Record<string, number> = {}
      let deviceCounts: Record<string, number> = {}

      if (referralIds.length > 0) {
        const { data: venues } = await supabase
          .from('venues')
          .select('id, location_partner_id')
          .in('location_partner_id', referralIds)

        if (venues) {
          for (const venue of venues) {
            venueCounts[venue.location_partner_id] = (venueCounts[venue.location_partner_id] || 0) + 1
          }

          const venueIds = venues.map(v => v.id)
          if (venueIds.length > 0) {
            const { data: devices } = await supabase
              .from('devices')
              .select('id, venue_id')
              .in('venue_id', venueIds)

            if (devices) {
              const venueToPartner: Record<string, string> = {}
              for (const venue of venues) {
                venueToPartner[venue.id] = venue.location_partner_id
              }
              for (const device of devices) {
                const partnerId = venueToPartner[device.venue_id]
                if (partnerId) {
                  deviceCounts[partnerId] = (deviceCounts[partnerId] || 0) + 1
                }
              }
            }
          }
        }
      }

      // Get commissions
      const { data: commissions } = await supabase
        .from('monthly_commissions')
        .select('*')
        .eq('referral_partner_id', previewPartnerId)
        .order('commission_month', { ascending: false })
        .limit(12)

      // Get Trolley payments
      let trolleyPayments: any[] = []
      if (partner.trolley_recipient_id) {
        const { data: payments } = await supabase
          .from('trolley_payments')
          .select('*')
          .eq('recipient_id', partner.trolley_recipient_id)
          .order('paid_at', { ascending: false })
        trolleyPayments = payments || []
      }

      // Format referrals
      const formattedReferrals = (referrals || []).map(ref => ({
        id: ref.id,
        partner_id: ref.partner_id,
        company_name: ref.dba_name || ref.company_legal_name,
        company_legal_name: ref.company_legal_name,
        contact_name: `${ref.contact_first_name || ''} ${ref.contact_last_name || ''}`.trim(),
        contact_email: ref.contact_email,
        venue_count: venueCounts[ref.id] || 0,
        device_count: deviceCounts[ref.id] || 0,
        status: ref.pipeline_stage,
        pipeline_stage: ref.pipeline_stage,
        created_at: ref.created_at,
        commission_earned: 0,
      }))

      console.log('[referral-partner API] Preview mode returning data:', {
        partnerId: partner.id,
        partnerName: partner.company_name || partner.contact_name,
        referrals: formattedReferrals.length,
      })

      return NextResponse.json({
        success: true,
        isPreviewMode: true,
        partner: {
          id: partner.id,
          partner_id: partner.partner_id,
          company_name: partner.company_name,
          contact_name: partner.contact_name,
          contact_first_name: partner.contact_first_name,
          contact_last_name: partner.contact_last_name,
          contact_email: partner.contact_email,
          contact_phone: partner.contact_phone,
          pipeline_stage: partner.pipeline_stage,
          referral_code: partner.referral_code,
          commission_type: partner.commission_type,
          commission_percentage: partner.commission_percentage,
          commission_flat_fee: partner.commission_flat_fee,
          commission_per_referral: partner.commission_per_referral,
          total_referrals: formattedReferrals.length,
          active_referrals: formattedReferrals.filter(r => r.status === 'active').length,
          total_earned: partner.total_earned || 0,
          trolley_recipient_id: partner.trolley_recipient_id,
          trolley_status: partner.trolley_status,
          agreement_status: partner.agreement_status,
        },
        referrals: formattedReferrals,
        commissions: commissions || [],
        trolleyPayments,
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
    const impersonatePartnerId = cookieStore.get('impersonate_partner_id')?.value
    const originalAdminClerkId = cookieStore.get('original_admin_clerk_id')?.value

    let partner = null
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

      // If we have a partner ID cookie, fetch that partner directly
      if (impersonatePartnerId) {
        const { data } = await supabase
          .from('referral_partners')
          .select('*')
          .eq('id', impersonatePartnerId)
          .single()
        partner = data
      }

      // If no partner found via ID, try to find via impersonated user
      if (!partner && impersonateUserId) {
        const { data: impersonatedUser } = await supabase
          .from('users')
          .select('id, email')
          .eq('id', impersonateUserId)
          .single()

        if (impersonatedUser) {
          userEmail = impersonatedUser.email

          // Try by user_id link
          const { data } = await supabase
            .from('referral_partners')
            .select('*')
            .eq('user_id', impersonatedUser.id)
            .single()
          partner = data

          // Fallback: try by email
          if (!partner && userEmail) {
            const { data: emailMatch } = await supabase
              .from('referral_partners')
              .select('*')
              .eq('contact_email', userEmail)
              .single()
            partner = emailMatch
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

      userEmail = user.emailAddresses[0]?.emailAddress
      effectiveUserId = userId

      // First, try to find user in users table
      const { data: userData } = await supabase
        .from('users')
        .select('id, user_type')
        .eq('clerk_id', userId)
        .single()

      if (userData?.id) {
        // Try by user_id link
        const { data } = await supabase
          .from('referral_partners')
          .select('*')
          .eq('user_id', userData.id)
          .single()
        partner = data
      }

      if (!partner && userEmail) {
        // Fallback: try by email
        const { data } = await supabase
          .from('referral_partners')
          .select('*')
          .eq('contact_email', userEmail)
          .single()
        partner = data

        // Auto-link if found by email but not linked
        const { data: userData2 } = await supabase
          .from('users')
          .select('id')
          .eq('clerk_id', userId)
          .single()

        if (partner && userData2?.id && !partner.user_id) {
          await supabase
            .from('referral_partners')
            .update({ user_id: userData2.id })
            .eq('id', partner.id)
        }
      }
    }

    if (!partner) {
      return NextResponse.json({
        success: false,
        error: 'No referral partner account found for this user'
      }, { status: 404 })
    }

    // Fetch referrals made by this partner (location partners they referred)
    console.log('[Referral Portal] Looking for referrals with referred_by_partner_id:', partner.id)

    const { data: referrals, error: referralsError } = await supabase
      .from('location_partners')
      .select(`
        id,
        partner_id,
        company_legal_name,
        dba_name,
        contact_first_name,
        contact_last_name,
        contact_email,
        pipeline_stage,
        created_at,
        referred_by_partner_id
      `)
      .eq('referred_by_partner_id', partner.id)
      .order('created_at', { ascending: false })

    console.log('[Referral Portal] Referrals query result:', {
      partnerId: partner.id,
      partnerName: partner.company_name || partner.contact_name,
      referralsFound: referrals?.length || 0,
      referrals: referrals?.map(r => ({
        id: r.id,
        company: r.company_legal_name || r.dba_name,
        referred_by: r.referred_by_partner_id
      })),
      error: referralsError?.message
    })

    // Debug: Check if there are ANY location_partners with referred_by_partner_id set
    const { data: allReferredPartners } = await supabase
      .from('location_partners')
      .select('id, company_legal_name, referred_by_partner_id')
      .not('referred_by_partner_id', 'is', null)
      .limit(10)

    console.log('[Referral Portal] All location_partners with referred_by_partner_id:', {
      count: allReferredPartners?.length || 0,
      partners: allReferredPartners?.map(p => ({
        id: p.id,
        company: p.company_legal_name,
        referred_by: p.referred_by_partner_id
      }))
    })

    // Fetch venue counts for each referral
    const referralIds = referrals?.map(r => r.id) || []
    let venueCounts: Record<string, number> = {}
    let deviceCounts: Record<string, number> = {}

    if (referralIds.length > 0) {
      // Get venue counts per location partner
      const { data: venues } = await supabase
        .from('venues')
        .select('id, location_partner_id')
        .in('location_partner_id', referralIds)

      if (venues) {
        for (const venue of venues) {
          venueCounts[venue.location_partner_id] = (venueCounts[venue.location_partner_id] || 0) + 1
        }

        // Get device counts per venue
        const venueIds = venues.map(v => v.id)
        if (venueIds.length > 0) {
          const { data: devices } = await supabase
            .from('devices')
            .select('id, venue_id')
            .in('venue_id', venueIds)

          if (devices) {
            // Map device counts back to location partners
            const venueToPartner: Record<string, string> = {}
            for (const venue of venues) {
              venueToPartner[venue.id] = venue.location_partner_id
            }
            for (const device of devices) {
              const partnerId = venueToPartner[device.venue_id]
              if (partnerId) {
                deviceCounts[partnerId] = (deviceCounts[partnerId] || 0) + 1
              }
            }
          }
        }
      }
    }

    // Fetch commission history for this partner
    const { data: commissions } = await supabase
      .from('monthly_commissions')
      .select('*')
      .eq('referral_partner_id', partner.id)
      .order('commission_month', { ascending: false })
      .limit(12)

    // Calculate commission earned per referral (from this referral partner's perspective)
    // This is the commission the referral partner earned FROM each location partner they referred
    let commissionPerReferral: Record<string, number> = {}
    if (referralIds.length > 0) {
      const { data: referralCommissions } = await supabase
        .from('monthly_commissions')
        .select('location_partner_id, amount, status')
        .eq('referral_partner_id', partner.id)
        .in('location_partner_id', referralIds)

      if (referralCommissions) {
        for (const comm of referralCommissions) {
          if (comm.location_partner_id && comm.status === 'paid') {
            commissionPerReferral[comm.location_partner_id] =
              (commissionPerReferral[comm.location_partner_id] || 0) + Number(comm.amount || 0)
          }
        }
      }
    }

    // Fetch Trolley payment history from Supabase (synced by admin portal)
    let trolleyPayments: any[] = []
    if (partner.trolley_recipient_id) {
      console.log('[Referral Portal] Fetching Trolley payments for:', partner.trolley_recipient_id)

      const { data: payments, error: paymentsError } = await supabase
        .from('trolley_payments')
        .select('*')
        .eq('recipient_id', partner.trolley_recipient_id)
        .order('paid_at', { ascending: false })

      if (paymentsError) {
        console.error('[Referral Portal] Trolley payments query error:', paymentsError.message)
      }

      trolleyPayments = payments || []
      console.log('[Referral Portal] Trolley payments found:', trolleyPayments.length)
    }

    // Format referrals with expanded data
    const formattedReferrals = (referrals || []).map(ref => ({
      id: ref.id,
      partner_id: ref.partner_id,
      company_name: ref.dba_name || ref.company_legal_name,
      company_legal_name: ref.company_legal_name,
      contact_name: `${ref.contact_first_name || ''} ${ref.contact_last_name || ''}`.trim(),
      contact_email: ref.contact_email,
      venue_count: venueCounts[ref.id] || 0,
      device_count: deviceCounts[ref.id] || 0,
      status: ref.pipeline_stage,
      pipeline_stage: ref.pipeline_stage,
      created_at: ref.created_at,
      // Commission this referral partner earned from this specific referral
      commission_earned: commissionPerReferral[ref.id] || 0,
    }))

    return NextResponse.json({
      success: true,
      partner: {
        id: partner.id,
        partner_id: partner.partner_id,
        company_name: partner.company_name,
        contact_name: partner.contact_name,
        contact_first_name: partner.contact_first_name,
        contact_last_name: partner.contact_last_name,
        contact_email: partner.contact_email,
        contact_phone: partner.contact_phone,
        pipeline_stage: partner.pipeline_stage,
        referral_code: partner.referral_code,
        referral_tracking_url: partner.referral_tracking_url || `https://skyyield.io/partners/location?ref=${partner.partner_id}`,
        commission_type: partner.commission_type,
        commission_percentage: partner.commission_percentage,
        commission_flat_fee: partner.commission_flat_fee,
        commission_per_referral: partner.commission_per_referral,
        total_referrals: partner.total_referrals || formattedReferrals.length,
        active_referrals: partner.active_referrals || formattedReferrals.filter(r => r.status === 'active').length,
        total_earned: partner.total_earned || 0,
        trolley_recipient_id: partner.trolley_recipient_id,
        trolley_status: partner.trolley_status,
      },
      referrals: formattedReferrals,
      commissions: commissions || [],
      trolleyPayments: trolleyPayments || [],
      _debug: {
        isImpersonating,
        effectiveUserId,
        partnerIdUsed: partner.id,
        partnerName: partner.company_name || partner.contact_name,
        referralsQueryError: referralsError?.message || null,
        allReferredPartnersInDb: allReferredPartners?.map(p => ({
          id: p.id,
          company: p.company_legal_name,
          referred_by: p.referred_by_partner_id
        })) || [],
        recordCounts: {
          referrals: formattedReferrals.length,
          rawReferralsFromQuery: referrals?.length || 0,
          commissions: commissions?.length || 0,
          trolleyPayments: trolleyPayments?.length || 0,
        }
      }
    })

  } catch (error) {
    console.error('Referral partner portal error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 })
  }
}
