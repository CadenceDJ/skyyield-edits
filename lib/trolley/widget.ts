// lib/trolley/widget.ts
// Trolley widget URL utilities for partner payment setup

/**
 * Generate URL to the portal payment settings page where Trolley widget is embedded
 * This is the user-friendly URL sent in emails/notifications
 */
export function generateTrolleyWidgetUrl(entityType: string, entityId: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
  // Widget is embedded in portal, so link to settings page
  return `${baseUrl}/portals/${entityType.replace('_partner', '')}/settings?tab=payment`
}

/**
 * Generate URL for token-based payment setup (for users without portal account yet)
 * Uses the trolley_setup_requests table to validate token
 */
export function generateTokenBasedTrolleyUrl(token: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
  return `${baseUrl}/payment-setup?token=${token}`
}

/**
 * Get the appropriate Trolley URL based on partner state
 * - If partner has portal account, link to settings page
 * - If not, generate/use token-based URL
 */
export async function getTrolleyUrlForPartner(
  entityType: string,
  entityId: string,
  hasPortalAccount: boolean,
  token?: string
): Promise<string> {
  if (hasPortalAccount) {
    return generateTrolleyWidgetUrl(entityType, entityId)
  }

  if (token) {
    return generateTokenBasedTrolleyUrl(token)
  }

  // Fallback to generic payment setup with partner params
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
  return `${baseUrl}/payment-setup?partner=${entityId}&type=${entityType}`
}
