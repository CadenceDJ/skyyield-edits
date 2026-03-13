// API Route: Clerk Webhook (User Sync to Supabase)
// app/api/webhooks/clerk/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Webhook } from 'svix'
import { updateAdminInviteStatus } from '@/lib/auth/portal-invite'

// Initialize Supabase Admin Client directly
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  try {
    // Get webhook secret from environment
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET
    if (!webhookSecret) {
      console.error('Missing CLERK_WEBHOOK_SECRET')
      return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 500 })
    }

    // Get headers for verification
    const svixId = request.headers.get('svix-id')
    const svixTimestamp = request.headers.get('svix-timestamp')
    const svixSignature = request.headers.get('svix-signature')

    if (!svixId || !svixTimestamp || !svixSignature) {
      return NextResponse.json({ error: 'Missing svix headers' }, { status: 400 })
    }

    // Get body
    const body = await request.text()

    // Verify webhook signature
    const wh = new Webhook(webhookSecret)
    let evt: any

    try {
      evt = wh.verify(body, {
        'svix-id': svixId,
        'svix-timestamp': svixTimestamp,
        'svix-signature': svixSignature,
      })
    } catch (err) {
      console.error('Webhook verification failed:', err)
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const { type, data } = evt

    console.log(`📧 Clerk Webhook: ${type}`, data.id)

    switch (type) {
      case 'user.created': {
        const { id, email_addresses, first_name, last_name, image_url, public_metadata, unsafe_metadata } = data

        const primaryEmail = email_addresses?.find((e: any) => e.id === data.primary_email_address_id)
        const email = primaryEmail?.email_address

        if (!email) {
          console.error('No email found for user', id)
          return NextResponse.json({ error: 'No email' }, { status: 400 })
        }

        // Determine user type from metadata or default
        const userType = public_metadata?.user_type || unsafe_metadata?.userType || 'Unknown'
        const isAdmin = public_metadata?.is_admin === true || unsafe_metadata?.is_admin === true
        // Check if this user was created by admin via Add User (should be immediately approved)
        const adminCreated = public_metadata?.admin_created === true
        const clerkRoles = (public_metadata?.roles as string[]) || []

        console.log(`[Clerk Webhook] user.created for ${email}, adminCreated=${adminCreated}, isAdmin=${isAdmin}`)

        // Check if user already exists (by email first, then clerk_id)
        // IMPORTANT: Check by email first since Add User creates Supabase user before Clerk user accepts invite
        const { data: existingUser } = await supabase
          .from('users')
          .select('id, is_approved, portal_status, is_admin, user_roles, clerk_id, first_name, last_name')
          .or(`email.eq.${email},clerk_id.eq.${id}`)
          .single()

        if (existingUser) {
          // User exists in Supabase - user.created means they just signed in for the first time
          // CRITICAL: This webhook fires when user accepts invite and sets password

          const isFullyActive = existingUser.portal_status === 'account_active'
          // Admin-created users have is_approved=true and portal_status='pending_approval'
          const isPreApprovedPending = existingUser.is_approved === true && existingUser.portal_status === 'pending_approval'

          const updateData: Record<string, any> = {
            clerk_id: id,
            updated_at: new Date().toISOString(),
          }

          // Only update name/image if not already set
          if (first_name && !existingUser.first_name) updateData.first_name = first_name
          if (last_name && !existingUser.last_name) updateData.last_name = last_name
          if (image_url) updateData.image_url = image_url

          // KEY FLOW: Pre-approved user (via Add User) is now signing in for the first time
          // They have is_approved=true, portal_status='pending_approval' → activate them now
          if (isPreApprovedPending) {
            updateData.portal_status = 'account_active'
            console.log(`[Clerk Webhook] ✅ Activating pre-approved user ${existingUser.id} - first sign-in`)
          }
          // If user is NOT already approved and admin_created flag is set, approve them now
          else if (!isFullyActive && !existingUser.is_approved && adminCreated) {
            updateData.is_approved = true
            updateData.portal_status = 'account_active'
            console.log(`[Clerk Webhook] Approving user ${existingUser.id} (admin_created flag)`)
          }

          // If is_admin flag is set in metadata and user isn't already admin
          if (isAdmin && !existingUser.is_admin) {
            updateData.is_admin = true
          }

          // If roles are passed and user doesn't have roles yet
          if (clerkRoles.length > 0 && (!existingUser.user_roles || existingUser.user_roles.length === 0)) {
            updateData.user_roles = clerkRoles
          }

          await supabase
            .from('users')
            .update(updateData)
            .eq('id', existingUser.id)

          const activationStatus = isPreApprovedPending ? 'activated' : (isFullyActive ? 'already_active' : 'pending')
          console.log(`✅ Updated existing user ${existingUser.id} with Clerk ID (status=${activationStatus})`)
        } else {
          // Create new user - this is an organic sign-up or unlinked invite
          // If admin-created OR is calculator/customer, approve immediately
          const shouldApprove = adminCreated || userType === 'calculator_user' || userType === 'customer'

          const { data: newUser, error } = await supabase
            .from('users')
            .insert({
              clerk_id: id,
              email,
              first_name: first_name || '',
              last_name: last_name || '',
              image_url: image_url || '',
              user_type: userType,
              user_roles: clerkRoles.length > 0 ? clerkRoles : (userType && userType !== 'Unknown' ? [userType] : []),
              is_admin: isAdmin,
              portal_status: shouldApprove ? 'account_active' : 'pending_form',
              is_approved: shouldApprove,
            })
            .select()
            .single()

          if (error) {
            console.error('Error creating user:', error)
            return NextResponse.json({ error: error.message }, { status: 500 })
          }

          console.log(`✅ Created new user ${newUser.id}${adminCreated ? ' (admin-created, approved)' : ''}`)

          // Only try to match with partner if NOT admin-created (Add User creates partner records itself)
          if (!adminCreated) {
            await matchUserToPartner(newUser.id, id, email, userType)
          }
        }

        // Update admin invite status if this user was invited via admin
        try {
          await updateAdminInviteStatus(email, id)
        } catch (err) {
          console.error('[Clerk Webhook] Failed to update admin invite status:', err)
        }

        break
      }

      case 'user.updated': {
        const { id, email_addresses, first_name, last_name, image_url, public_metadata, unsafe_metadata } = data

        const primaryEmail = email_addresses?.find((e: any) => e.id === data.primary_email_address_id)
        const email = primaryEmail?.email_address

        // Build update object - only include fields that have values
        const updateData: any = {
          updated_at: new Date().toISOString(),
        }

        if (email) updateData.email = email
        if (first_name) updateData.first_name = first_name
        if (last_name) updateData.last_name = last_name
        if (image_url) updateData.image_url = image_url
        if (public_metadata?.user_type || unsafe_metadata?.userType) {
          updateData.user_type = public_metadata?.user_type || unsafe_metadata?.userType
        }
        if (public_metadata?.is_admin !== undefined || unsafe_metadata?.is_admin !== undefined) {
          updateData.is_admin = public_metadata?.is_admin === true || unsafe_metadata?.is_admin === true
        }

        const { error } = await supabase
          .from('users')
          .update(updateData)
          .eq('clerk_id', id)

        if (error) {
          console.error('Error updating user:', error)
        } else {
          console.log(`✅ Updated user ${id}`)
        }
        break
      }

      case 'user.deleted': {
        const { id } = data

        // Soft delete - just deactivate
        await supabase
          .from('users')
          .update({
            portal_status: 'deactivated',
            is_active: false,
            updated_at: new Date().toISOString(),
          })
          .eq('clerk_id', id)

        console.log(`✅ Deactivated user ${id}`)
        break
      }

      default:
        console.log(`Unhandled Clerk event: ${type}`)
    }

    return NextResponse.json({ received: true, type })
  } catch (error) {
    console.error('Clerk webhook error:', error)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}

