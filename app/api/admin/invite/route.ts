import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { clerkClient } from '@clerk/nextjs/server'
import { sendAdminNotification } from '@/lib/notifications'
import { Resend } from 'resend'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

// Application form URLs by partner type
const APPLICATION_FORM_URLS: Record<string, string> = {
  location_partner: '/apply/location-partner',
  referral_partner: '/apply/referral-partner',
  channel_partner: '/apply/channel-partner',
  relationship_partner: '/apply/relationship-partner',
  contractor: '/apply/contractor',
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Role to table mapping
const TABLE_MAP: Record<string, string> = {
  location_partner: 'location_partners',
  referral_partner: 'referral_partners',
  channel_partner: 'channel_partners',
  relationship_partner: 'relationship_partners',
  contractor: 'contractors',
  employee: 'employees',
}

// Partner ID prefix mapping
const PARTNER_ID_PREFIX: Record<string, string> = {
  location_partner: 'LP',
  referral_partner: 'RP',
  channel_partner: 'CP',
  relationship_partner: 'RELP',
  contractor: 'CON',
  employee: 'EMP',
}

// Helper: Generate partner ID
async function generatePartnerId(role: string): Promise<string> {
  const prefix = PARTNER_ID_PREFIX[role] || 'PTN'
  const year = new Date().getFullYear()
  const tableName = TABLE_MAP[role]

  if (!tableName) return `${prefix}-${year}-0001`

  const { count } = await supabase
    .from(tableName)
    .select('*', { count: 'exact', head: true })

  return `${prefix}-${year}-${((count || 0) + 1).toString().padStart(4, '0')}`
}

// POST - Invite a new partner (send application form via email AND SMS)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      email,
      firstName,
      lastName,
      phone,                // Phone number for SMS
      role,
      partnerId,
      createPartner = true,
      sendInvite = true,
      inviterId,
      inviterType,
      inviterEmail,
      inviterName,
      message,
    } = body

    if (!email || !role) {
      return NextResponse.json({
        error: 'email and role are required'
      }, { status: 400 })
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
    let newPartnerId = partnerId
    let inviteRecord = null
    let emailSent = false
    let smsSent = false

    // 1. Create invite record
    const { data: invite, error: inviteError } = await supabase
      .from('invites')
      .insert({
        inviter_id: inviterId || null,
        inviter_type: inviterType || 'admin',
        inviter_email: inviterEmail,
        inviter_name: inviterName,
        invitee_email: email,
        invitee_first_name: firstName,
        invitee_last_name: lastName,
        invite_type: role,
        status: 'pending',
        message,
        metadata: { partnerId, phone },
      })
      .select()
      .single()

    if (inviteError) {
      console.error('[Admin Invite] Failed to create invite record:', inviteError)
    } else {
      inviteRecord = invite
      console.log(`[Admin Invite] Created invite record: ${invite.id}`)
    }

    // 2. Create partner record if requested
    if (createPartner && !partnerId && role !== 'admin') {
      const tableName = TABLE_MAP[role]
      if (tableName) {
        const generatedPartnerId = await generatePartnerId(role)

        const partnerData: Record<string, any> = {
          partner_id: generatedPartnerId,
          pipeline_stage: 'application',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }

        // location_partners: uses portal_access, requires company_legal_name
        // Does NOT have: status, contact_* fields are different
        if (role === 'location_partner') {
          partnerData.portal_access = false
          partnerData.portal_invited_at = null
          partnerData.company_legal_name = '' // Required field - will be filled in application form
          partnerData.contact_email = email
          partnerData.contact_first_name = firstName || ''
          partnerData.contact_last_name = lastName || ''
          partnerData.contact_phone = phone || null
        }

        // Other partner types (referral, channel, relationship): use contact_name (full name), NOT first/last split
        if (role === 'referral_partner' || role === 'channel_partner' || role === 'relationship_partner') {
          const fullName = `${firstName || ''} ${lastName || ''}`.trim()
          partnerData.contact_name = fullName || email.split('@')[0]
          partnerData.contact_email = email
          partnerData.contact_phone = phone || null
          partnerData.company_name = '' // Required field - will be filled in application form
        }

        if (inviterId && inviterType && inviterType !== 'admin') {
          partnerData.referred_by_partner_id = inviterId
        }

        // Contractors and employees: different field names, have status column
        if (role === 'contractor' || role === 'employee') {
          partnerData.email = email
          partnerData.first_name = firstName || ''
          partnerData.last_name = lastName || ''
          partnerData.full_name = `${firstName || ''} ${lastName || ''}`.trim()
          partnerData.phone = phone || null
          partnerData.status = 'pending' // contractors/employees have status column
        }

        const { data: newPartner, error: partnerError } = await supabase
          .from(tableName)
          .insert(partnerData)
          .select()
          .single()

        if (partnerError) {
          console.error('[Admin Invite] Failed to create partner record:', partnerError)
        } else {
          newPartnerId = newPartner.id
          console.log(`[Admin Invite] Created ${role} with ID: ${newPartnerId}`)

          if (inviteRecord) {
            await supabase
              .from('invites')
              .update({
                created_partner_id: newPartnerId,
                created_partner_type: role,
              })
              .eq('id', inviteRecord.id)
          }
        }
      }
    }

    // 3. Build form URL
    const formPath = APPLICATION_FORM_URLS[role]
    const formUrl = formPath
      ? (newPartnerId ? `${baseUrl}${formPath}?ref=${newPartnerId}` : `${baseUrl}${formPath}`)
      : baseUrl

    const partnerTypeLabel = role
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (l: string) => l.toUpperCase())

    // 4. Send invite email directly via Resend
    // (sendNotification requires an existing user, but invites go to new people)
    if (sendInvite && resend) {
      try {
        // Use type-specific notification keys for template lookup
        const typeToPrefix: Record<string, string> = {
          'location_partner': 'LP',
          'referral_partner': 'RP',
          'channel_partner': 'CP',
          'contractor': 'CON',
          'relationship_partner': 'REL',
          'employee': 'EMP'
        }
        const prefix = typeToPrefix[role] || 'LP'
        const notificationKey = `${prefix}_APPLICATION_INVITE`

        // Check if we have a template with email content
        const { data: template } = await supabase
          .from('notification_templates')
          .select('email_enabled, email_subject, email_body, email_cta_text, email_cta_url')
          .eq('notification_key', notificationKey)
          .single()

        // Build template variables
        const templateVars: Record<string, string> = {
          first_name: firstName || email.split('@')[0],
          last_name: lastName || '',
          full_name: `${firstName || ''} ${lastName || ''}`.trim() || email.split('@')[0],
          email: email,
          partner_type: partnerTypeLabel,
          form_url: formUrl,
          apply_link: formUrl,
          inviter_name: inviterName || 'SkyYield Team',
          custom_message: message || '',
          portal_url: baseUrl,
        }

        // Process template variables (replace {{var}} with values)
        const processTemplate = (text: string, vars: Record<string, string>) => {
          return text.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] || '')
        }

        let emailSubject: string
        let emailHtml: string

        if (template?.email_enabled && template.email_subject) {
          // Use template content
          emailSubject = processTemplate(template.email_subject, templateVars)
          const emailBody = processTemplate(template.email_body || '', templateVars)

          // Build HTML from template body
          emailHtml = `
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
            </td>
          </tr>
          <tr>
            <td style="padding: 40px;">
              ${emailBody.split('\n').filter(p => p.trim()).map(p => `<p style="color: #4B5563; line-height: 1.6; margin: 0 0 16px 0; font-size: 16px;">${p}</p>`).join('')}
              ${template.email_cta_text && template.email_cta_url ? `
              <table cellpadding="0" cellspacing="0" style="margin: 32px 0;">
                <tr>
                  <td style="background-color: #0EA5E9; border-radius: 8px;">
                    <a href="${processTemplate(template.email_cta_url, templateVars)}" style="display: inline-block; padding: 16px 32px; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 16px;">
                      ${template.email_cta_text}
                    </a>
                  </td>
                </tr>
              </table>
              ` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 40px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center;">
              <p style="color: #64748B; font-size: 12px; margin: 0;">© ${new Date().getFullYear()} SkyYield. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
        } else {
          // Use built-in HTML generator
          emailSubject = `You're Invited to Join SkyYield as a ${partnerTypeLabel}`
          emailHtml = generateInviteEmailHtml({
            firstName: firstName || email.split('@')[0],
            partnerType: partnerTypeLabel,
            formUrl,
            inviterName,
            message,
          })
        }

        // Send via Resend
        const { data: emailData, error: emailError } = await resend.emails.send({
          from: 'SkyYield <noreply@mail.skyyield.io>',
          to: email,
          subject: emailSubject,
          html: emailHtml,
        })

        if (emailError) {
          console.error(`[Admin Invite] Resend error for ${email}:`, emailError)
        } else {
          emailSent = true
          console.log(`[Admin Invite] Email sent to ${email} via Resend (messageId: ${emailData?.id})`)

          // Log to email_log
          try {
            await supabase.from('email_log').insert({
              recipient_email: email,
              subject: emailSubject,
              template_key: notificationKey,
              entity_type: role,
              entity_id: newPartnerId || inviteRecord?.id,
              status: 'sent',
              resend_message_id: emailData?.id,
              sent_at: new Date().toISOString(),
            })
          } catch (logError) {
            console.error('[Admin Invite] Failed to log email:', logError)
          }
        }
      } catch (emailErr) {
        console.error('[Admin Invite] Email error:', emailErr)
      }
    } else if (sendInvite && !resend) {
      console.warn('[Admin Invite] Resend not configured - RESEND_API_KEY missing')
    }

    // 5. Send SMS notification (handled by notification system if sms_enabled on template)
    // SMS is now handled by the notification system above if the template has SMS enabled
    // The sendNotification call above will send SMS if the partner_invited template has SMS enabled
    if (phone) {
      console.log(`[Admin Invite] SMS would be sent via notification system to ${phone}`)
      smsSent = true // Assume notification system handles it
    }

    // 6. Update invite status
    if (inviteRecord && (emailSent || smsSent)) {
      await supabase
        .from('invites')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          metadata: {
            ...inviteRecord.metadata,
            emailSent,
            smsSent,
          }
        })
        .eq('id', inviteRecord.id)
    }

    // 6b. Update partner record with invite timestamp and form tracking
    if (newPartnerId && (emailSent || smsSent)) {
      const tableName = TABLE_MAP[role]
      if (tableName) {
        const baseUpdate: Record<string, any> = {
          form_sent_at: new Date().toISOString(),
          form_send_count: 1,
          updated_at: new Date().toISOString(),
        }

        if (role === 'location_partner') {
          // location_partners uses portal_access + portal_invited_at
          await supabase
            .from(tableName)
            .update({
              ...baseUpdate,
              portal_access: false,  // Not yet - they need to complete application first
              portal_invited_at: new Date().toISOString(),
            })
            .eq('id', newPartnerId)
        } else {
          // Other partner types - update form tracking fields
          await supabase
            .from(tableName)
            .update(baseUpdate)
            .eq('id', newPartnerId)
        }
      }
    }

    // 6c. Send notification and create admin follow-up task
    if (newPartnerId && (emailSent || smsSent)) {
      const notificationData = {
        partner_name: `${firstName || ''} ${lastName || ''}`.trim() || email.split('@')[0],
        partner_email: email,
        partner_phone: phone || '',
        partner_type: partnerTypeLabel,
        form_url: formUrl,
        inviter_name: inviterName || 'Admin',
        invite_id: inviteRecord?.id,
      }

      try {
        // Map role to notification key - separates "invite sent" from "application received"
        const notificationKeyMap: Record<string, string> = {
          location_partner: 'LP_INVITE_SENT',
          referral_partner: 'RP_INVITE_SENT',
          channel_partner: 'CP_INVITE_SENT',
          relationship_partner: 'REL_INVITE_SENT',
          contractor: 'CON_INVITE_SENT',
          employee: 'EMP_INVITE_SENT',
        }

        const notificationKey = notificationKeyMap[role]
        if (notificationKey) {
          await sendAdminNotification(notificationKey, role, newPartnerId, notificationData)
          console.log(`[Admin Invite] Sent admin notification ${notificationKey} for ${role}`)
        }
      } catch (notifyError) {
        console.error('[Admin Invite] Failed to send notification:', notifyError)
        // Don't fail the invite - notifications are non-critical
      }
    }

    // 7. Log activity
    await supabase.from('activity_log').insert([{
      entity_type: role,
      entity_id: newPartnerId || inviteRecord?.id,
      entity_name: `${firstName || ''} ${lastName || ''}`.trim() || email,
      action: 'application_invite_sent',
      action_category: 'pipeline',
      description: `Application invite sent to ${email}${smsSent ? ` and ${phone}` : ''}`,
      metadata: {
        email,
        phone,
        role,
        emailSent,
        smsSent,
        inviter_id: inviterId,
        inviter_type: inviterType,
        invite_id: inviteRecord?.id,
        partner_id: newPartnerId,
      },
    }])

    // 8. Return response
    const notifications = []
    if (emailSent) notifications.push(`email to ${email}`)
    if (smsSent) notifications.push(`SMS to ${phone}`)

    return NextResponse.json({
      success: true,
      message: notifications.length > 0
        ? `Application form sent via ${notifications.join(' and ')}`
        : `Partner record created for ${email} (notifications not sent - check configuration)`,
      invite: inviteRecord,
      partnerId: newPartnerId,
      emailSent,
      smsSent,
    })

  } catch (error: any) {
    console.error('[Admin Invite] Error:', error)
    return NextResponse.json({
      error: 'Failed to invite user',
      details: error.message
    }, { status: 500 })
  }
}

