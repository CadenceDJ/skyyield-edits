// app/api/portal/contractor/route.ts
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

    // PREVIEW MODE: Admin requesting specific contractor's data
    if (previewPartnerId) {
      const { userId: currentClerkId } = await auth()

      if (!currentClerkId) {
        console.log('[contractor API] Preview mode attempted without auth')
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      }

      const { data: requester } = await supabase
        .from('users')
        .select('is_admin, email')
        .eq('clerk_id', currentClerkId)
        .single()

      if (!requester?.is_admin) {
        console.log('[contractor API] Non-admin attempted preview access:', requester?.email)
        return NextResponse.json({ error: 'Unauthorized - Admin only' }, { status: 403 })
      }

      console.log('[contractor API] Admin preview mode for contractor:', previewPartnerId, 'by:', requester.email)

      const { data: contractor, error: contractorError } = await supabase
        .from('contractors')
        .select('*')
        .eq('id', previewPartnerId)
        .single()

      if (contractorError || !contractor) {
        console.log('[contractor API] Contractor not found:', previewPartnerId, contractorError?.message)
        return NextResponse.json({ error: 'Contractor not found' }, { status: 404 })
      }

      // Fetch jobs assigned to this contractor
      const { data: jobs } = await supabase
        .from('jobs')
        .select(`
          *,
          venues (venue_name, address_line_1, city, state),
          location_partners (company_legal_name, contact_phone)
        `)
        .eq('contractor_id', contractor.id)
        .order('scheduled_date', { ascending: true })

      // Fetch Trolley payments
      let payments: any[] = []
      if (contractor.trolley_recipient_id) {
        const { data: trolleyPayments } = await supabase
          .from('trolley_payments')
          .select('*')
          .eq('recipient_id', contractor.trolley_recipient_id)
          .order('paid_at', { ascending: false })
        payments = trolleyPayments || []
      }

      // Calculate stats
      const scheduledJobs = jobs?.filter(j => j.status === 'pending' || j.status === 'scheduled') || []
      const completedJobs = jobs?.filter(j => j.status === 'completed') || []
      const pendingPayment = payments?.filter(p => p.status === 'pending').reduce((sum, p) => sum + Number(p.amount), 0) || 0
      const totalEarned = payments?.filter(p => p.status === 'paid').reduce((sum, p) => sum + Number(p.amount), 0) || contractor.total_earnings || 0

      console.log('[contractor API] Preview mode returning data:', {
        contractorId: contractor.id,
        contractorName: contractor.dba_name || contractor.legal_name,
        jobs: jobs?.length || 0,
      })

      return NextResponse.json({
        success: true,
        isPreviewMode: true,
        contractor: {
          id: contractor.id,
          contractor_id: contractor.contractor_id,
          legal_name: contractor.legal_name,
          dba_name: contractor.dba_name,
          contact_email: contractor.contact_email,
          contact_phone: contractor.contact_phone,
          pipeline_stage: contractor.pipeline_stage,
          skills: contractor.skills,
          service_area: contractor.service_area,
          hourly_rate: contractor.hourly_rate,
          day_rate: contractor.day_rate,
          per_install_rate: contractor.per_install_rate,
          total_jobs_completed: contractor.total_jobs_completed || completedJobs.length,
          average_rating: contractor.average_rating,
          agreement_status: contractor.agreement_status,
          trolley_status: contractor.trolley_status,
          w9_status: contractor.w9_status,
          insurance_status: contractor.insurance_status,
          background_check_status: contractor.background_check_status,
        },
        stats: {
          scheduledJobs: scheduledJobs.length,
          completedJobs: completedJobs.length,
          pendingPayment,
          totalEarned,
        },
        jobs: jobs || [],
        payments: payments || [],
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

    let contractor = null
    let userEmail: string | undefined
    let isImpersonating = false
    let effectiveUserId: string | null = null

    // If impersonating, verify admin and use impersonated contractor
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

      // If we have a partner ID cookie, fetch that contractor directly
      if (impersonatePartnerId) {
        const { data } = await supabase
          .from('contractors')
          .select('*')
          .eq('id', impersonatePartnerId)
          .single()
        contractor = data
      }

      // If no contractor found via ID, try to find via impersonated user
      if (!contractor && impersonateUserId) {
        const { data: impersonatedUser } = await supabase
          .from('users')
          .select('id, email, contractor_id')
          .eq('id', impersonateUserId)
          .single()

        if (impersonatedUser) {
          userEmail = impersonatedUser.email

          if (impersonatedUser.contractor_id) {
            const { data } = await supabase
              .from('contractors')
              .select('*')
              .eq('id', impersonatedUser.contractor_id)
              .single()
            contractor = data
          }

          // Fallback: try by email
          if (!contractor && userEmail) {
            const { data: emailMatch } = await supabase
              .from('contractors')
              .select('*')
              .eq('contact_email', userEmail)
              .single()
            contractor = emailMatch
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
        .select('id, contractor_id')
        .eq('clerk_id', userId)
        .single()

      if (userData?.contractor_id) {
        const { data } = await supabase
          .from('contractors')
          .select('*')
          .eq('id', userData.contractor_id)
          .single()
        contractor = data
      }

      if (!contractor && userEmail) {
        const { data } = await supabase
          .from('contractors')
          .select('*')
          .eq('contact_email', userEmail)
          .single()
        contractor = data

        // Auto-link if found by email
        if (contractor && userData?.id && !contractor.user_id) {
          await supabase
            .from('contractors')
            .update({ user_id: userData.id })
            .eq('id', contractor.id)

          await supabase
            .from('users')
            .update({ contractor_id: contractor.id })
            .eq('id', userData.id)
        }
      }
    }

    if (!contractor) {
      return NextResponse.json({
        success: false,
        error: 'No contractor account found for this user'
      }, { status: 404 })
    }

    // Fetch jobs assigned to this contractor
    const { data: jobs } = await supabase
      .from('jobs')
      .select(`
        *,
        venues (venue_name, address_line_1, city, state),
        location_partners (company_legal_name, contact_phone)
      `)
      .eq('contractor_id', contractor.id)
      .order('scheduled_date', { ascending: true })

    // Fetch Trolley payments from Supabase (synced by admin portal)
    let payments: any[] = []
    if (contractor.trolley_recipient_id) {
      console.log('[Contractor Portal] Fetching Trolley payments for:', contractor.trolley_recipient_id)

      const { data: trolleyPayments, error: paymentsError } = await supabase
        .from('trolley_payments')
        .select('*')
        .eq('recipient_id', contractor.trolley_recipient_id)
        .order('paid_at', { ascending: false })

      if (paymentsError) {
        console.error('[Contractor Portal] Trolley payments query error:', paymentsError.message)
      }

      payments = trolleyPayments || []
      console.log('[Contractor Portal] Trolley payments found:', payments.length)
    }

    // Calculate stats
    const scheduledJobs = jobs?.filter(j => j.status === 'pending' || j.status === 'scheduled') || []
    const completedJobs = jobs?.filter(j => j.status === 'completed') || []
    const pendingPayment = payments?.filter(p => p.status === 'pending').reduce((sum, p) => sum + Number(p.amount), 0) || 0
    const totalEarned = payments?.filter(p => p.status === 'paid').reduce((sum, p) => sum + Number(p.amount), 0) || contractor.total_earnings || 0

    return NextResponse.json({
      success: true,
      contractor: {
        id: contractor.id,
        contractor_id: contractor.contractor_id,
        legal_name: contractor.legal_name,
        dba_name: contractor.dba_name,
        contact_email: contractor.contact_email,
        contact_phone: contractor.contact_phone,
        pipeline_stage: contractor.pipeline_stage,
        skills: contractor.skills,
        service_area: contractor.service_area,
        hourly_rate: contractor.hourly_rate,
        day_rate: contractor.day_rate,
        per_install_rate: contractor.per_install_rate,
        total_jobs_completed: contractor.total_jobs_completed || completedJobs.length,
        average_rating: contractor.average_rating,
        agreement_status: contractor.agreement_status,
        trolley_status: contractor.trolley_status,
        w9_status: contractor.w9_status,
        insurance_status: contractor.insurance_status,
        background_check_status: contractor.background_check_status,
      },
      stats: {
        scheduledJobs: scheduledJobs.length,
        completedJobs: completedJobs.length,
        pendingPayment,
        totalEarned,
      },
      jobs: jobs || [],
      payments: payments || [],
      _debug: {
        isImpersonating,
        effectiveUserId,
        partnerIdUsed: contractor.id,
        recordCounts: {
          jobs: jobs?.length || 0,
          payments: payments?.length || 0,
          scheduledJobs: scheduledJobs.length,
          completedJobs: completedJobs.length,
        }
      }
    })

  } catch (error) {
    console.error('Contractor portal error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 })
  }
}
