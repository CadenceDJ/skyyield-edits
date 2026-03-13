import { NextRequest, NextResponse } from 'next/server'
import { auth, clerkClient } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

/**
 * ============================================
 * PARTNER TABLE SCHEMA REFERENCE (queried 2026-02-20)
 * ============================================
 * These are the ACTUAL columns that exist in each table.
 * DO NOT add columns that don't exist - inserts will fail silently!
 *
 * EMPLOYEES:
 *   Required: first_name (NOT NULL), last_name (NOT NULL), email (NOT NULL)
 *   Optional: phone, job_title, department, reports_to, employment_type,
 *     status (default 'active'), start_date, employee_id (text, nullable),
 *     clerk_user_id, user_id, portal_access, portal_invited_at,
 *     invited_by, invited_at, onboarding_complete, admin_notes,
 *     form_sent_at, form_send_count, form_last_reminder_at, form_reminder_count,
 *     form_draft_data, form_completed_at, form_draft_saved_at
 *   Auto: id (uuid), created_at, updated_at
 *
 * CONTRACTORS:
 *   Required: legal_name (NOT NULL), contact_email (NOT NULL)
 *   Optional: contractor_id (text), dba_name, entity_type, ein,
 *     contact_phone, address_line_1, city, state, zip,
 *     first_name, last_name, partner_type (default 'business'),
 *     pipeline_stage (enum, default 'form_submitted'),
 *     clerk_user_id, user_id, portal_access, portal_invited_at,
 *     invited_by, invited_at, onboarding_complete, admin_notes,
 *     form_sent_at, form_send_count
 *   Auto: id (uuid), created_at, updated_at
 *   NOTE: NO 'email', 'phone', or 'status' column! Use contact_email, contact_phone, pipeline_stage.
 *
 * LOCATION_PARTNERS:
 *   Required: company_legal_name (NOT NULL), contact_email (NOT NULL)
 *   Optional: partner_id (text), dba_name, company_type, tax_id,
 *     contact_first_name, contact_last_name, contact_phone, contact_title,
 *     address_line_1, address_line_2, city, state, zip, country (default 'USA'),
 *     first_name, last_name, partner_type (default 'business'),
 *     pipeline_stage (enum, default 'form_submitted'), stage (default 'application'),
 *     initial_review_status (default 'pending'),
 *     clerk_user_id, user_id, portal_access, portal_invited_at,
 *     invited_by, invited_at, onboarding_complete, admin_notes,
 *     form_sent_at, form_send_count
 *   Auto: id (uuid), created_at, updated_at
 *   NOTE: NO 'email', 'phone', or 'status' column! Use contact_email, contact_phone.
 *
 * REFERRAL_PARTNERS:
 *   Required: contact_name (NOT NULL), contact_email (NOT NULL)
 *   Optional: partner_id (text), company_name, contact_phone, contact_title,
 *     address_line_1, address_line_2, city, state, zip, country (default 'USA'),
 *     first_name, last_name, partner_type (default 'business'),
 *     pipeline_stage (enum, default 'form_submitted'),
 *     clerk_user_id, user_id, portal_access, portal_invited_at,
 *     invited_by, invited_at, onboarding_complete, admin_notes,
 *     form_sent_at, form_send_count
 *   Auto: id (uuid), created_at, updated_at
 *
 * CHANNEL_PARTNERS:
 *   Required: company_name (NOT NULL), contact_name (NOT NULL), contact_email (NOT NULL)
 *   Optional: partner_id (text), contact_phone,
 *     address_line_1, city, state, zip,
 *     first_name, last_name, partner_type (default 'business'),
 *     pipeline_stage (enum, default 'form_submitted'),
 *     clerk_user_id, user_id, portal_access, portal_invited_at,
 *     invited_by, invited_at, onboarding_complete, admin_notes,
 *     form_sent_at, form_send_count
 *   Auto: id (uuid), created_at, updated_at
 *   NOTE: NO contact_title, NO address_line_2!
 *
 * RELATIONSHIP_PARTNERS:
 *   Required: company_name (NOT NULL), contact_name (NOT NULL), contact_email (NOT NULL)
 *   Optional: partner_id (text), contact_phone,
 *     address_line_1, city, state, zip,
 *     first_name, last_name, partner_type (default 'business'),
 *     pipeline_stage (enum, default 'form_submitted'),
 *     clerk_user_id, user_id, portal_access, portal_invited_at,
 *     invited_by, invited_at, onboarding_complete, admin_notes,
 *     form_sent_at, form_send_count
 *   Auto: id (uuid), created_at, updated_at
 *   NOTE: NO contact_title, NO address_line_2!
 *
 * INVESTORS: TABLE DOES NOT EXIST — skip gracefully.
 *
 * USERS table FK columns:
 *   partner_record_id (uuid), referral_partner_id (uuid),
 *   location_partner_ids (uuid[]), channel_partner_id (uuid),
 *   relationship_partner_id (uuid), contractor_id (uuid),
 *   employee_id (uuid), investor_id (uuid)
 *
 * portal_status ENUM values:
 *   no_access, invite_sent, pending_form, form_submitted,
 *   pending_approval, account_active, suspended, deactivated, deleted
 * ============================================
 */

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
  location_partner: 'location_partner_ids', // array
  referral_partner: 'referral_partner_id',
  channel_partner: 'channel_partner_id',
  relationship_partner: 'relationship_partner_id',
  contractor: 'contractor_id',
  employee: 'employee_id',
  investor: 'investor_id',
}

