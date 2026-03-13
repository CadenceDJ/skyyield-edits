// app/api/portal/investor/route.ts
// Investor Portal API - Provides investor dashboard data
// Supports admin impersonation via cookies
import { NextRequest, NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    // Check for preview mode with partnerId parameter
    const { searchParams } = new URL(request.url)
    const previewPartnerId = searchParams.get('partnerId')

    // PREVIEW MODE: Admin requesting specific investor's data
    if (previewPartnerId) {
      const { userId: currentClerkId } = await auth()

      if (!currentClerkId) {
        console.log('[investor API] Preview mode attempted without auth')
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      }

      const { data: requester } = await supabase
        .from('users')
        .select('is_admin, email')
        .eq('clerk_id', currentClerkId)
        .single()

      if (!requester?.is_admin) {
        console.log('[investor API] Non-admin attempted preview access:', requester?.email)
        return NextResponse.json({ error: 'Unauthorized - Admin only' }, { status: 403 })
      }

      console.log('[investor API] Admin preview mode for investor:', previewPartnerId, 'by:', requester.email)

      const { data: investor, error: investorError } = await supabase
        .from('investors')
        .select('*')
        .eq('id', previewPartnerId)
        .single()

      if (investorError || !investor) {
        console.log('[investor API] Investor not found:', previewPartnerId, investorError?.message)
        return NextResponse.json({ error: 'Investor not found' }, { status: 404 })
      }

      // Fetch investments for this investor
      const { data: investments } = await supabase
        .from('investments')
        .select(`
          *,
          venues (id, venue_name, city, state, status),
          location_partners (id, company_legal_name, dba_name),
          devices (id, device_name, device_type, status)
        `)
        .eq('investor_id', investor.id)
        .order('created_at', { ascending: false })

      // Fetch earnings history
      const { data: earnings } = await supabase
        .from('investor_earnings')
        .select('*')
        .eq('investor_id', investor.id)
        .order('period_end', { ascending: false })
        .limit(12)

      // Fetch Trolley payments
      let payments: any[] = []
      if (investor.trolley_recipient_id) {
        const { data: trolleyPayments } = await supabase
          .from('trolley_payments')
          .select('*')
          .eq('recipient_id', investor.trolley_recipient_id)
          .order('paid_at', { ascending: false })
        payments = trolleyPayments || []
      }

      // Calculate stats
      const activeInvestments = investments?.filter(i => i.status === 'active') || []
      const totalInvested = investments?.reduce((sum, i) => sum + Number(i.purchase_amount || 0), 0) || 0
      const totalEarned = earnings?.reduce((sum, e) => sum + Number(e.net_payout || 0), 0) || investor.total_earned || 0
      const pendingEarnings = earnings?.filter(e => e.status === 'pending').reduce((sum, e) => sum + Number(e.net_payout || 0), 0) || 0

      console.log('[investor API] Preview mode returning data:', {
        investorId: investor.id,
        investorName: investor.company_name || `${investor.contact_first_name} ${investor.contact_last_name}`,
        investments: investments?.length || 0,
      })

      return NextResponse.json({
        success: true,
        isPreviewMode: true,
        investor: formatInvestorResponse(investor, activeInvestments.length, totalInvested, totalEarned),
        investments: formatInvestments(investments || []),
        earnings: earnings || [],
        payments: payments || [],
        stats: {
          totalInvestments: investments?.length || 0,
          activeInvestments: activeInvestments.length,
          totalInvested,
          totalEarned,
          pendingEarnings,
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
    const impersonatePartnerId = cookieStore.get('impersonate_partner_id')?.value
    const originalAdminClerkId = cookieStore.get('original_admin_clerk_id')?.value

    let investor = null
    let userEmail: string | undefined
    let isImpersonating = false
    let effectiveUserId: string | null = null

    // If impersonating, verify admin and use impersonated investor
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

      // If we have a partner ID cookie, fetch that investor directly
      if (impersonatePartnerId) {
        const { data } = await supabase
          .from('investors')
          .select('*')
          .eq('id', impersonatePartnerId)
          .single()
        investor = data
      }

      // If no investor found via ID, try to find via impersonated user
      if (!investor && impersonateUserId) {
        const { data: impersonatedUser } = await supabase
          .from('users')
          .select('id, email, investor_id')
          .eq('id', impersonateUserId)
          .single()

        if (impersonatedUser) {
          userEmail = impersonatedUser.email

          if (impersonatedUser.investor_id) {
            const { data } = await supabase
              .from('investors')
              .select('*')
              .eq('id', impersonatedUser.investor_id)
              .single()
            investor = data
          }

          // Fallback: try by email
          if (!investor && userEmail) {
            const { data: emailMatch } = await supabase
              .from('investors')
              .select('*')
              .eq('contact_email', userEmail)
              .single()
            investor = emailMatch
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

      // Find user in users table
      const { data: userData } = await supabase
        .from('users')
        .select('id, investor_id')
        .eq('clerk_id', userId)
        .single()

      if (userData?.investor_id) {
        const { data } = await supabase
          .from('investors')
          .select('*')
          .eq('id', userData.investor_id)
          .single()
        investor = data
      }

      if (!investor && userEmail) {
        const { data } = await supabase
          .from('investors')
          .select('*')
          .eq('contact_email', userEmail)
          .single()
        investor = data

        // Auto-link if found by email
        if (investor && userData?.id && !investor.user_id) {
          await supabase
            .from('investors')
            .update({ user_id: userData.id })
            .eq('id', investor.id)

          await supabase
            .from('users')
            .update({ investor_id: investor.id })
            .eq('id', userData.id)
        }
      }
    }

    if (!investor) {
      return NextResponse.json({
        success: false,
        error: 'No investor account found for this user'
      }, { status: 404 })
    }

    // Fetch investments for this investor
    const { data: investments } = await supabase
      .from('investments')
      .select(`
        *,
        venues (id, venue_name, city, state, status),
        location_partners (id, company_legal_name, dba_name),
        devices (id, device_name, device_type, status)
      `)
      .eq('investor_id', investor.id)
      .order('created_at', { ascending: false })

    // Fetch earnings history
    const { data: earnings } = await supabase
      .from('investor_earnings')
      .select('*')
      .eq('investor_id', investor.id)
      .order('period_end', { ascending: false })
      .limit(12)

    // Fetch Trolley payments
    let payments: any[] = []
    if (investor.trolley_recipient_id) {
      console.log('[Investor Portal] Fetching Trolley payments for:', investor.trolley_recipient_id)

      const { data: trolleyPayments, error: paymentsError } = await supabase
        .from('trolley_payments')
        .select('*')
        .eq('recipient_id', investor.trolley_recipient_id)
        .order('paid_at', { ascending: false })

      if (paymentsError) {
        console.error('[Investor Portal] Trolley payments query error:', paymentsError.message)
      }

      payments = trolleyPayments || []
      console.log('[Investor Portal] Trolley payments found:', payments.length)
    }

    // Calculate stats
    const activeInvestments = investments?.filter(i => i.status === 'active') || []
    const totalInvested = investments?.reduce((sum, i) => sum + Number(i.purchase_amount || 0), 0) || 0
    const totalEarned = earnings?.reduce((sum, e) => sum + Number(e.net_payout || 0), 0) || investor.total_earned || 0
    const pendingEarnings = earnings?.filter(e => e.status === 'pending').reduce((sum, e) => sum + Number(e.net_payout || 0), 0) || 0

    return NextResponse.json({
      success: true,
      investor: formatInvestorResponse(investor, activeInvestments.length, totalInvested, totalEarned),
      investments: formatInvestments(investments || []),
      earnings: earnings || [],
      payments: payments || [],
      stats: {
        totalInvestments: investments?.length || 0,
        activeInvestments: activeInvestments.length,
        totalInvested,
        totalEarned,
        pendingEarnings,
      },
      _debug: {
        isImpersonating,
        effectiveUserId,
        partnerIdUsed: investor.id,
        recordCounts: {
          investments: investments?.length || 0,
          earnings: earnings?.length || 0,
          payments: payments?.length || 0,
        }
      }
    })

  } catch (error) {
    console.error('Investor portal error:', error)
    return NextResponse.json({
      success: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
}

// Helper function to format investor response
function formatInvestorResponse(investor: any, activeCount: number, totalInvested: number, totalEarned: number) {
  return {
    id: investor.id,
    investor_id: investor.investor_id,
    contact_first_name: investor.contact_first_name,
    contact_last_name: investor.contact_last_name,
    contact_email: investor.contact_email,
    contact_phone: investor.contact_phone,
    company_name: investor.company_name,
    entity_type: investor.entity_type,
    pipeline_stage: investor.pipeline_stage,
    status: investor.status,
    accredited_investor: investor.accredited_investor,
    total_invested: totalInvested || investor.total_invested || 0,
    total_earned: totalEarned || investor.total_earned || 0,
    commission_percentage: investor.commission_percentage,
    trolley_recipient_id: investor.trolley_recipient_id,
    trolley_status: investor.trolley_status,
    agreement_status: investor.agreement_status,
    active_investments: activeCount,
    // Address
    address_line_1: investor.address_line_1,
    address_line_2: investor.address_line_2,
    city: investor.city,
    state: investor.state,
    zip: investor.zip,
    country: investor.country,
  }
}

// Helper function to format investments
function formatInvestments(investments: any[]) {
  return investments.map(inv => ({
    id: inv.id,
    investment_id: inv.investment_id,
    investment_type: inv.investment_type,
    investment_name: inv.investment_name || inv.venues?.venue_name || inv.devices?.device_name || 'Investment',
    purchase_amount: inv.purchase_amount,
    ownership_percentage: inv.ownership_percentage,
    payment_status: inv.payment_status,
    status: inv.status,
    total_earned: inv.total_earned || 0,
    purchased_at: inv.purchased_at,
    created_at: inv.created_at,
    // Related entities
    venue: inv.venues ? {
      id: inv.venues.id,
      name: inv.venues.venue_name,
      city: inv.venues.city,
      state: inv.venues.state,
      status: inv.venues.status,
    } : null,
    location_partner: inv.location_partners ? {
      id: inv.location_partners.id,
      name: inv.location_partners.dba_name || inv.location_partners.company_legal_name,
    } : null,
    device: inv.devices ? {
      id: inv.devices.id,
      name: inv.devices.device_name,
      type: inv.devices.device_type,
      status: inv.devices.status,
    } : null,
    // Terms
    term_months: inv.term_months,
    start_date: inv.start_date,
    end_date: inv.end_date,
    expected_roi_percentage: inv.expected_roi_percentage,
  }))
}
