// app/api/admin/users/fix-linkage/route.ts
// Self-healing endpoint to fix users with missing partner records/linkages
// Can be called for a specific user or to scan all users

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'
import { logAdminAction, ADMIN_ACTIONS } from '@/lib/admin-audit'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Map partner types to their tables
const PARTNER_TABLES: Record<string, string> = {
  location_partner: 'location_partners',
  referral_partner: 'referral_partners',
  channel_partner: 'channel_partners',
  relationship_partner: 'relationship_partners',
  contractor: 'contractors',
  employee: 'employees',
  investor: 'investors',
}

// Map partner types to user foreign key columns
const PARTNER_FK_COLUMNS: Record<string, string> = {
  location_partner: 'location_partner_ids',
  referral_partner: 'referral_partner_id',
  channel_partner: 'channel_partner_id',
  relationship_partner: 'relationship_partner_id',
  contractor: 'contractor_id',
  employee: 'employee_id',
  investor: 'investor_id',
}

function generatePartnerId(partnerType: string): string {
  const year = new Date().getFullYear()
  const random = Math.random().toString(36).substring(2, 8).toUpperCase()

  const prefixes: Record<string, string> = {
    employee: 'EMP',
    contractor: 'CON',
    location_partner: 'LP',
    referral_partner: 'RP',
    channel_partner: 'CP',
    relationship_partner: 'REL',
    investor: 'INV',
  }

  const prefix = prefixes[partnerType] || 'PTR'
  return `${prefix}-${year}-${random}`
}

interface FixResult {
  userId: string
  email: string
  userType: string
  issue: string
  action: string
  success: boolean
  partnerId?: string
  error?: string
}