// Generate partner IDs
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

// Admin audit log helper
async function logAdminAction(params: {
  adminUserId: string
  adminEmail: string
  action: string
  entityType: string
  entityId: string
  entityName: string
  description: string
  oldValues?: any
  newValues?: any
  metadata?: any
}) {
  try {
    await supabase.from('activity_log').insert({
      entity_type: params.entityType,
      entity_id: params.entityId,
      entity_name: params.entityName,
      user_id: params.adminUserId,
      user_email: params.adminEmail,
      action: params.action,
      action_category: 'admin_audit',
      description: params.description,
      old_values: params.oldValues,
      new_values: params.newValues,
      metadata: params.metadata,
      created_at: new Date().toISOString(),
    })
  } catch (err) {
    console.error('[Admin Audit] Failed to log action:', err)
  }
}

// Link partner record to user
async function linkPartnerToUser(
  supabaseUserId: string,
  partnerType: string,
  partnerId: string
): Promise<void> {
  const fkColumn = PARTNER_FK_COLUMNS[partnerType]
  if (!fkColumn) return

  if (fkColumn === 'location_partner_ids') {
    // Handle array field for location partners
    const { data: currentUser } = await supabase
      .from('users')
      .select('location_partner_ids')
      .eq('id', supabaseUserId)
      .single()

    const currentIds = currentUser?.location_partner_ids || []
    if (!currentIds.includes(partnerId)) {
      await supabase
        .from('users')
        .update({ location_partner_ids: [...currentIds, partnerId] })
        .eq('id', supabaseUserId)
    }
  } else {
    // Handle single ID fields
    await supabase
      .from('users')
      .update({ [fkColumn]: partnerId })
      .eq('id', supabaseUserId)
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin access and get admin info for audit logging
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, is_admin, email, first_name, last_name')
      .eq('clerk_id', userId)
      .single()

    if (!adminUser?.is_admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const adminEmail = adminUser.email
    const adminUserId = adminUser.id

    const body = await request.json()
    const {
      email,
      firstName,
      lastName,
      partnerTypes = [],
      grantAdminAccess = false,
      sendInvite = true,
      notes
    } = body

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    if (!partnerTypes.length) {
      return NextResponse.json({ error: 'At least one partner type is required' }, { status: 400 })
    }

    // Check if user already exists in Supabase FIRST (before Clerk)
    // This allows us to use existing user data and skip unnecessary steps
    const { data: existingSupabaseUser } = await supabase
      .from('users')
      .select('*')
      .eq('email', email.toLowerCase())
      .single()

    // For existing users, use their data if not provided in request
    const effectiveFirstName = firstName || existingSupabaseUser?.first_name || ''
    const effectiveLastName = lastName || existingSupabaseUser?.last_name || ''
    const fullName = `${effectiveFirstName} ${effectiveLastName}`.trim() || email

    // Check if user is already approved (skip invite/onboarding for approved users)
    const isExistingApprovedUser = existingSupabaseUser && (
      existingSupabaseUser.is_approved === true ||
      existingSupabaseUser.portal_status === 'account_active'
    )

    // Initialize Clerk client
    const clerk = await clerkClient()

    // Check if user already exists in Clerk
    const existingClerkUsers = await clerk.users.getUserList({
      emailAddress: [email],
    })

    let clerkUser = existingClerkUsers.data[0]
    let isNewClerkUser = false
    let userAlreadyExisted = false

    // === CLERK USER CREATION / UPDATE ===
    if (!clerkUser) {
      // Create new Clerk user
      isNewClerkUser = true
      clerkUser = await clerk.users.createUser({
        emailAddress: [email],
        firstName: firstName || undefined,
        lastName: lastName || undefined,
        skipPasswordRequirement: true,
        publicMetadata: {
          roles: partnerTypes,
          is_admin: grantAdminAccess,
          user_type: partnerTypes[0],
          admin_created: true,
        },
      })
    } else {
      // User already exists in Clerk
      userAlreadyExisted = true

      // Update existing user metadata
      const existingRoles = (clerkUser.publicMetadata?.roles as string[]) || []
      const newRoles = [...new Set([...existingRoles, ...partnerTypes])]

      await clerk.users.updateUser(clerkUser.id, {
        publicMetadata: {
          ...clerkUser.publicMetadata,
          roles: newRoles,
          is_admin: grantAdminAccess || clerkUser.publicMetadata?.is_admin,
        },
      })
    }

    // === SEND INVITE EMAIL ===
    // Skip invite for existing approved users - they already have an account
    if (sendInvite && !isExistingApprovedUser) {
      const portalPath = partnerTypes[0].replace('_partner', '').replace('_', '-')
      const portalUrl = `https://skyyield.io/portals/${portalPath}`

      try {
        await clerk.invitations.createInvitation({
          emailAddress: email,
          redirectUrl: portalUrl,
          publicMetadata: {
            roles: partnerTypes,
            user_type: partnerTypes[0],
            is_admin: grantAdminAccess,
            admin_created: true,
          },
        })
        console.log(`[Add User] Clerk invitation sent to ${email}`)
      } catch (clerkInviteErr: any) {
        console.log(`[Add User] Clerk invite failed (${clerkInviteErr.message}), sending via Resend`)

        try {
          const { Resend } = await import('resend')
          const resend = new Resend(process.env.RESEND_API_KEY)

          const partnerTypeLabel = partnerTypes[0]
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (l: string) => l.toUpperCase())

          await resend.emails.send({
            from: 'SkyYield <no-reply@mail.skyyield.io>',
            to: email,
            subject: `Welcome to SkyYield — Your ${partnerTypeLabel} Portal is Ready`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="text-align: center; margin-bottom: 30px;">
                  <h1 style="color: #0A0F2C; margin: 0;">Welcome to SkyYield</h1>
                </div>
                <p>Hi ${effectiveFirstName || 'there'},</p>
                <p>Your ${partnerTypeLabel} account has been created. You can now access your portal to view your dashboard, track earnings, and manage your partnership.</p>
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${portalUrl}" style="background-color: #0EA5E9; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
                    Access Your Portal
                  </a>
                </div>
                <p style="color: #64748B; font-size: 14px;">Sign in with this email address: ${email}</p>
                <p style="color: #64748B; font-size: 14px;">If you haven't set a password yet, use "Forgot Password" on the sign-in page.</p>
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 30px 0;" />
                <p style="color: #94A3B8; font-size: 12px; text-align: center;">SkyYield — Powering the People's Network</p>
              </div>
            `,
          })
          console.log(`[Add User] Welcome email sent to ${email} via Resend`)
        } catch (emailErr: any) {
          console.error(`[Add User] Failed to send welcome email: ${emailErr.message}`)
        }
      }
    } else if (isExistingApprovedUser) {
      console.log(`[Add User] Skipped invite for existing approved user ${email}`)
    }

    // === SUPABASE USER CREATION ===
    const { data: existingUser } = await supabase
      .from('users')
      .select('*')
      .eq('clerk_id', clerkUser.id)
      .single()

    let supabaseUserId: string

    if (existingUser) {
      supabaseUserId = existingUser.id

      const existingRoles = existingUser.user_roles || []
      let newRoles = [...new Set([...existingRoles, ...partnerTypes])]
      if (grantAdminAccess && !newRoles.includes('admin')) {
        newRoles.push('admin')
      }

      // For existing users, keep their current portal_status (they've already signed in)
      // Only update roles and admin status
      await supabase
        .from('users')
        .update({
          user_roles: newRoles,
          is_admin: grantAdminAccess || existingUser.is_admin,
          is_approved: true,
          // Keep existing portal_status - don't change it
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingUser.id)
    } else {
      let userRoles = [...partnerTypes]
      if (grantAdminAccess && !userRoles.includes('admin')) {
        userRoles.push('admin')
      }

      // For NEW users: set is_approved=true (admin approved them) but portal_status='pending_approval'
      // The Clerk webhook will set portal_status='account_active' when they sign in for the first time
      // NOTE: portal_status is an ENUM with values: pending_approval, pending_form, account_active, deactivated
      const { data: newUser, error: userError } = await supabase
        .from('users')
        .insert({
          clerk_id: clerkUser.id,
          email: email.toLowerCase(),
          first_name: firstName || null,
          last_name: lastName || null,
          user_type: partnerTypes[0],
          user_roles: userRoles,
          is_admin: grantAdminAccess,
          is_approved: true,
          portal_status: 'pending_approval', // Admin-approved but hasn't signed in yet
        })
        .select()
        .single()

      if (userError) {
        console.error('[Add User] Failed to create user:', userError)
        return NextResponse.json({ error: 'Failed to create user record' }, { status: 500 })
      }

      supabaseUserId = newUser.id
    }

    // === CREATE PARTNER RECORDS ===
    const partnerRecords: { type: string; id: string; isNew: boolean }[] = []
    const partnerErrors: { type: string; error: string; code?: string; details?: string; hint?: string }[] = []

    for (const partnerType of partnerTypes) {
      const tableName = PARTNER_TABLES[partnerType]
      if (!tableName) continue

      // Check if partner record already exists
      // employees use 'email'; all others (contractors, location/referral/channel/relationship partners) use 'contact_email'
      const emailField = partnerType === 'employee' ? 'email' : 'contact_email'

      const { data: existingPartner } = await supabase
        .from(tableName)
        .select('id')
        .eq(emailField, email.toLowerCase())
        .single()

      if (existingPartner) {
        // Partner exists - link to user and continue
        partnerRecords.push({ type: partnerType, id: existingPartner.id, isNew: false })

        // CRITICAL: Link existing partner to user
        await linkPartnerToUser(supabaseUserId, partnerType, existingPartner.id)

        // Also update the partner record with user linkage
        await supabase
          .from(tableName)
          .update({
            clerk_user_id: clerkUser.id,
            user_id: supabaseUserId,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingPartner.id)

        console.log(`[Add User] Linked existing ${partnerType} ${existingPartner.id} to user ${supabaseUserId}`)
        continue
      }

      // Build partner data based on type
      const partnerData: Record<string, any> = {
        clerk_user_id: clerkUser.id,
        user_id: supabaseUserId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      // Type-specific fields (use effectiveFirstName/effectiveLastName for existing users)
      if (partnerType === 'employee') {
        // NOTE: employee_id is AUTO-GENERATED in DB - do NOT set it manually!
        partnerData.first_name = effectiveFirstName
        partnerData.last_name = effectiveLastName
        partnerData.email = email.toLowerCase()
        partnerData.status = 'active'
        partnerData.start_date = new Date().toISOString().split('T')[0]
        partnerData.employment_type = 'full_time'
        partnerData.department = grantAdminAccess ? 'Administration' : 'Operations'
        partnerData.job_title = grantAdminAccess ? 'Administrator' : 'Team Member'
        // Copy phone from existing user if available
        if (existingSupabaseUser?.phone) partnerData.phone = existingSupabaseUser.phone
      } else if (partnerType === 'contractor') {
        // contractors: legal_name (NOT NULL), contact_email (NOT NULL), contact_phone
        // NO 'email', 'phone', or 'status' columns!
        partnerData.contractor_id = generatePartnerId('contractor')
        partnerData.legal_name = fullName || email
        partnerData.contact_email = email.toLowerCase()
        partnerData.first_name = effectiveFirstName
        partnerData.last_name = effectiveLastName
        partnerData.pipeline_stage = 'active'
        if (existingSupabaseUser?.phone) partnerData.contact_phone = existingSupabaseUser.phone
      } else if (partnerType === 'location_partner') {
        // location_partners: company_legal_name (NOT NULL), contact_email (NOT NULL)
        // Uses contact_first_name/contact_last_name/contact_email/contact_phone (NOT email/phone)
        // Also has first_name/last_name as separate optional fields
        // NO 'status' column!
        partnerData.partner_id = generatePartnerId('location_partner')
        partnerData.company_legal_name = fullName || 'TBD'
        partnerData.contact_email = email.toLowerCase()
        partnerData.contact_first_name = effectiveFirstName
        partnerData.contact_last_name = effectiveLastName
        partnerData.first_name = effectiveFirstName
        partnerData.last_name = effectiveLastName
        partnerData.pipeline_stage = 'active'
        partnerData.initial_review_status = 'approved'
        if (existingSupabaseUser?.phone) partnerData.contact_phone = existingSupabaseUser.phone
      } else if (partnerType === 'investor') {
        // investors table DOES NOT EXIST — skip gracefully
        console.warn(`[Add User] Skipping investor — table does not exist`)
        partnerErrors.push({
          type: 'investor',
          error: 'investors table does not exist',
        })
        continue
      } else {
        // referral_partner, channel_partner, relationship_partner
        // All use: contact_name (NOT NULL), contact_email (NOT NULL), contact_phone
        // channel_partners and relationship_partners also require company_name (NOT NULL)
        partnerData.partner_id = generatePartnerId(partnerType)
        partnerData.contact_name = fullName
        partnerData.contact_email = email.toLowerCase()
        partnerData.first_name = effectiveFirstName
        partnerData.last_name = effectiveLastName
        partnerData.pipeline_stage = 'active'
        if (existingSupabaseUser?.phone) partnerData.contact_phone = existingSupabaseUser.phone
        // company_name is NOT NULL for channel_partners and relationship_partners
        if (partnerType === 'channel_partner' || partnerType === 'relationship_partner') {
          partnerData.company_name = fullName || 'TBD'
        }
      }

      // Insert partner record
      const { data: newPartner, error: partnerError } = await supabase
        .from(tableName)
        .insert(partnerData)
        .select()
        .single()

      if (partnerError) {
        // Log FULL error details including which columns failed
        console.error(`[Add User] ❌ Failed to create ${partnerType}:`, {
          error: partnerError.message,
          code: partnerError.code,
          details: partnerError.details,
          hint: partnerError.hint,
          table: tableName,
          attemptedColumns: Object.keys(partnerData),
          attemptedData: partnerData,
        })
        partnerErrors.push({
          type: partnerType,
          error: partnerError.message,
          code: partnerError.code,
          details: partnerError.details,
          hint: partnerError.hint,
        })
        // DO NOT continue silently - this is a critical error
        // The user role was added but the partner record failed to create
        // We should still continue to try other partner types, but make sure this is visible
        continue
      }

      partnerRecords.push({ type: partnerType, id: newPartner.id, isNew: true })

      // CRITICAL: Link new partner to user
      await linkPartnerToUser(supabaseUserId, partnerType, newPartner.id)

      console.log(`[Add User] Created ${partnerType} ${newPartner.id} and linked to user ${supabaseUserId}`)
    }

    // === ADMIN AUDIT LOG ===
    const auditAction = isExistingApprovedUser ? 'role_added' : 'user_created'
    const auditDescription = isExistingApprovedUser
      ? `Admin ${adminEmail} added ${partnerTypes.join(', ')} role(s) to existing user ${fullName} (${email})`
      : `Admin ${adminEmail} created user ${fullName} (${email}) as ${partnerTypes.join(', ')}${grantAdminAccess ? ' with admin access' : ''}`

    await logAdminAction({
      adminUserId,
      adminEmail,
      action: auditAction,
      entityType: 'user',
      entityId: supabaseUserId,
      entityName: fullName,
      description: auditDescription,
      newValues: {
        email: email.toLowerCase(),
        firstName,
        lastName,
        partnerTypes,
        grantAdminAccess,
        partnerRecords: partnerRecords.map(p => ({ type: p.type, id: p.id })),
      },
      metadata: {
        clerk_user_id: clerkUser.id,
        is_new_clerk_user: isNewClerkUser,
        user_already_existed: userAlreadyExisted,
        partner_errors: partnerErrors.length > 0 ? partnerErrors : undefined,
      },
    })

    // Also log to legacy format for backward compatibility
    await supabase.from('activity_log').insert({
      entity_type: partnerTypes[0],
      entity_id: partnerRecords[0]?.id || supabaseUserId,
      entity_name: fullName,
      user_id: adminUserId,
      user_email: adminEmail,
      action: 'user_added',
      action_category: 'admin',
      description: `User ${fullName} added as ${partnerTypes.join(', ')}`,
      metadata: {
        clerk_user_id: clerkUser.id,
        partner_types: partnerTypes,
        grant_admin_access: grantAdminAccess,
        is_new_clerk_user: isNewClerkUser,
        created_by_admin: adminEmail,
      },
    })

    // === SEND NOTIFICATIONS ===
    let notificationError: string | null = null

    if (sendInvite) {
      try {
        const { sendNotification } = await import('@/lib/notifications')

        const typeToPrefix: Record<string, string> = {
          'location_partner': 'LP',
          'referral_partner': 'RP',
          'channel_partner': 'CP',
          'contractor': 'CON',
          'relationship_partner': 'REL',
          'employee': 'EMP',
          'investor': 'INV'
        }

        for (const partnerRecord of partnerRecords) {
          const prefix = typeToPrefix[partnerRecord.type] || 'LP'
          const notificationKey = `${prefix}_USER_ADDED`

          await sendNotification(
            notificationKey,
            partnerRecord.type,
            partnerRecord.id,
            {
              first_name: firstName || '',
              last_name: lastName || '',
              full_name: fullName,
              email: email.toLowerCase(),
              partner_type: partnerRecord.type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
              portal_url: `https://skyyield.io/portals/${partnerRecord.type.replace('_partner', '').replace('_', '-')}`,
            },
            {
              recipientUserId: supabaseUserId,
            }
          )

          console.log(`[Add User] Sent ${notificationKey} notification for ${partnerRecord.type}`)
        }

        if (grantAdminAccess && partnerTypes.includes('employee')) {
          const employeeRecord = partnerRecords.find(p => p.type === 'employee')

          await sendNotification(
            'EMP_ADMIN_ACCESS',
            'employee',
            employeeRecord?.id || partnerRecords[0]?.id,
            {
              first_name: firstName || '',
              full_name: fullName,
              email: email.toLowerCase(),
              admin_portal_url: `https://skyyield.io/portals/admin`,
              employee_portal_url: `https://skyyield.io/portals/employee`,
            },
            {
              recipientUserId: supabaseUserId,
            }
          )

          console.log(`[Add User] Sent EMP_ADMIN_ACCESS notification`)
        }

      } catch (notifyError) {
        console.error('[Add User] Notification error:', notifyError)
        notificationError = notifyError instanceof Error ? notifyError.message : String(notifyError)
      }
    }

    // === SEND ONBOARDING FORM EMAIL ===
    // Skip onboarding form for existing approved users - they don't need to fill forms
    if (sendInvite && partnerRecords.length > 0 && !isExistingApprovedUser) {
      // Slug map for onboarding form URLs
      // Partners use hardcoded /apply/ routes; employee uses dynamic /forms/ route
      // DB form slugs (from `forms` table): employee-application, contractor-application,
      //   location-partner-application, referral-partner, etc.
      // /apply/ route names: location-partner, referral-partner, channel-partner, contractor, relationship-partner
      const partnerTypeToSlug: Record<string, string> = {
        location_partner: 'location-partner',
        referral_partner: 'referral-partner',
        channel_partner: 'channel-partner',
        relationship_partner: 'relationship-partner',
        contractor: 'contractor',
        employee: 'employee-application',
      }

      for (const partnerRecord of partnerRecords) {
        const slug = partnerTypeToSlug[partnerRecord.type]
        if (!slug) continue

        const tableName = PARTNER_TABLES[partnerRecord.type]
        if (!tableName) continue

        try {
          const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
          // Employee uses /forms/ (dynamic DB-driven route with ?partner= param)
          // All others use /apply/ (hardcoded routes with ?ref= param)
          const formUrl = partnerRecord.type === 'employee'
            ? `${baseUrl}/forms/${slug}?partner=${partnerRecord.id}`
            : `${baseUrl}/apply/${slug}?ref=${partnerRecord.id}`

          const { Resend } = await import('resend')
          const resend = new Resend(process.env.RESEND_API_KEY)

          const partnerTypeLabel = partnerRecord.type
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (l: string) => l.toUpperCase())

          await resend.emails.send({
            from: 'SkyYield <noreply@mail.skyyield.io>',
            to: email,
            subject: `Complete Your ${partnerTypeLabel} Onboarding — SkyYield`,
            html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <tr>
            <td style="background-color: #0A0F2C; padding: 40px; text-align: center;">
              <h1 style="color: #0EA5E9; margin: 0; font-size: 28px; font-weight: bold;">SkyYield</h1>
              <p style="color: #94A3B8; margin: 10px 0 0 0; font-size: 14px;">Data Offloading Solutions</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px;">
              <h2 style="color: #1A1F3A; margin: 0 0 20px 0; font-size: 22px;">
                Welcome, ${effectiveFirstName || 'Partner'}!
              </h2>
              <p style="color: #4B5563; line-height: 1.6; margin: 0 0 16px 0; font-size: 16px;">
                Your ${partnerTypeLabel} account has been created. To complete your onboarding and unlock full portal access, please fill out the short form below.
              </p>
              <p style="color: #4B5563; line-height: 1.6; margin: 0 0 24px 0; font-size: 16px;">
                This form collects the information we need to set up your partnership and get you started.
              </p>
              <table cellpadding="0" cellspacing="0" style="margin: 32px 0;">
                <tr>
                  <td align="center" style="background-color: #0EA5E9; border-radius: 8px;">
                    <a href="${formUrl}" style="display: inline-block; padding: 16px 32px; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 16px;">
                      Complete Onboarding Form
                    </a>
                  </td>
                </tr>
              </table>
              <p style="color: #64748B; font-size: 14px; line-height: 1.5; margin: 24px 0 0 0;">
                If the button doesn't work, copy and paste this link:<br>
                <a href="${formUrl}" style="color: #0EA5E9; word-break: break-all;">${formUrl}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 40px; background-color: #f8fafc; border-top: 1px solid #e2e8f0;">
              <p style="color: #64748B; font-size: 12px; margin: 0; text-align: center;">
                © ${new Date().getFullYear()} SkyYield. All rights reserved.<br>
                <a href="https://skyyield.io" style="color: #0EA5E9; text-decoration: none;">skyyield.io</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
          })

          console.log(`[Add User] Onboarding form email sent to ${email} for ${partnerRecord.type}`)

          await supabase
            .from(tableName)
            .update({
              form_sent_at: new Date().toISOString(),
              form_send_count: 1,
              updated_at: new Date().toISOString(),
            })
            .eq('id', partnerRecord.id)

          try {
            await supabase.from('email_log').insert({
              recipient_email: email,
              subject: `Complete Your ${partnerTypeLabel} Onboarding — SkyYield`,
              template_key: 'ONBOARDING_FORM_SENT',
              entity_type: partnerRecord.type,
              entity_id: partnerRecord.id,
              status: 'sent',
              sent_at: new Date().toISOString(),
              metadata: { form_url: formUrl, source: 'add_user' },
            })
          } catch (logError) {
            console.error('[Add User] Failed to log email:', logError)
          }

        } catch (formEmailErr: any) {
          console.error(`[Add User] Failed to send onboarding form email to ${email}:`, formEmailErr.message)
        }
      }
    }

    // Return response with detailed info
    let message: string
    const hasPartnerErrors = partnerErrors.length > 0
    const successfulPartnerCount = partnerRecords.filter(p => p.isNew).length

    if (isExistingApprovedUser) {
      const addedRoles = partnerTypes.filter((t: string) => !existingSupabaseUser.user_roles?.includes(t))
      message = addedRoles.length > 0
        ? `Added ${addedRoles.map((r: string) => r.replace(/_/g, ' ')).join(', ')} role(s) to existing user ${fullName}. They can now access the new portal(s).`
        : `User ${fullName} already has access to all requested portals.`
    } else if (userAlreadyExisted) {
      message = `User ${email} already existed — updated their roles and sent invitation`
    } else {
      message = `User ${fullName} created successfully`
    }

    // Append warning if there were partner record creation errors
    if (hasPartnerErrors) {
      const failedTypes = partnerErrors.map(e => e.type.replace(/_/g, ' ')).join(', ')
      message += ` ⚠️ WARNING: Failed to create ${failedTypes} record(s). Check logs for details.`
      console.error(`[Add User] ⚠️ Completed with ${partnerErrors.length} partner record failures:`, partnerErrors)
    }

    return NextResponse.json({
      success: !hasPartnerErrors || successfulPartnerCount > 0, // Partial success if some worked
      partial: hasPartnerErrors && successfulPartnerCount > 0,
      user_id: supabaseUserId,
      clerk_user_id: clerkUser.id,
      partner_records: partnerRecords,
      partner_errors: hasPartnerErrors ? partnerErrors : undefined,
      userAlreadyExisted,
      isExistingApprovedUser,
      existingUserRoles: isExistingApprovedUser ? existingSupabaseUser.user_roles : undefined,
      message,
      notification_error: notificationError,
    })

  } catch (error: any) {
    console.error('[Add User] Error:', error)
    return NextResponse.json({
      error: error.message || 'Failed to add user'
    }, { status: 500 })
  }
}