// Helper: Match user to existing partner record
async function matchUserToPartner(
  userId: string,
  clerkId: string,
  email: string,
  userType: string
) {
  // Check location_partners (uses 'contact_email' column)
  const { data: lp } = await supabase
    .from('location_partners')
    .select('id, pipeline_stage')
    .eq('contact_email', email)
    .single()

  if (lp) {
    // Link user to location partner
    await supabase.from('location_partners').update({ clerk_user_id: clerkId }).eq('id', lp.id)

    // Get current location_partner_ids and append
    const { data: currentUser } = await supabase
      .from('users')
      .select('location_partner_ids')
      .eq('id', userId)
      .single()

    const currentIds = currentUser?.location_partner_ids || []
    const updatedIds = currentIds.includes(lp.id) ? currentIds : [...currentIds, lp.id]

    await supabase
      .from('users')
      .update({
        location_partner_ids: updatedIds,
        user_type: 'location_partner',
        user_roles: ['location_partner'],
        portal_status: lp.pipeline_stage === 'trial_active' || lp.pipeline_stage === 'active'
          ? 'account_active'
          : 'pending_approval',
      })
      .eq('id', userId)

    console.log(`✅ Linked user to location partner ${lp.id}`)
    return
  }

  // Check referral_partners
  const { data: rp } = await supabase
    .from('referral_partners')
    .select('id, pipeline_stage')
    .eq('contact_email', email)
    .single()

  if (rp) {
    await supabase.from('referral_partners').update({ clerk_user_id: clerkId }).eq('id', rp.id)

    await supabase
      .from('users')
      .update({
        referral_partner_id: rp.id,
        user_type: 'referral_partner',
        user_roles: ['referral_partner'],
        portal_status: rp.pipeline_stage === 'active' ? 'account_active' : 'pending_approval',
      })
      .eq('id', userId)

    console.log(`✅ Linked user to referral partner ${rp.id}`)
    return
  }

  // Check channel_partners
  const { data: cp } = await supabase
    .from('channel_partners')
    .select('id, pipeline_stage')
    .eq('contact_email', email)
    .single()

  if (cp) {
    await supabase.from('channel_partners').update({ clerk_user_id: clerkId }).eq('id', cp.id)

    await supabase
      .from('users')
      .update({
        channel_partner_id: cp.id,
        user_type: 'channel_partner',
        user_roles: ['channel_partner'],
        portal_status: cp.pipeline_stage === 'active' ? 'account_active' : 'pending_approval',
      })
      .eq('id', userId)

    console.log(`✅ Linked user to channel partner ${cp.id}`)
    return
  }

  // Check relationship_partners
  const { data: relp } = await supabase
    .from('relationship_partners')
    .select('id, pipeline_stage')
    .eq('contact_email', email)
    .single()

  if (relp) {
    await supabase.from('relationship_partners').update({ clerk_user_id: clerkId }).eq('id', relp.id)

    await supabase
      .from('users')
      .update({
        relationship_partner_id: relp.id,
        user_type: 'relationship_partner',
        user_roles: ['relationship_partner'],
        portal_status: relp.pipeline_stage === 'active' ? 'account_active' : 'pending_approval',
      })
      .eq('id', userId)

    console.log(`✅ Linked user to relationship partner ${relp.id}`)
    return
  }

  // Check contractors (uses 'contact_email' column, NOT 'email')
  const { data: con } = await supabase
    .from('contractors')
    .select('id, pipeline_stage')
    .eq('contact_email', email)
    .single()

  if (con) {
    await supabase.from('contractors').update({ clerk_user_id: clerkId }).eq('id', con.id)

    await supabase
      .from('users')
      .update({
        contractor_id: con.id,
        user_type: 'contractor',
        user_roles: ['contractor'],
        portal_status: con.pipeline_stage === 'active' ? 'account_active' : 'pending_approval',
      })
      .eq('id', userId)

    console.log(`✅ Linked user to contractor ${con.id}`)
    return
  }

  // Check employees
  const { data: emp } = await supabase
    .from('employees')
    .select('id, status')
    .eq('email', email)
    .single()

  if (emp) {
    await supabase.from('employees').update({ clerk_user_id: clerkId }).eq('id', emp.id)

    await supabase
      .from('users')
      .update({
        employee_id: emp.id,
        user_type: 'employee',
        user_roles: ['employee'],
        portal_status: emp.status === 'active' ? 'account_active' : 'pending_approval',
      })
      .eq('id', userId)

    console.log(`✅ Linked user to employee ${emp.id}`)
    return
  }

  // No partner match - user needs to fill out form
  console.log(`ℹ️ No partner match for ${email} - portal_status remains pending_form`)
}

// GET endpoint for verification
export async function GET() {
  return NextResponse.json({ status: 'Clerk webhook endpoint active' })
}