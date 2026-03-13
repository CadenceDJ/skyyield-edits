// app/api/admin/users/check/route.ts
// Check if a user exists by email (for Add User modal)

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin access
    const { data: adminUser } = await supabase
      .from('users')
      .select('is_admin')
      .eq('clerk_id', userId)
      .single()

    if (!adminUser?.is_admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const email = searchParams.get('email')

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    // Check if user exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id, email, first_name, last_name, user_type, user_roles, is_admin, is_approved, portal_status, phone')
      .eq('email', email.toLowerCase())
      .single()

    if (!existingUser) {
      return NextResponse.json({
        exists: false,
        email: email.toLowerCase(),
      })
    }

    // Format existing roles for display
    const formatRole = (role: string) => {
      return role
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (l) => l.toUpperCase())
    }

    const existingRoles = existingUser.user_roles || []
    const existingRolesFormatted = existingRoles.map(formatRole)

    // Check which portals the user has access to
    const portals: string[] = []
    if (existingUser.is_admin) portals.push('Admin Portal')
    if (existingRoles.includes('employee')) portals.push('Employee Portal')
    if (existingRoles.includes('location_partner')) portals.push('Location Partner Portal')
    if (existingRoles.includes('referral_partner')) portals.push('Referral Partner Portal')
    if (existingRoles.includes('channel_partner')) portals.push('Channel Partner Portal')
    if (existingRoles.includes('relationship_partner')) portals.push('Relationship Partner Portal')
    if (existingRoles.includes('contractor')) portals.push('Contractor Portal')
    if (existingRoles.includes('investor')) portals.push('Investor Portal')
    if (existingRoles.includes('customer')) portals.push('Customer Portal')

    return NextResponse.json({
      exists: true,
      user: {
        id: existingUser.id,
        email: existingUser.email,
        firstName: existingUser.first_name,
        lastName: existingUser.last_name,
        phone: existingUser.phone,
        userType: existingUser.user_type,
        userRoles: existingUser.user_roles || [],
        userRolesFormatted: existingRolesFormatted,
        isAdmin: existingUser.is_admin,
        isApproved: existingUser.is_approved,
        portalStatus: existingUser.portal_status,
        portals,
      },
    })

  } catch (error: any) {
    console.error('[Check User] Error:', error)
    return NextResponse.json({
      error: error.message || 'Failed to check user'
    }, { status: 500 })
  }
}
