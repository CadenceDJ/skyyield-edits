import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth, clerkClient } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Entity type to table and role mapping
const ENTITY_CONFIG: Record<string, {
  table: string
  role: string
  clerkIdField: string
}> = {
  location_partner: { table: 'location_partners', role: 'location_partner', clerkIdField: 'clerk_user_id' },
  referral_partner: { table: 'referral_partners', role: 'referral_partner', clerkIdField: 'clerk_user_id' },
  channel_partner: { table: 'channel_partners', role: 'channel_partner', clerkIdField: 'clerk_user_id' },
  relationship_partner: { table: 'relationship_partners', role: 'relationship_partner', clerkIdField: 'clerk_user_id' },
  contractor: { table: 'contractors', role: 'contractor', clerkIdField: 'clerk_user_id' },
  employee: { table: 'employees', role: 'employee', clerkIdField: 'clerk_user_id' },
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    const body = await request.json()
    const { email, first_name, last_name, user_type, partner_record_id } = body

    if (!email || !user_type || !partner_record_id) {
      return NextResponse.json({
        error: 'email, user_type, and partner_record_id are required'
      }, { status: 400 })
    }

    const config = ENTITY_CONFIG[user_type]
    if (!config) {
      return NextResponse.json({ error: `Unknown user_type: ${user_type}` }, { status: 400 })
    }

    // Check if user already exists in Clerk
    const clerk = await clerkClient()
    const existingUsers = await clerk.users.getUserList({ emailAddress: [email] })

    let clerkUserId: string

    if (existingUsers.data.length > 0) {
      // User already exists - just update their metadata
      clerkUserId = existingUsers.data[0].id

      await clerk.users.updateUser(clerkUserId, {
        publicMetadata: {
          ...existingUsers.data[0].publicMetadata,
          user_type,
          partner_record_id,
          roles: [...(existingUsers.data[0].publicMetadata?.roles as string[] || []), config.role],
        },
      })

      console.log(`[Portal Invite] Updated existing Clerk user: ${clerkUserId}`)
    } else {
      // Create new Clerk user with invitation
      const newUser = await clerk.users.createUser({
        emailAddress: [email],
        firstName: first_name || undefined,
        lastName: last_name || undefined,
        publicMetadata: {
          user_type,
          partner_record_id,
          roles: [config.role],
        },
        skipPasswordRequirement: true,
      })

      clerkUserId = newUser.id
      console.log(`[Portal Invite] Created new Clerk user: ${clerkUserId}`)

      // Send invitation email
      try {
        await clerk.invitations.createInvitation({
          emailAddress: email,
          redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`,
          publicMetadata: {
            user_type,
            partner_record_id,
          },
        })
        console.log(`[Portal Invite] Invitation sent to ${email}`)
      } catch (inviteError) {
        console.error('[Portal Invite] Failed to send invitation:', inviteError)
        // Continue anyway - user was created
      }
    }

    // Update partner record with Clerk user ID and portal access
    const updateData: Record<string, any> = {
      [config.clerkIdField]: clerkUserId,
      portal_access: true,
      portal_invited_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    await supabase
      .from(config.table)
      .update(updateData)
      .eq('id', partner_record_id)

    // Send portal access notification to the partner
    try {
      const { sendNotification } = await import('@/lib/notifications')

      const typeToPrefix: Record<string, string> = {
        'location_partner': 'LP',
        'referral_partner': 'RP',
        'channel_partner': 'CP',
        'contractor': 'CON',
        'relationship_partner': 'REL',
        'employee': 'EMP'
      }
      const prefix = typeToPrefix[user_type] || 'LP'
      const notificationKey = `${prefix}_PORTAL_ACCESS`

      // Get the user ID for notification recipient
      const { data: supabaseUser } = await supabase
        .from('users')
        .select('id')
        .eq('clerk_id', clerkUserId)
        .single()

      await sendNotification(
        notificationKey,
        user_type,
        partner_record_id,
        {
          first_name: first_name || '',
          last_name: last_name || '',
          full_name: `${first_name || ''} ${last_name || ''}`.trim() || email,
          email: email,
          partner_type: user_type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
          portal_url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'}/portals/${user_type.replace('_partner', '')}`,
        },
        {
          recipientUserId: supabaseUser?.id,
        }
      )

      console.log(`[Portal Invite] Sent ${notificationKey} notification to ${email}`)
    } catch (notifyError) {
      console.error('[Portal Invite] Notification error:', notifyError)
      // Don't fail the invite - notifications are non-critical
    }

    // Log activity
    await supabase.from('activity_log').insert([{
      entity_type: user_type,
      entity_id: partner_record_id,
      entity_name: `${first_name || ''} ${last_name || ''}`.trim() || email,
      user_id: userId || null,
      action: 'portal_invite_sent',
      action_category: 'portal',
      description: `Portal access invite sent to ${email}`,
      metadata: {
        clerk_user_id: clerkUserId,
        email,
        user_type,
      },
    }])

    return NextResponse.json({
      success: true,
      clerk_user_id: clerkUserId,
      email,
      message: `Portal invite sent to ${email}`,
    })

  } catch (error: any) {
    console.error('Portal invite error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'Portal invite endpoint active',
    supported_user_types: Object.keys(ENTITY_CONFIG),
  })
}
