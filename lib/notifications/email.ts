// lib/notifications/email.ts

import { Resend } from 'resend'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

interface EmailOptions {
  ctaText?: string
  ctaUrl?: string
  replyTo?: string
}

export async function sendEmail(
  to: string,
  subject: string,
  body: string,
  options?: EmailOptions
): Promise<{ sent: boolean; messageId?: string; error?: string }> {
  try {
    if (!resend) {
      console.warn('Resend not configured - RESEND_API_KEY missing')
      return { sent: false, error: 'Resend not configured' }
    }

    const html = buildEmailHtml(body, options?.ctaText, options?.ctaUrl)

    const { data, error } = await resend.emails.send({
      from: `${process.env.FROM_NAME || 'SkyYield'} <${process.env.FROM_EMAIL || 'noreply@mail.skyyield.io'}>`,
      to,
      subject,
      html,
      replyTo: options?.replyTo || process.env.REPLY_TO_EMAIL || undefined
    })

    if (error) {
      console.error('Resend error:', error)
      return { sent: false, error: error.message }
    }

    return { sent: true, messageId: data?.id }
  } catch (err: any) {
    console.error('Email send error:', err)
    return { sent: false, error: err.message }
  }
}

function buildEmailHtml(body: string, ctaText?: string, ctaUrl?: string): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SkyYield</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; background-color: #f5f5f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f5f5f5;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width: 600px; width: 100%;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #0F1629 0%, #1A1F3A 100%); padding: 30px; border-radius: 12px 12px 0 0;">
              <img src="${appUrl}/logo-white.png" alt="SkyYield" style="height: 40px; display: block;" onerror="this.style.display='none'">
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="background: #ffffff; padding: 40px 30px;">
              ${body.split('\n').filter(p => p.trim()).map(p => `<p style="margin: 0 0 16px 0; color: #333; font-size: 16px;">${p}</p>`).join('')}

              ${ctaText && ctaUrl ? `
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin-top: 24px;">
                  <tr>
                    <td style="background: linear-gradient(135deg, #0EA5E9 0%, #0284C7 100%); border-radius: 8px;">
                      <a href="${ctaUrl}" target="_blank" style="display: inline-block; padding: 14px 28px; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 16px;">${ctaText}</a>
                    </td>
                  </tr>
                </table>
              ` : ''}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background: #0F1629; padding: 30px; border-radius: 0 0 12px 12px; text-align: center;">
              <p style="margin: 0 0 8px 0; color: #94A3B8; font-size: 12px;">
                © ${new Date().getFullYear()} SkyYield. All rights reserved.
              </p>
              <p style="margin: 0; font-size: 12px;">
                <a href="${appUrl}/unsubscribe" style="color: #94A3B8; text-decoration: none;">Unsubscribe</a>
                <span style="color: #64748B; margin: 0 8px;">|</span>
                <a href="${appUrl}/preferences" style="color: #94A3B8; text-decoration: none;">Manage Preferences</a>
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
