// app/api/admin/users/route.ts
// API to fetch users for admin panel

import { NextRequest, NextResponse } from 'next/server'
import { auth, clerkClient } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Get counts of partners who have portal users
async function getPartnerCounts() {
  const tables = [
    { type: 'location_partner', table: 'location_partners' },
    { type: 'referral_partner', table: 'referral_partners' },
    { type: 'channel_partner', table: 'channel_partners' },
    { type: 'relationship_partner', table: 'relationship_partners' },
    { type: 'contractor', table: 'contractors' },
    { type: 'employee', table: 'employees' },
    { type: 'investor', table: 'investors' },
    { type: 'calculator_user', table: 'calculator_users' },
    { type: 'customer', table: 'customers' },
  ]

  const counts: Record<string, number> = {}

  for (const { type, table } of tables) {
    const { count } = await supabase
      .from(table)
      .select('*', { count: 'exact', head: true })
    counts[type] = count || 0
  }

  return counts
}

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin
    const { data: adminUser } = await supabase
      .from('users')
      .select('is_admin')
      .eq('clerk_id', userId)
      .single()

    if (!adminUser?.is_admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const partnerType = searchParams.get('partner_type')
    const partnerId = searchParams.get('partner_id')
    const userType = searchParams.get('user_type')
    const isAdmin = searchParams.get('is_admin')
    const search = searchParams.get('search')

    // Quick filter for admin users (used by TemplateEditor)
    if (isAdmin === 'true') {
      const { data: admins } = await supabase
        .from('users')
        .select('id, email, first_name, last_name, phone, is_admin')
        .eq('is_admin', true)
        .order('first_name')

      return NextResponse.json({
        users: admins?.map(u => ({
          id: u.id,
          email: u.email,
          first_name: u.first_name,
          last_name: u.last_name,
          name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email,
          phone: u.phone
        })) || []
      })
    }

    // Find user by partner record
    if (partnerType && partnerId) {
      const { data: user, error } = await supabase
        .from('users')
        .select('id, clerk_id, email, first_name, last_name, user_type, is_approved')
        .eq('user_type', partnerType)
        .eq('partner_record_id', partnerId)
        .single()

      if (error || !user) {
        return NextResponse.json({ user: null, message: 'No user linked to this partner' })
      }

      return NextResponse.json({ user })
    }

    // List all users with optional filters
    let query = supabase
      .from('users')
      .select(`
        id,
        clerk_id,
        email,
        first_name,
        last_name,
        user_type,
        user_roles,
        partner_record_id,
        referral_partner_id,
        channel_partner_id,
        relationship_partner_id,
        contractor_id,
        employee_id,
        investor_id,
        location_partner_ids,
        is_admin,
        is_approved,
        portal_status,
        last_login_at,
        created_at
      `)
      .order('created_at', { ascending: false })

    if (userType) {
      query = query.eq('user_type', userType)
    }

    if (search) {
      query = query.or(`email.ilike.%${search}%,first_name.ilike.%${search}%,last_name.ilike.%${search}%`)
    }

    const { data: users, error } = await query.limit(100)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Group by user type for easier display
    const grouped = {
      admin: users?.filter(u => u.is_admin) || [],
      location_partner: users?.filter(u => u.user_type === 'location_partner') || [],
      referral_partner: users?.filter(u => u.user_type === 'referral_partner') || [],
      channel_partner: users?.filter(u => u.user_type === 'channel_partner') || [],
      relationship_partner: users?.filter(u => u.user_type === 'relationship_partner') || [],
      contractor: users?.filter(u => u.user_type === 'contractor') || [],
      employee: users?.filter(u => u.user_type === 'employee') || [],
      investor: users?.filter(u => u.user_type === 'investor') || [],
      calculator_user: users?.filter(u => u.user_type === 'calculator_user') || [],
      customer: users?.filter(u => u.user_type === 'customer') || [],
    }

    // Also fetch counts from actual partner tables for types with no users yet
    const counts = await getPartnerCounts()

    return NextResponse.json({
      users,
      grouped,
      counts,
      total: users?.length || 0,
    })

  } catch (error) {
    console.error('Admin users error:', error)
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

// DELETE - Remove user completely
export async function DELETE(request: NextRequest) {
  try {
    const { userId: adminUserId } = await auth()
    if (!adminUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    const clerkId = searchParams.get('clerkId')
    const hardDelete = searchParams.get('hard') === 'true'

    if (!id && !clerkId) {
      return NextResponse.json({ error: 'User ID or Clerk ID required' }, { status: 400 })
    }

    // Find the user (include ALL partner FK columns for cascading delete)
    const userSelectFields = `
      id, clerk_id, email, first_name, last_name,
      employee_id, contractor_id, referral_partner_id,
      channel_partner_id, relationship_partner_id, investor_id,
      location_partner_ids, partner_record_id
    `
    let user
    if (id) {
      const { data } = await supabase.from('users').select(userSelectFields).eq('id', id).single()
      user = data
    } else if (clerkId) {
      const { data } = await supabase.from('users').select(userSelectFields).eq('clerk_id', clerkId).single()
      user = data
    }

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Prevent deleting yourself
    if (user.clerk_id === adminUserId) {
      return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 })
    }

    // Delete from Clerk first
    if (user.clerk_id) {
      try {
        const clerk = await clerkClient()
        await clerk.users.deleteUser(user.clerk_id)
        console.log(`[Users] Deleted Clerk user ${user.clerk_id}`)
      } catch (clerkError: any) {
        // If user doesn't exist in Clerk, continue with Supabase deletion
        if (!clerkError.message?.includes('not found')) {
          console.error('Clerk delete error:', clerkError)
        }
      }
    }

    if (hardDelete) {
      const uid = user.id
      const clerkId = user.clerk_id

      console.log(`[Users] Starting hard delete for user ${uid} (${user.email})`)

      // ── PHASE 0: DELETE PARTNER RECORDS ──
      // Delete partner records that belong to this user
      const deletePartnerRecord = async (table: string, id: string) => {
        try {
          await supabase.from(table).delete().eq('id', id)
          console.log(`[Users] Deleted ${table} record ${id}`)
        } catch (e: unknown) {
          console.error(`[Users] Failed to delete ${table}:`, e)
        }
      }

      // Delete employee record if exists
      if (user.employee_id) {
        await deletePartnerRecord('employees', user.employee_id)
      }

      // Delete contractor record if exists
      if (user.contractor_id) {
        await deletePartnerRecord('contractors', user.contractor_id)
      }

      // Delete referral_partner record if exists
      if (user.referral_partner_id) {
        await deletePartnerRecord('referral_partners', user.referral_partner_id)
      }

      // Delete channel_partner record if exists
      if (user.channel_partner_id) {
        await deletePartnerRecord('channel_partners', user.channel_partner_id)
      }

      // Delete relationship_partner record if exists
      if (user.relationship_partner_id) {
        await deletePartnerRecord('relationship_partners', user.relationship_partner_id)
      }

      // Delete investor record if exists
      if (user.investor_id) {
        await deletePartnerRecord('investors', user.investor_id)
      }

      // Delete location_partner records if exists (array field)
      if (user.location_partner_ids?.length) {
        for (const lpId of user.location_partner_ids) {
          await deletePartnerRecord('location_partners', lpId)
        }
      }

      // ── PHASE 1: DELETE rows with nested FK dependencies (order matters!) ──
      // user_activities references BOTH users AND notification_log, so delete first
      try { await supabase.from('user_activities').delete().eq('user_id', uid) } catch {}
      try { await supabase.from('user_activities').delete().eq('completed_by', uid) } catch {}
      try { await supabase.from('user_activities').delete().eq('dismissed_by', uid) } catch {}
      try { await supabase.from('user_activities').delete().eq('admin_removed_by', uid) } catch {}

      // Also delete user_activities that reference this user's notification_logs
      try {
        const { data: userNotifLogs } = await supabase
          .from('notification_log')
          .select('id')
          .eq('recipient_user_id', uid)
        if (userNotifLogs?.length) {
          const logIds = userNotifLogs.map(l => l.id)
          await supabase.from('user_activities').delete().in('notification_log_id', logIds)
        }
      } catch {}

      // ── PHASE 2: DELETE remaining user-owned rows ──
      const deleteTargets = [
        'notification_log:recipient_user_id',
        'notification_queue:recipient_user_id',
        'notifications:user_id',
        'in_app_notifications:user_id',
        'activity_log:user_id',
        'consent_log:user_id',
        'notification_preferences:user_id',
        'team_members:user_id',
        'meeting_attendees:user_id',
        'form_submissions:user_id',
        'orders:user_id',
      ]

      for (const target of deleteTargets) {
        const [table, field] = target.split(':')
        try { await supabase.from(table).delete().eq(field, uid) } catch {}
      }

      // Delete invites by clerk_id
      if (clerkId) {
        try { await supabase.from('invites').delete().eq('clerk_user_id', clerkId) } catch {}
      }

      // ── PHASE 3: SET NULL on columns where parent row should survive ──
      const nullifyTargets = [
        'activity_templates:created_by',
        'blog_posts:author_id',
        'channel_partners:user_id',
        'channel_partners:assigned_to',
        'commissions:user_id',
        'commissions:approved_by',
        'contractors:user_id',
        'device_purchase_requests:received_by',
        'device_purchase_requests:requested_by',
        'device_purchase_requests:approved_by',
        'employees:user_id',
        'location_partners:user_id',
        'location_partners:assigned_to',
        'meetings:host_user_id',
        'referral_partners:user_id',
        'referral_partners:assigned_to',
        'relationship_partners:user_id',
        'relationship_partners:assigned_to',
        'settings:updated_by',
        'tasks:assigned_by',
        'tasks:assigned_to',
        'tipalti_payments:user_id',
        'users:approved_by',
      ]

      for (const target of nullifyTargets) {
        const [table, field] = target.split(':')
        try { await supabase.from(table).update({ [field]: null }).eq(field, uid) } catch {}
      }

      // ── PHASE 4: Delete the user ──
      const { error } = await supabase.from('users').delete().eq('id', uid)
      if (error) {
        console.error(`[Users] Hard delete failed for ${uid}:`, error)
        throw error
      }

      console.log(`[Users] ✅ Hard deleted user ${uid} (${user.email}) with all partner records`)
    } else {
      // Soft delete - just deactivate
      const { error } = await supabase
        .from('users')
        .update({
          is_active: false,
          portal_status: 'deleted',
          deleted_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id)

      if (error) throw error

      console.log(`[Users] Soft deleted user ${user.id} (${user.email})`)
    }

    return NextResponse.json({
      success: true,
      deleted: {
        id: user.id,
        email: user.email,
        hardDelete
      }
    })
  } catch (error: any) {
    console.error('Delete user error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
