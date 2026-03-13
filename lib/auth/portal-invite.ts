// lib/auth/portal-invite.ts
// SkyYield-branded portal signup URL generator
// Creates invite tokens for partners to complete signup (NOT Clerk-branded invites)

import { createClient } from '@supabase/supabase-js'
import { clerkClient } from '@clerk/nextjs/server'
import { randomBytes } from 'crypto'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

interface PortalInviteOptions {
  partnerType: string
  partnerId: string
  email: string
  name: string
  expiresInDays?: number
}

/**
 * Generate a SkyYield-branded portal signup URL
 * Creates an invite token stored in DB, user clicks link to complete signup
 */
export async function generatePortalSignupUrl(options: PortalInviteOptions): Promise<string> {
  const { partnerType, partnerId, email, name, expiresInDays = 30 } = options

  // Generate secure invite token
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + expiresInDays)

  // Store invite in database
  await supabase.from('portal_invites').insert({
    token,
    partner_type: partnerType,
    partner_id: partnerId,
    email,
    name,
    expires_at: expiresAt.toISOString(),
    status: 'pending',
    created_at: new Date().toISOString()
  })

  // Return SkyYield-branded URL
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
  return `${baseUrl}/invite/${token}`
}

/**
 * Validate invite token and return invite data
 */
export async function validateInviteToken(token: string) {
  const { data: invite, error } = await supabase
    .from('portal_invites')
    .select('*')
    .eq('token', token)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .single()

  if (error || !invite) {
    return { valid: false, error: 'Invalid or expired invite' }
  }

  return { valid: true, invite }
}

/**
 * Complete invite - create Clerk user and link to partner
 */
export async function completeInvite(token: string, password: string) {
  const { valid, invite, error } = await validateInviteToken(token)

  if (!valid || !invite) {
    throw new Error(error || 'Invalid invite')
  }

  // Create Clerk user
  const clerk = await clerkClient()
  const user = await clerk.users.createUser({
    emailAddress: [invite.email],
    password,
    firstName: invite.name?.split(' ')[0] || '',
    lastName: invite.name?.split(' ').slice(1).join(' ') || '',
  })

  // Link to partner record in users table
  const partnerField = `${invite.partner_type}_id`
  await supabase.from('users').insert({
    clerk_id: user.id,
    email: invite.email,
    [partnerField]: invite.partner_id,
    created_at: new Date().toISOString()
  })

  // Mark invite as completed
  await supabase.from('portal_invites')
    .update({ status: 'completed', completed_at: new Date().toISOString() })
    .eq('token', token)

  // Update partner record
  const tableMap: Record<string, string> = {
    location_partner: 'location_partners',
    referral_partner: 'referral_partners',
    relationship_partner: 'relationship_partners',
    channel_partner: 'channel_partners',
    contractor: 'contractors',
    employee: 'employees'
  }

  const partnerTable = tableMap[invite.partner_type]
  if (partnerTable) {
    await supabase.from(partnerTable)
      .update({
        portal_account_created: true,
        portal_account_created_at: new Date().toISOString(),
        user_id: user.id
      })
      .eq('id', invite.partner_id)
  }

  return { success: true, userId: user.id }
}

/**
 * Resend invite - generate new token and update expiry
 */
export async function resendInvite(inviteId: string, expiresInDays = 30): Promise<string> {
  // Generate new token
  const newToken = randomBytes(32).toString('hex')
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + expiresInDays)

  // Update invite with new token and expiry
  const { data: invite, error } = await supabase
    .from('portal_invites')
    .update({
      token: newToken,
      expires_at: expiresAt.toISOString(),
      status: 'pending',
      resent_at: new Date().toISOString()
    })
    .eq('id', inviteId)
    .select('*')
    .single()

  if (error || !invite) {
    throw new Error('Failed to resend invite')
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
  return `${baseUrl}/invite/${newToken}`
}

/**
 * Cancel/revoke an invite
 */
export async function cancelInvite(inviteId: string): Promise<void> {
  await supabase
    .from('portal_invites')
    .update({
      status: 'cancelled',
      cancelled_at: new Date().toISOString()
    })
    .eq('id', inviteId)
}

/**
 * Get invite by partner (check if partner already has pending invite)
 */
export async function getExistingInvite(partnerType: string, partnerId: string) {
  const { data: invite } = await supabase
    .from('portal_invites')
    .select('*')
    .eq('partner_type', partnerType)
    .eq('partner_id', partnerId)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .single()

  return invite
}

/**
 * Generate portal signup URL or return existing one if invite already pending
 */
export async function getOrCreatePortalInvite(options: PortalInviteOptions): Promise<string> {
  // Check for existing pending invite
  const existingInvite = await getExistingInvite(options.partnerType, options.partnerId)

  if (existingInvite) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
    return `${baseUrl}/invite/${existingInvite.token}`
  }

  // Create new invite
  return generatePortalSignupUrl(options)
}

/**
 * Updates the admin invites table when a user completes signup via Clerk
 * This syncs the invite status for invites created through the admin panel
 */
export async function updateAdminInviteStatus(
  email: string,
  clerkUserId: string
): Promise<{ success: boolean; inviteId?: string }> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  try {
    // Find pending invite by email (most recent first)
    const { data: invite, error: findError } = await supabase
      .from('invites')
      .select('id, status, role, created_partner_id, created_partner_type')
      .eq('email', email.toLowerCase())
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (findError || !invite) {
      console.log(`[PortalInvite] No pending invite found for ${email}`)
      return { success: false }
    }

    // Update invite status to accepted
    const { error: updateError } = await supabase
      .from('invites')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString(),
        clerk_user_id: clerkUserId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', invite.id)

    if (updateError) {
      console.error(`[PortalInvite] Failed to update invite ${invite.id}:`, updateError)
      return { success: false }
    }

    console.log(`[PortalInvite] Updated invite ${invite.id} status to accepted for ${email}`)

    // If there's a created partner, update their user_id as well
    if (invite.created_partner_id && invite.created_partner_type) {
      const tableMap: Record<string, string> = {
        location_partner: 'location_partners',
        referral_partner: 'referral_partners',
        channel_partner: 'channel_partners',
        relationship_partner: 'relationship_partners',
        contractor: 'contractors',
        employee: 'employees',
      }

      const tableName = tableMap[invite.created_partner_type]
      if (tableName) {
        await supabase
          .from(tableName)
          .update({
            clerk_user_id: clerkUserId,
            portal_account_created: true,
            portal_account_created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', invite.created_partner_id)

        console.log(`[PortalInvite] Updated ${tableName} ${invite.created_partner_id} with clerk_user_id`)
      }
    }

    return { success: true, inviteId: invite.id }

  } catch (error) {
    console.error('[PortalInvite] Error updating admin invite status:', error)
    return { success: false }
  }
}
