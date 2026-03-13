import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { auth } from '@clerk/nextjs/server'

// Debug endpoint to verify impersonation cookies
export async function GET() {
  const cookieStore = await cookies()
  const { userId } = await auth()

  const impersonateUserId = cookieStore.get('impersonate_user_id')?.value
  const impersonateUserType = cookieStore.get('impersonate_user_type')?.value
  const impersonatePartnerId = cookieStore.get('impersonate_partner_id')?.value
  const originalAdminClerkId = cookieStore.get('original_admin_clerk_id')?.value

  // List all cookies (names only, for security)
  const allCookies = cookieStore.getAll().map(c => ({
    name: c.name,
    hasValue: !!c.value,
    valueLength: c.value?.length || 0
  }))

  return NextResponse.json({
    auth: {
      clerkUserId: userId,
      isAuthenticated: !!userId
    },
    impersonation: {
      impersonate_user_id: impersonateUserId || null,
      impersonate_user_type: impersonateUserType || null,
      impersonate_partner_id: impersonatePartnerId || null,
      original_admin_clerk_id: originalAdminClerkId ? '(set)' : null,
      isImpersonating: !!(impersonateUserId && originalAdminClerkId)
    },
    allCookies
  })
}
