// =============================================================================
// lib/alerts.ts
// Alert System - Send notifications via Email (Resend) and SMS (Twilio)
// =============================================================================

import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// =============================================================================
// TYPES
// =============================================================================

export interface AlertContext {
  [key: string]: string | number | boolean | undefined
}

export interface AlertRecipient {
  type: 'admin' | 'partner'
  id?: string
  email?: string
  phone?: string
  name?: string
}

export interface AlertResult {
  success: boolean
  channel: 'email' | 'sms'
  recipient: string
  externalId?: string
  error?: string
}

export interface AlertSetting {
  id: string
  alert_type: string
  display_name: string
  description: string
  category: string
  enabled: boolean
  channel: 'email' | 'sms' | 'both'
  recipients: 'admin' | 'partner' | 'both'
  admin_emails: string[]
  admin_phones: string[]
  email_subject_template: string
  email_body_template: string
  sms_template: string
  available_variables: string[]
  rate_limit_minutes: number
  last_triggered_at: string | null
}

// =============================================================================
// TEMPLATE PROCESSING
// =============================================================================

/**
 * Replace template variables with actual values
 * Supports {{variable_name}} syntax
 */
export function processTemplate(template: string, context: AlertContext): string {
  if (!template) return ''

  return template.replace(/\{\{(\w+)\}\}/g, (match, variable) => {
    const value = context[variable]
    if (value === undefined || value === null) {
      return match // Keep original if variable not found
    }
    return String(value)
  })
}

/**
 * Extract variable names from a template
 */
export function extractTemplateVariables(template: string): string[] {
  const matches = template.match(/\{\{(\w+)\}\}/g) || []
  return [...new Set(matches.map(m => m.replace(/\{\{|\}\}/g, '')))]
}

/**
 * Preview a template with sample context
 */
export function previewTemplate(template: string, context: AlertContext): string {
  return processTemplate(template, context)
}

// =============================================================================
// EMAIL SENDING (RESEND)
// =============================================================================

interface ResendEmailParams {
  to: string | string[]
  subject: string
  html?: string
  text?: string
  from?: string
}

async function sendEmailViaResend(params: ResendEmailParams): Promise<{ success: boolean; id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    console.error('RESEND_API_KEY not configured')
    return { success: false, error: 'Email service not configured' }
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: params.from || process.env.RESEND_FROM_EMAIL || 'SkyYield <noreply@mail.skyyield.io>',
        to: Array.isArray(params.to) ? params.to : [params.to],
        subject: params.subject,
        html: params.html || params.text?.replace(/\n/g, '<br>'),
        text: params.text,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      console.error('Resend API error:', data)
      return { success: false, error: data.message || 'Failed to send email' }
    }

    return { success: true, id: data.id }
  } catch (error) {
    console.error('Email send error:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
  }
}

// =============================================================================
// SMS SENDING (TWILIO)
// =============================================================================

interface TwilioSmsParams {
  to: string
  body: string
  from?: string
}

async function sendSmsViaTwilio(params: TwilioSmsParams): Promise<{ success: boolean; sid?: string; error?: string }> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = params.from || process.env.TWILIO_PHONE_NUMBER

  if (!accountSid || !authToken || !fromNumber) {
    console.error('Twilio not configured')
    return { success: false, error: 'SMS service not configured' }
  }

  try {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64')

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: params.to,
        From: fromNumber,
        Body: params.body,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      console.error('Twilio API error:', data)
      return { success: false, error: data.message || 'Failed to send SMS' }
    }

    return { success: true, sid: data.sid }
  } catch (error) {
    console.error('SMS send error:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
  }
}

// =============================================================================
// ALERT LOGGING
// =============================================================================

