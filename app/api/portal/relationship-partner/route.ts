// app/api/portal/relationship-partner/route.ts
// Updated to support admin impersonation via cookies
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

    // PREVIEW MODE: Admin requesting specific partner's data
    if (previewPartnerId) {
      const { userId: currentClerkId } = await auth()

      if (!currentClerkId) {
        console.log('[relationship-partner API] Preview mode attempted without auth')
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      }

      const { data: requester } = await supabase
        .from('users')
        .select('is_admin, email')
        .eq('clerk_id', currentClerkId)
        .single()

      if (!requester?.is_admin) {
        console.log('[relationship-partner API] Non-admin attempted preview access:', requester?.email)
        return NextResponse.json({ error: 'Unauthorized - Admin only' }, { status: 403 })
      }

      console.log('[relationship-partner API] Admin preview mode for partner:', previewPartnerId, 'by:', requester.email)

      const { data: partner, error: partnerError } = await supabase
        .from('relationship_partners')
        .select('*')
        .eq('id', previewPartnerId)
        .single()

      if (partnerError || !partner) {
        console.log('[relationship-partner API] Partner not found:', previewPartnerId, partnerError?.message)
        return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
      }

      // Fetch referrals
      const { data: referrals } = await supabase
        .from('location_partners')
        .select('id, partner_id, company_legal_name, dba_name, contact_first_name, contact_last_name, pipeline_stage, created_at')
        .eq('referred_by_partner_id', previewPartnerId)
        .order('created_at', { ascending: false })

      // Fetch commissions
      const { data: commissions } = await supabase
        .from('monthly_commissions')
        .select('*')
        .eq('relationship_partner_id', previewPartnerId)
        .order('commission_month', { ascending: false })
        .limit(12)

      // Fetch Trolley payments
      let trolleyPayments: any[] = []
      if (partner.trolley_recipient_id) {
        const { data: payments } = await supabase
          .from('trolley_payments')
          .select('*')
          .eq('recipient_id', partner.trolley_recipient_id)
          .order('paid_at', { ascending: false })
        trolleyPayments = payments || []
      }

      const activeReferrals = referrals?.filter(r => r.pipeline_stage === 'active').length || 0
      const totalEarned = commissions?.filter(c => c.status === 'paid').reduce((sum, c) => sum + Number(c.amount), 0) || 0

      console.log('[relationship-partner API] Preview mode returning data:', {
        partnerId: partner.id,
        partnerName: partner.company_name || partner.contact_name,
        referrals: referrals?.length || 0,
      })

      return NextResponse.json({
        success: true,
        isPreviewMode: true,
        partner: {
          id: partner.id,
          partner_id: partner.partner_id,
          company_name: partner.company_name,
          contact_name: partner.contact_name,
          contact_email: partner.contact_email,
          contact_phone: partner.contact_phone,
          pipeline_stage: partner.pipeline_stage,
          commission_type: partner.commission_type,
          commission_percentage: partner.commission_percentage,
          revenue_share_percentage: partner.revenue_share_percentage,
          agreement_status: partner.agreement_status,
          nda_status: partner.nda_status,
          trolley_recipient_id: partner.trolley_recipient_id,
          trolley_status: partner.trolley_status,
        },
        stats: {
          totalReferrals: referrals?.length || 0,
          activeReferrals,
          totalEarned,
        },
        referrals: (referrals || []).map(ref => ({
          id: ref.id,
          partner_id: ref.partner_id,
          company_name: ref.dba_name || ref.company_legal_name,
          contact_name: `${ref.contact_first_name || ''} ${ref.contact_last_name || ''}`.trim(),
          status: ref.pipeline_stage,
          created_at: ref.created_at,
        })),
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
    let effectiveUserId: string | undefined
    let isImpersonating = false

    // If impersonating, verify admin and use impersonated partner
    if (impersonateUserId && originalAdminClerkId) {
      isImpersonating = true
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
          .from('relationship_partners')
          .select('*')
          .eq('id', impersonatePartnerId)
          .single()
        partner = data
      }

      // If no partner found via ID, try to find via impersonated user
      if (!partner && impersonateUserId) {
        const { data: impersonatedUser } = await supabase
          .from('users')
          .select('id, email, relationship_partner_id')
          .eq('id', impersonateUserId)
          .single()

        if (impersonatedUser) {
          userEmail = impersonatedUser.email
          effectiveUserId = impersonatedUser.id

          if (impersonatedUser.relationship_partner_id) {
            const { data } = await supabase
              .from('relationship_partners')
              .select('*')
              .eq('id', impersonatedUser.relationship_partner_id)
              .single()
            partner = data
          }

          // Fallback: try by email
          if (!partner && userEmail) {
            const { data: emailMatch } = await supabase
              .from('relationship_partners')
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

      // Find user in users table
      const { data: userData } = await supabase
        .from('users')
        .select('id, relationship_partner_id')
        .eq('clerk_id', userId)
        .single()

      effectiveUserId = userData?.id

      if (userData?.relationship_partner_id) {
        const { data } = await supabase
          .from('relationship_partners')
          .select('*')
          .eq('id', userData.relationship_partner_id)
          .single()
        partner = data
      }

      if (!partner && userEmail) {
        const { data } = await supabase
          .from('relationship_partners')
          .select('*')
          .eq('contact_email', userEmail)
          .single()
        partner = data

        // Auto-link if found by email
        if (partner && userData?.id && !partner.user_id) {
          await supabase
            .from('relationship_partners')
            .update({ user_id: userData.id })
            .eq('id', partner.id)

          await supabase
            .from('users')
            .update({ relationship_partner_id: partner.id })
            .eq('id', userData.id)
        }
      }
    }

    if (!partner) {
      return NextResponse.json({
        success: false,
        error: 'No relationship partner account found for this user'
      }, { status: 404 })
    }

    // Fetch referrals (location partners referred by this relationship partner)
    const { data: referrals } = await supabase
      .from('location_partners')
      .select('id, partner_id, company_legal_name, dba_name, contact_first_name, contact_last_name, pipeline_stage, created_at')
      .eq('referred_by_partner_id', partner.id)
      .order('created_at', { ascending: false })

    // Fetch commission history
    const { data: commissions } = await supabase
      .from('monthly_commissions')
      .select('*')
      .eq('relationship_partner_id', partner.id)
      .order('commission_month', { ascending: false })
      .limit(12)

    // Fetch CRM prospects assigned to this partner
    const { data: prospects } = await supabase
      .from('prospects')
      .select('*')
      .eq('assigned_to', effectiveUserId)
      .order('created_at', { ascending: false })
      .limit(50)

    // Fetch Trolley payment history from Supabase (synced by admin portal)
    let trolleyPayments: any[] = []
    if (partner.trolley_recipient_id) {
      console.log('[Relationship Portal] Fetching Trolley payments for:', partner.trolley_recipient_id)

      const { data: payments, error: paymentsError } = await supabase
        .from('trolley_payments')
        .select('*')
        .eq('recipient_id', partner.trolley_recipient_id)
        .order('paid_at', { ascending: false })

      if (paymentsError) {
        console.error('[Relationship Portal] Trolley payments query error:', paymentsError.message)
      }

      trolleyPayments = payments || []
      console.log('[Relationship Portal] Trolley payments found:', trolleyPayments.length)
    }

    // Calculate stats
    const activeReferrals = referrals?.filter(r => r.pipeline_stage === 'active').length || 0
    const totalEarned = commissions?.filter(c => c.status === 'paid').reduce((sum, c) => sum + Number(c.amount), 0) || 0
    const pendingEarnings = commissions?.filter(c => c.status === 'pending').reduce((sum, c) => sum + Number(c.amount), 0) || 0

    return NextResponse.json({
      success: true,
      partner: {
        id: partner.id,
        partner_id: partner.partner_id,
        company_name: partner.company_name,
        contact_name: partner.contact_name,
        contact_email: partner.contact_email,
        contact_phone: partner.contact_phone,
        pipeline_stage: partner.pipeline_stage,
        commission_type: partner.commission_type,
        commission_percentage: partner.commission_percentage,
        agreement_status: partner.agreement_status,
        nda_status: partner.nda_status,
        trolley_status: partner.trolley_status,
        last_payment_date: partner.last_payment_date,
        last_payment_amount: partner.last_payment_amount,
      },
      stats: {
        totalReferrals: referrals?.length || 0,
        activeReferrals,
        totalEarned,
        pendingEarnings,
        totalProspects: prospects?.length || 0,
      },
      referrals: (referrals || []).map(ref => ({
        id: ref.id,
        partner_id: ref.partner_id,
        company_name: ref.dba_name || ref.company_legal_name,
        contact_name: `${ref.contact_first_name || ''} ${ref.contact_last_name || ''}`.trim(),
        status: ref.pipeline_stage,
        created_at: ref.created_at,
      })),
      commissions: commissions || [],
      prospects: prospects || [],
      trolleyPayments,
      _debug: {
        isImpersonating,
        effectiveUserId: effectiveUserId || null,
        partnerIdUsed: partner.id,
        recordCounts: {
          referrals: referrals?.length || 0,
          commissions: commissions?.length || 0,
          prospects: prospects?.length || 0,
          trolleyPayments: trolleyPayments.length,
        }
      }
    })

  } catch (error) {
    console.error('Relationship partner portal error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 })
  }
}