async function fixUserLinkage(user: any): Promise<FixResult | null> {
  const userType = user.user_type
  if (!userType || userType === 'Unknown') {
    return null
  }

  const tableName = PARTNER_TABLES[userType]
  const fkColumn = PARTNER_FK_COLUMNS[userType]

  if (!tableName || !fkColumn) {
    return null
  }

  // Check if the user has the FK set
  const isArrayFK = fkColumn === 'location_partner_ids'
  const hasLinkage = isArrayFK
    ? (user[fkColumn] && user[fkColumn].length > 0)
    : !!user[fkColumn]

  if (hasLinkage) {
    // Linkage exists, verify the partner record exists
    const linkedId = isArrayFK ? user[fkColumn][0] : user[fkColumn]

    const { data: partnerExists } = await supabase
      .from(tableName)
      .select('id')
      .eq('id', linkedId)
      .single()

    if (partnerExists) {
      return null // Everything is fine
    }

    // Partner record doesn't exist despite linkage - need to create it
  }

  // Check if partner record exists by email
  // employees use 'email'; all others (contractors, location/referral/channel/relationship partners) use 'contact_email'
  const emailField = userType === 'employee' ? 'email' : 'contact_email'
  const { data: existingPartner } = await supabase
    .from(tableName)
    .select('id')
    .eq(emailField, user.email.toLowerCase())
    .single()

  if (existingPartner) {
    // Partner exists but not linked - link it
    const updateData: Record<string, any> = {}

    if (isArrayFK) {
      updateData[fkColumn] = [existingPartner.id]
    } else {
      updateData[fkColumn] = existingPartner.id
    }

    const { error: updateError } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', user.id)

    // Also update partner record with user linkage
    await supabase
      .from(tableName)
      .update({
        user_id: user.id,
        clerk_user_id: user.clerk_id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingPartner.id)

    return {
      userId: user.id,
      email: user.email,
      userType,
      issue: 'Partner record existed but was not linked',
      action: 'Linked existing partner record',
      success: !updateError,
      partnerId: existingPartner.id,
      error: updateError?.message,
    }
  }

  // No partner record exists - create one
  const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email

  const partnerData: Record<string, any> = {
    clerk_user_id: user.clerk_id,
    user_id: user.id,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  // Type-specific fields
  if (userType === 'employee') {
    // NOTE: employee_id is AUTO-GENERATED - do NOT set it manually!
    partnerData.first_name = user.first_name || ''
    partnerData.last_name = user.last_name || ''
    partnerData.email = user.email.toLowerCase()
    partnerData.status = 'active'
    partnerData.start_date = new Date().toISOString().split('T')[0]
    partnerData.employment_type = 'full_time'
    partnerData.department = user.is_admin ? 'Administration' : 'Operations'
    partnerData.job_title = user.is_admin ? 'Administrator' : 'Team Member'
  } else if (userType === 'contractor') {
    // contractors: legal_name (NOT NULL), contact_email (NOT NULL)
    // NO 'email', 'phone', or 'status' columns!
    partnerData.contractor_id = generatePartnerId('contractor')
    partnerData.legal_name = fullName || user.email
    partnerData.contact_email = user.email.toLowerCase()
    partnerData.first_name = user.first_name || ''
    partnerData.last_name = user.last_name || ''
    partnerData.pipeline_stage = 'active'
  } else if (userType === 'location_partner') {
    // location_partners: company_legal_name (NOT NULL), contact_email (NOT NULL)
    // Uses contact_first_name/contact_last_name/contact_email/contact_phone
    // NO 'email', 'phone', or 'status' columns!
    partnerData.partner_id = generatePartnerId('location_partner')
    partnerData.company_legal_name = fullName || 'TBD'
    partnerData.contact_email = user.email.toLowerCase()
    partnerData.contact_first_name = user.first_name || ''
    partnerData.contact_last_name = user.last_name || ''
    partnerData.first_name = user.first_name || ''
    partnerData.last_name = user.last_name || ''
    partnerData.pipeline_stage = 'active'
    partnerData.initial_review_status = 'approved'
  } else if (userType === 'investor') {
    // investors table DOES NOT EXIST — return error
    return {
      userId: user.id,
      email: user.email,
      userType,
      issue: 'investors table does not exist',
      action: 'Skipped — no investors table in database',
      success: false,
      error: 'investors table does not exist',
    }
  } else {
    // referral_partner, channel_partner, relationship_partner
    // All use: contact_name (NOT NULL), contact_email (NOT NULL)
    // channel_partners and relationship_partners also require company_name (NOT NULL)
    partnerData.partner_id = generatePartnerId(userType)
    partnerData.contact_name = fullName
    partnerData.contact_email = user.email.toLowerCase()
    partnerData.first_name = user.first_name || ''
    partnerData.last_name = user.last_name || ''
    partnerData.pipeline_stage = 'active'
    if (userType === 'channel_partner' || userType === 'relationship_partner') {
      partnerData.company_name = fullName || 'TBD'
    }
  }

  // Insert partner record
  const { data: newPartner, error: insertError } = await supabase
    .from(tableName)
    .insert(partnerData)
    .select()
    .single()

  if (insertError) {
    return {
      userId: user.id,
      email: user.email,
      userType,
      issue: 'No partner record existed',
      action: 'Failed to create partner record',
      success: false,
      error: insertError.message,
    }
  }

  // Link to user
  const updateData: Record<string, any> = {}
  if (isArrayFK) {
    updateData[fkColumn] = [newPartner.id]
  } else {
    updateData[fkColumn] = newPartner.id
  }

  await supabase
    .from('users')
    .update(updateData)
    .eq('id', user.id)

  return {
    userId: user.id,
    email: user.email,
    userType,
    issue: 'No partner record existed',
    action: 'Created and linked new partner record',
    success: true,
    partnerId: newPartner.id,
  }
}

// POST - Fix linkage for specific user(s) or all users
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin access
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, is_admin, email')
      .eq('clerk_id', userId)
      .single()

    if (!adminUser?.is_admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { userId: targetUserId, email: targetEmail, scanAll = false } = body

    const results: FixResult[] = []

    if (scanAll) {
      // Scan all users with a user_type
      const { data: users } = await supabase
        .from('users')
        .select('*')
        .not('user_type', 'is', null)
        .neq('user_type', 'Unknown')
        .neq('user_type', '')

      if (users) {
        for (const user of users) {
          const result = await fixUserLinkage(user)
          if (result) {
            results.push(result)
          }
        }
      }
    } else if (targetUserId || targetEmail) {
      // Fix specific user
      let query = supabase.from('users').select('*')

      if (targetUserId) {
        query = query.eq('id', targetUserId)
      } else if (targetEmail) {
        query = query.eq('email', targetEmail.toLowerCase())
      }

      const { data: user } = await query.single()

      if (user) {
        const result = await fixUserLinkage(user)
        if (result) {
          results.push(result)
        }
      } else {
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
      }
    } else {
      return NextResponse.json({
        error: 'Provide userId, email, or set scanAll=true'
      }, { status: 400 })
    }

    // Log admin action
    if (results.length > 0) {
      await logAdminAction({
        adminUserId: adminUser.id,
        adminEmail: adminUser.email,
        action: 'linkage_fixed',
        entityType: 'user',
        entityId: results[0]?.userId || 'bulk',
        entityName: results.length === 1 ? results[0]?.email : `${results.length} users`,
        description: `Admin ${adminUser.email} ran linkage fix for ${results.length} user(s)`,
        newValues: results,
      })
    }

    return NextResponse.json({
      success: true,
      fixed: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results,
    })

  } catch (error: any) {
    console.error('[Fix Linkage] Error:', error)
    return NextResponse.json({
      error: error.message || 'Failed to fix linkage'
    }, { status: 500 })
  }
}