async function logAlert(params: {
  alertSettingId?: string
  alertType: string
  recipientType: 'admin' | 'partner'
  recipientId?: string
  recipientEmail?: string
  recipientPhone?: string
  recipientName?: string
  channel: 'email' | 'sms'
  status: 'pending' | 'sent' | 'delivered' | 'failed'
  subject?: string
  body?: string
  externalId?: string
  errorMessage?: string
  contextData?: AlertContext
}): Promise<void> {
  try {
    await supabase.from('alert_logs').insert({
      alert_setting_id: params.alertSettingId,
      alert_type: params.alertType,
      recipient_type: params.recipientType,
      recipient_id: params.recipientId,
      recipient_email: params.recipientEmail,
      recipient_phone: params.recipientPhone,
      recipient_name: params.recipientName,
      channel: params.channel,
      status: params.status,
      subject: params.subject,
      body: params.body,
      external_id: params.externalId,
      error_message: params.errorMessage,
      context_data: params.contextData || {},
      sent_at: params.status === 'sent' ? new Date().toISOString() : null,
      failed_at: params.status === 'failed' ? new Date().toISOString() : null,
    })
  } catch (error) {
    console.error('Failed to log alert:', error)
  }
}

// =============================================================================
// MAIN ALERT TRIGGER FUNCTION
// =============================================================================

/**
 * Trigger an alert by type
 * This is the main function to call from other parts of the application
 */
export async function triggerAlert(
  alertType: string,
  context: AlertContext,
  partnerRecipient?: AlertRecipient
): Promise<AlertResult[]> {
  const results: AlertResult[] = []

  try {
    // Get alert settings
    const { data: settings, error } = await supabase
      .from('alert_settings')
      .select('*')
      .eq('alert_type', alertType)
      .single()

    if (error || !settings) {
      console.log(`Alert type "${alertType}" not found or error:`, error)
      return results
    }

    // Check if enabled
    if (!settings.enabled) {
      console.log(`Alert "${alertType}" is disabled`)
      return results
    }

    // Check rate limit
    if (settings.rate_limit_minutes > 0 && settings.last_triggered_at) {
      const lastTriggered = new Date(settings.last_triggered_at)
      const minsSinceLastTrigger = (Date.now() - lastTriggered.getTime()) / 60000
      if (minsSinceLastTrigger < settings.rate_limit_minutes) {
        console.log(`Alert "${alertType}" rate limited (${minsSinceLastTrigger.toFixed(1)} mins < ${settings.rate_limit_minutes} mins)`)
        return results
      }
    }

    // Add date to context if not present
    const fullContext: AlertContext = {
      date: new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      ...context,
    }

    // Determine recipients
    const shouldSendToAdmin = settings.recipients === 'admin' || settings.recipients === 'both'
    const shouldSendToPartner = (settings.recipients === 'partner' || settings.recipients === 'both') && partnerRecipient

    // Process templates
    const emailSubject = processTemplate(settings.email_subject_template || '', fullContext)
    const emailBody = processTemplate(settings.email_body_template || '', fullContext)
    const smsBody = processTemplate(settings.sms_template || '', fullContext)

    // Send to admin(s)
    if (shouldSendToAdmin) {
      const shouldEmail = settings.channel === 'email' || settings.channel === 'both'
      const shouldSms = settings.channel === 'sms' || settings.channel === 'both'

      // Send emails to admin
      if (shouldEmail && settings.admin_emails?.length > 0) {
        for (const email of settings.admin_emails) {
          const result = await sendEmailViaResend({
            to: email,
            subject: emailSubject,
            text: emailBody,
          })

          await logAlert({
            alertSettingId: settings.id,
            alertType,
            recipientType: 'admin',
            recipientEmail: email,
            channel: 'email',
            status: result.success ? 'sent' : 'failed',
            subject: emailSubject,
            body: emailBody,
            externalId: result.id,
            errorMessage: result.error,
            contextData: fullContext,
          })

          results.push({
            success: result.success,
            channel: 'email',
            recipient: email,
            externalId: result.id,
            error: result.error,
          })
        }
      }

      // Send SMS to admin
      if (shouldSms && settings.admin_phones?.length > 0) {
        for (const phone of settings.admin_phones) {
          const result = await sendSmsViaTwilio({
            to: phone,
            body: smsBody,
          })

          await logAlert({
            alertSettingId: settings.id,
            alertType,
            recipientType: 'admin',
            recipientPhone: phone,
            channel: 'sms',
            status: result.success ? 'sent' : 'failed',
            body: smsBody,
            externalId: result.sid,
            errorMessage: result.error,
            contextData: fullContext,
          })

          results.push({
            success: result.success,
            channel: 'sms',
            recipient: phone,
            externalId: result.sid,
            error: result.error,
          })
        }
      }
    }

    // Send to partner
    if (shouldSendToPartner && partnerRecipient) {
      const shouldEmail = settings.channel === 'email' || settings.channel === 'both'
      const shouldSms = settings.channel === 'sms' || settings.channel === 'both'

      // Send email to partner
      if (shouldEmail && partnerRecipient.email) {
        const result = await sendEmailViaResend({
          to: partnerRecipient.email,
          subject: emailSubject,
          text: emailBody,
        })

        await logAlert({
          alertSettingId: settings.id,
          alertType,
          recipientType: 'partner',
          recipientId: partnerRecipient.id,
          recipientEmail: partnerRecipient.email,
          recipientName: partnerRecipient.name,
          channel: 'email',
          status: result.success ? 'sent' : 'failed',
          subject: emailSubject,
          body: emailBody,
          externalId: result.id,
          errorMessage: result.error,
          contextData: fullContext,
        })

        results.push({
          success: result.success,
          channel: 'email',
          recipient: partnerRecipient.email,
          externalId: result.id,
          error: result.error,
        })
      }

      // Send SMS to partner
      if (shouldSms && partnerRecipient.phone) {
        const result = await sendSmsViaTwilio({
          to: partnerRecipient.phone,
          body: smsBody,
        })

        await logAlert({
          alertSettingId: settings.id,
          alertType,
          recipientType: 'partner',
          recipientId: partnerRecipient.id,
          recipientPhone: partnerRecipient.phone,
          recipientName: partnerRecipient.name,
          channel: 'sms',
          status: result.success ? 'sent' : 'failed',
          body: smsBody,
          externalId: result.sid,
          errorMessage: result.error,
          contextData: fullContext,
        })

        results.push({
          success: result.success,
          channel: 'sms',
          recipient: partnerRecipient.phone,
          externalId: result.sid,
          error: result.error,
        })
      }
    }

    // Update last triggered timestamp
    await supabase
      .from('alert_settings')
      .update({ last_triggered_at: new Date().toISOString() })
      .eq('id', settings.id)

  } catch (error) {
    console.error(`Failed to trigger alert "${alertType}":`, error)
  }

  return results
}

