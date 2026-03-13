import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

// Table mapping
const TABLE_MAP: Record<string, string> = {
  location_partner: 'location_partners',
  referral_partner: 'referral_partners',
  channel_partner: 'channel_partners',
  relationship_partner: 'relationship_partners',
  contractor: 'contractors',
  employee: 'employees',
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    const body = await request.json()
    const { form_id, partner_id, partner_type, email, partner_name, is_reminder = false } = body

    if (!form_id || !partner_id || !partner_type || !email) {
      return NextResponse.json(
        { error: 'Missing required fields: form_id, partner_id, partner_type, email' },
        { status: 400 }
      )
    }

    const table = TABLE_MAP[partner_type]
    if (!table) {
      return NextResponse.json({ error: 'Invalid partner type' }, { status: 400 })
    }

    // Get form details
    const { data: form, error: formError } = await supabase
      .from('forms')
      .select('id, name, slug, form_type')
      .eq('id', form_id)
      .single()

    if (formError || !form) {
      return NextResponse.json({ error: 'Form not found' }, { status: 404 })
    }

    // Generate form URL
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
    const formUrl = `${baseUrl}/forms/${form.slug}?partner=${partner_id}`

    // Get current partner record to check existing counts
    const { data: partnerRecord } = await supabase
      .from(table)
      .select('form_send_count, form_reminder_count')
      .eq('id', partner_id)
      .single()

    const currentSendCount = partnerRecord?.form_send_count || 0
    const currentReminderCount = partnerRecord?.form_reminder_count || 0

    let emailSent = false
    let resendMessageId = ''

    // Send email via Resend if configured
    if (resend) {
      try {
        // Build notification key based on partner type and whether it's a reminder
        const typePrefix: Record<string, string> = {
          location_partner: 'LP',
          referral_partner: 'RP',
          channel_partner: 'CP',
          relationship_partner: 'REL',
          contractor: 'CON',
          employee: 'EMP',
        }
        const prefix = typePrefix[partner_type] || 'LP'
        const notificationKey = is_reminder
          ? `${prefix}_FORM_REMINDER`
          : `${prefix}_FORM_SENT`

        // Try to get email template
        const { data: template } = await supabase
          .from('notification_templates')
          .select('email_enabled, email_subject, email_body, email_cta_text, email_cta_url')
          .eq('notification_key', notificationKey)
          .single()

        // Template variables
        const firstName = partner_name?.split(' ')[0] || email.split('@')[0]
        const partnerTypeLabel = partner_type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())

        const templateVars: Record<string, string> = {
          first_name: firstName,
          full_name: partner_name || firstName,
          email,
          form_name: form.name,
          form_url: formUrl,
          partner_type: partnerTypeLabel,
          portal_url: baseUrl,
        }

        const processTemplate = (text: string, vars: Record<string, string>) => {
          return text.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] || '')
        }

        let emailSubject: string
        let emailHtml: string

        if (template?.email_enabled && template.email_subject) {
          // Use template
          emailSubject = processTemplate(template.email_subject, templateVars)
          const emailBody = processTemplate(template.email_body || '', templateVars)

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
          // Fallback email
          emailSubject = is_reminder
            ? `Reminder: Please complete your ${form.name}`
            : `Action Required: ${form.name}`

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
              <p style="color: #94A3B8; margin: 10px 0 0 0; font-size: 14px;">Data Offloading Solutions</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px;">
              <h2 style="color: #1A1F3A; margin: 0 0 20px 0; font-size: 22px;">
                Hi ${firstName}! 👋
              </h2>
              <p style="color: #4B5563; line-height: 1.6; margin: 0 0 16px 0; font-size: 16px;">
                ${is_reminder
                  ? `This is a friendly reminder to complete your <strong>${form.name}</strong>.`
                  : `We need you to complete the <strong>${form.name}</strong> to continue with your ${partnerTypeLabel} application.`
                }
              </p>
              <p style="color: #4B5563; line-height: 1.6; margin: 0 0 24px 0; font-size: 16px;">
                Click below to access the form:
              </p>
              <table cellpadding="0" cellspacing="0" style="margin: 32px 0;">
                <tr>
                  <td style="background-color: #0EA5E9; border-radius: 8px;">
                    <a href="${formUrl}" style="display: inline-block; padding: 16px 32px; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 16px;">
                      Complete Form →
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
</html>`
        }

        // Send via Resend
        const { data: emailData, error: emailError } = await resend.emails.send({
          from: 'SkyYield <noreply@mail.skyyield.io>',
          to: email,
          subject: emailSubject,
          html: emailHtml,
        })

        if (emailError) {
          console.error(`[Form Send] Resend error for ${email}:`, emailError)
        } else {
          emailSent = true
          resendMessageId = emailData?.id || ''
          console.log(`[Form Send] Email sent to ${email} via Resend (messageId: ${resendMessageId})`)

          // Log to email_log
          try {
            await supabase.from('email_log').insert({
              recipient_email: email,
              subject: emailSubject,
              template_key: is_reminder ? 'FORM_REMINDER' : 'FORM_SENT',
              entity_type: partner_type,
              entity_id: partner_id,
              status: 'sent',
              resend_message_id: resendMessageId,
              sent_at: new Date().toISOString(),
              metadata: { form_id, form_name: form.name },
            })
          } catch (logError) {
            console.error('[Form Send] Failed to log email:', logError)
          }
        }
      } catch (emailErr) {
        console.error('[Form Send] Email error:', emailErr)
      }
    } else {
      console.warn('[Form Send] Resend not configured - RESEND_API_KEY missing')
    }

    // Update partner record with form tracking fields
    const updateData: Record<string, any> = {
      form_sent_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    if (is_reminder) {
      // Increment reminder count
      updateData.form_reminder_count = currentReminderCount + 1
    } else {
      // Increment send count
      updateData.form_send_count = currentSendCount + 1
    }

    const { error: updateError } = await supabase
      .from(table)
      .update(updateData)
      .eq('id', partner_id)

    if (updateError) {
      console.error('[Form Send] Failed to update partner record:', updateError)
    }

    // Log activity
    await supabase.from('activity_log').insert([{
      entity_type: partner_type,
      entity_id: partner_id,
      entity_name: partner_name || email,
      user_id: userId,
      action: is_reminder ? 'form_reminder_sent' : 'form_sent',
      action_category: 'forms',
      description: is_reminder
        ? `Form reminder #${currentReminderCount + 1} sent to ${email}`
        : `${form.name} form sent to ${email}`,
      metadata: {
        form_id,
        form_name: form.name,
        form_url: formUrl,
        email_sent: emailSent,
        resend_message_id: resendMessageId,
        send_count: is_reminder ? currentSendCount : currentSendCount + 1,
        reminder_count: is_reminder ? currentReminderCount + 1 : currentReminderCount,
      }
    }])

    return NextResponse.json({
      success: true,
      message: emailSent
        ? `Form ${is_reminder ? 'reminder' : ''} sent to ${email}`
        : `Form link generated for ${email} (email not sent - check configuration)`,
      email_sent: emailSent,
      form_url: formUrl,
      form_name: form.name,
      send_count: is_reminder ? currentSendCount : currentSendCount + 1,
      reminder_count: is_reminder ? currentReminderCount + 1 : currentReminderCount,
    })

  } catch (error) {
    console.error('Form send error:', error)
    return NextResponse.json(
      { error: 'Failed to send form' },
      { status: 500 }
    )
  }
}
