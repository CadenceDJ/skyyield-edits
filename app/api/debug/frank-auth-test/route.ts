// app/api/debug/frank-auth-test/route.ts
// Debug endpoint to test what happens during Frank's normal auth flow
// Access: GET /api/debug/frank-auth-test (must be logged in as Frank)

import { NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET() {
  try {
    // Step 1: Get Clerk auth info (same as location-partner API)
    const { userId } = await auth()
    const user = await currentUser()

    if (!userId || !user) {
      return NextResponse.json({
        success: false,
        step: 'clerk_auth',
        error: 'Not authenticated',
        userId,
        hasUser: !!user
      })
    }

    const userEmail = user.emailAddresses[0]?.emailAddress

    // Step 2: Find user in users table by clerk_id (exactly like location-partner API)
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id, user_type, location_partner_ids, email, clerk_id')
      .eq('clerk_id', userId)
      .single()

    if (userError) {
      return NextResponse.json({
        success: false,
        step: 'user_lookup',
        error: userError.message,
        clerkUserId: userId,
        clerkEmail: userEmail,
        query: `SELECT * FROM users WHERE clerk_id = '${userId}'`
      })
    }

    if (!userData) {
      return NextResponse.json({
        success: false,
        step: 'user_not_found',
        clerkUserId: userId,
        clerkEmail: userEmail
      })
    }

    // Step 3: Check if location_partner_ids exists and is valid
    const lpIds = userData.location_partner_ids
    const isArray = Array.isArray(lpIds)
    const hasItems = isArray && lpIds.length > 0

    let partners: any[] = []
    let partnerLookupError = null

    // Step 4: If array has items, fetch the partners (exactly like location-partner API)
    if (hasItems) {
      const { data: foundPartners, error: partnerError } = await supabase
        .from('location_partners')
        .select('id, partner_id, company_legal_name, contact_email, pipeline_stage')
        .in('id', lpIds)

      if (partnerError) {
        partnerLookupError = partnerError.message
      } else {
        partners = foundPartners || []
      }
    }

    // Step 5: If no partners found via array, try user_id fallback
    let userIdFallbackPartners: any[] = []
    if (partners.length === 0 && userData.id) {
      const { data: fallbackPartners } = await supabase
        .from('location_partners')
        .select('id, partner_id, company_legal_name, contact_email, user_id')
        .eq('user_id', userData.id)

      userIdFallbackPartners = fallbackPartners || []
    }

    // Step 6: If still no partners, try email fallback
    let emailFallbackPartners: any[] = []
    if (partners.length === 0 && userIdFallbackPartners.length === 0 && userEmail) {
      const { data: emailPartners } = await supabase
        .from('location_partners')
        .select('id, partner_id, company_legal_name, contact_email')
        .eq('contact_email', userEmail)

      emailFallbackPartners = emailPartners || []
    }

    // Return comprehensive debug info
    return NextResponse.json({
      success: true,
      clerk: {
        userId: userId,
        email: userEmail,
        fullName: `${user.firstName} ${user.lastName}`
      },
      userRecord: {
        id: userData.id,
        email: userData.email,
        clerk_id: userData.clerk_id,
        user_type: userData.user_type,
        location_partner_ids: {
          raw: lpIds,
          isArray: isArray,
          hasItems: hasItems,
          count: isArray ? lpIds.length : 0
        }
      },
      partnerLookup: {
        method: hasItems ? 'location_partner_ids_array' :
                userIdFallbackPartners.length > 0 ? 'user_id_fallback' :
                emailFallbackPartners.length > 0 ? 'email_fallback' : 'none_found',
        error: partnerLookupError,
        partnersFound: partners.length > 0 ? partners :
                       userIdFallbackPartners.length > 0 ? userIdFallbackPartners :
                       emailFallbackPartners,
        primaryPartner: partners[0] || userIdFallbackPartners[0] || emailFallbackPartners[0] || null
      },
      expectedBehavior: {
        shouldShowPartner: partners[0]?.company_legal_name ||
                          userIdFallbackPartners[0]?.company_legal_name ||
                          emailFallbackPartners[0]?.company_legal_name || 'NONE',
        totalPartnerCount: partners.length || userIdFallbackPartners.length || emailFallbackPartners.length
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