// =============================================================================
// HELPER FUNCTIONS FOR COMMON ALERTS
// =============================================================================

/**
 * Send pipeline stage change alert
 */
export async function alertPipelineStageChange(
  partnerName: string,
  partnerType: string,
  oldStage: string,
  newStage: string,
  partnerEmail?: string,
  partnerPhone?: string,
  partnerId?: string
): Promise<AlertResult[]> {
  return triggerAlert(
    'pipeline_stage_change',
    {
      partner_name: partnerName,
      partner_type: partnerType,
      old_stage: oldStage,
      new_stage: newStage,
    },
    partnerEmail ? {
      type: 'partner',
      id: partnerId,
      email: partnerEmail,
      phone: partnerPhone,
      name: partnerName,
    } : undefined
  )
}

/**
 * Send document signed alert
 */
export async function alertDocumentSigned(
  documentName: string,
  signerName: string,
  partnerName: string,
  partnerEmail?: string,
  partnerPhone?: string,
  partnerId?: string
): Promise<AlertResult[]> {
  return triggerAlert(
    'document_signed',
    {
      document_name: documentName,
      signer_name: signerName,
      partner_name: partnerName,
    },
    partnerEmail ? {
      type: 'partner',
      id: partnerId,
      email: partnerEmail,
      phone: partnerPhone,
      name: partnerName,
    } : undefined
  )
}

/**
 * Send payment processed alert
 */
export async function alertPaymentProcessed(
  amount: string,
  paymentMethod: string,
  reference: string,
  partnerName: string,
  partnerEmail?: string,
  partnerPhone?: string,
  partnerId?: string
): Promise<AlertResult[]> {
  return triggerAlert(
    'payment_processed',
    {
      amount,
      payment_method: paymentMethod,
      reference,
      partner_name: partnerName,
    },
    {
      type: 'partner',
      id: partnerId,
      email: partnerEmail,
      phone: partnerPhone,
      name: partnerName,
    }
  )
}

/**
 * Send new partner registration alert
 */