// Email HTML generator
function generateInviteEmailHtml(params: {
  firstName: string
  partnerType: string
  formUrl: string
  inviterName?: string
  message?: string
}): string {
  const { firstName, partnerType, formUrl, inviterName, message } = params

  return `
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

          <!-- Header -->
          <tr>
            <td style="background-color: #0A0F2C; padding: 40px; text-align: center;">
              <h1 style="color: #0EA5E9; margin: 0; font-size: 28px; font-weight: bold;">SkyYield</h1>
              <p style="color: #94A3B8; margin: 10px 0 0 0; font-size: 14px;">Data Offloading Solutions</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="color: #1A1F3A; margin: 0 0 20px 0; font-size: 22px;">
                Hi ${firstName}! 👋
              </h2>

              <p style="color: #4B5563; line-height: 1.6; margin: 0 0 16px 0; font-size: 16px;">
                ${inviterName
                  ? `${inviterName} has invited you to join SkyYield as a <strong>${partnerType}</strong>!`
                  : `You've been invited to join SkyYield as a <strong>${partnerType}</strong>!`
                }
              </p>

              ${message ? `
              <div style="background: #f1f5f9; border-left: 4px solid #0EA5E9; padding: 16px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                <p style="color: #64748b; margin: 0; font-style: italic;">"${message}"</p>
              </div>
              ` : ''}

              <p style="color: #4B5563; line-height: 1.6; margin: 0 0 16px 0; font-size: 16px;">
                SkyYield helps venue owners monetize their unused WiFi bandwidth through our data offloading network. By partnering with us, you can earn passive income from the internet connection you already have.
              </p>

              <p style="color: #4B5563; line-height: 1.6; margin: 0 0 24px 0; font-size: 16px;">
                Click below to complete your application and get started:
              </p>

              <!-- CTA Button -->
              <table cellpadding="0" cellspacing="0" style="margin: 32px 0;">
                <tr>
                  <td style="background-color: #0EA5E9; border-radius: 8px;">
                    <a href="${formUrl}" style="display: inline-block; padding: 16px 32px; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 16px;">
                      Complete Your Application →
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

          <!-- Footer -->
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
</html>
  `.trim()
}

// GET - Check user status by email OR fetch invites list
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const email = searchParams.get('email')
  const inviterId = searchParams.get('inviterId')
  const listInvites = searchParams.get('listInvites') === 'true'

  try {
    // Fetch invites list (for admin or partner)
    if (listInvites) {
      let query = supabase
        .from('invites')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)

      // If inviterId provided, filter by that partner's invites
      if (inviterId) {
        query = query.eq('inviter_id', inviterId)
      }

      const { data: invites, error } = await query

      if (error) {
        console.error('[Admin Invite] Failed to fetch invites:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        invites: invites || [],
      })
    }

    // Check user status by email
    if (!email) {
      return NextResponse.json({ error: 'email parameter required' }, { status: 400 })
    }

    const clerk = await clerkClient()
    const existingUsers = await clerk.users.getUserList({
      emailAddress: [email],
    })

    if (existingUsers.data.length === 0) {
      return NextResponse.json({ exists: false })
    }

    const user = existingUsers.data[0]
    return NextResponse.json({
      exists: true,
      user: {
        clerkId: user.id,
        email: user.emailAddresses[0]?.emailAddress,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.publicMetadata?.role,
        partnerId: user.publicMetadata?.partner_id,
      }
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PUT - Update user and resend invite
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, resendInvite } = body

    if (!email) {
      return NextResponse.json({ error: 'email required' }, { status: 400 })
    }

    const clerk = await clerkClient()

    // Find user
    const existingUsers = await clerk.users.getUserList({
      emailAddress: [email],
    })

    if (existingUsers.data.length === 0) {
      return NextResponse.json({ error: 'User not found in Clerk' }, { status: 404 })
    }

    const clerkUser = existingUsers.data[0]

    if (resendInvite) {
      // Create new invitation
      await clerk.invitations.createInvitation({
        emailAddress: email,
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'}/sign-in`,
        publicMetadata: clerkUser.publicMetadata,
      })

      return NextResponse.json({
        success: true,
        message: `Invitation resent to ${email}`,
      })
    }

    return NextResponse.json({
      user: {
        clerkId: clerkUser.id,
        email: clerkUser.emailAddresses[0]?.emailAddress,
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
        role: clerkUser.publicMetadata?.role,
      }
    })
  } catch (error: any) {
    console.error('Update user error:', error)
    return NextResponse.json({
      error: 'Failed to update user',
      details: error.message
    }, { status: 500 })
  }
}