export async function alertNewPartnerRegistration(
  partnerName: string,
  partnerEmail: string,
  partnerType: string
): Promise<AlertResult[]> {
  return triggerAlert(
    'partner_registered',
    {
      partner_name: partnerName,
      partner_email: partnerEmail,
      partner_type: partnerType,
    }
  )
}

/**
 * Send subscription created alert
 */
export async function alertSubscriptionCreated(
  userName: string,
  userEmail: string,
  planName: string,
  amount: string,
  interval: string
): Promise<AlertResult[]> {
  return triggerAlert(
    'subscription_created',
    {
      user_name: userName,
      user_email: userEmail,
      plan_name: planName,
      amount,
      interval,
    }
  )
}

/**
 * Send device offline alert
 */
export async function alertDeviceOffline(
  deviceName: string,
  venueName: string,
  lastSeen: string,
  location: string,
  partnerEmail?: string,
  partnerPhone?: string,
  partnerId?: string
): Promise<AlertResult[]> {
  return triggerAlert(
    'device_offline',
    {
      device_name: deviceName,
      venue_name: venueName,
      last_seen: lastSeen,
      location,
    },
    partnerEmail ? {
      type: 'partner',
      id: partnerId,
      email: partnerEmail,
      phone: partnerPhone,
    } : undefined
  )
}

// =============================================================================
// TEST FUNCTION
// =============================================================================

/**
 * Send a test alert (for preview/testing in admin UI)
 */
export async function sendTestAlert(
  alertType: string,
  testEmail?: string,
  testPhone?: string
): Promise<AlertResult[]> {
  const results: AlertResult[] = []

  try {
    const { data: settings, error } = await supabase
      .from('alert_settings')
      .select('*')
      .eq('alert_type', alertType)
      .single()

    if (error || !settings) {
      return [{ success: false, channel: 'email', recipient: testEmail || '', error: 'Alert type not found' }]
    }

    // Create sample context from available variables
    const sampleContext: AlertContext = {
      date: new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    }

    // Add sample values for each variable
    const sampleValues: Record<string, string> = {
      partner_name: 'John Smith',
      partner_type: 'Location Partner',
      partner_email: 'john@example.com',
      old_stage: 'Lead',
      new_stage: 'Qualified',
      form_name: 'W-9 Form',
      document_name: 'Partner Agreement',
      signer_name: 'John Smith',
      amount: '1,500.00',
      payment_method: 'ACH',
      reference: 'PAY-2024-001',
      reason: 'Insufficient funds',
      device_name: 'Helium Miner #42',
      venue_name: 'Downtown Coffee Shop',
      last_seen: '2 hours ago',
      location: '123 Main St, Atlanta, GA',
      user_name: 'Jane Doe',
      user_email: 'jane@example.com',
      plan_name: 'Pro Plan',
      interval: 'month',
      due_date: 'January 15, 2024',
      invite_email: 'newuser@example.com',
      invite_role: 'Referral Partner',
      inviter_name: 'Admin User',
    }

    for (const variable of (settings.available_variables || [])) {
      if (sampleValues[variable]) {
        sampleContext[variable] = sampleValues[variable]
      }
    }

    const emailSubject = processTemplate(settings.email_subject_template || '', sampleContext)
    const emailBody = processTemplate(settings.email_body_template || '', sampleContext)
    const smsBody = processTemplate(settings.sms_template || '', sampleContext)

    // Send test email
    if (testEmail) {
      const result = await sendEmailViaResend({
        to: testEmail,
        subject: `[TEST] ${emailSubject}`,
        text: `--- THIS IS A TEST ALERT ---\n\n${emailBody}\n\n--- END TEST ---`,
      })

      results.push({
        success: result.success,
        channel: 'email',
        recipient: testEmail,
        externalId: result.id,
        error: result.error,
      })
    }

    // Send test SMS
    if (testPhone) {
      const result = await sendSmsViaTwilio({
        to: testPhone,
        body: `[TEST] ${smsBody}`,
      })

      results.push({
        success: result.success,
        channel: 'sms',
        recipient: testPhone,
        externalId: result.sid,
        error: result.error,
      })
    }

  } catch (error) {
    console.error('Test alert error:', error)
    results.push({
      success: false,
      channel: 'email',
      recipient: testEmail || testPhone || '',
      error: error instanceof Error ? error.message : 'Unknown error',
    })
  }

  return results
}
