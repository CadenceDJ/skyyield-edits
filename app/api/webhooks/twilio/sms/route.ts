import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import twilio from 'twilio'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Twilio request validation
const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN

// Keywords for opt-out, opt-in, and help
const STOP_KEYWORDS = ['STOP', 'CANCEL', 'UNSUBSCRIBE', 'QUIT', 'END']
const START_KEYWORDS = ['START', 'YES', 'SUBSCRIBE', 'UNSTOP', 'OPTIN']
const HELP_KEYWORDS = ['HELP', 'INFO', 'SUPPORT']

// Partner tables to search
const PARTNER_TABLES = [
  { table: 'pipeline_partners', phoneField: 'phone' },
  { table: 'referral_partners', phoneField: 'contact_phone' },
  { table: 'channel_partners', phoneField: 'contact_phone' },
  { table: 'relationship_partners', phoneField: 'contact_phone' },
  { table: 'contractors', phoneField: 'contact_phone' },
  { table: 'users', phoneField: 'phone' },
]

// Normalize phone number for matching
function normalizePhone(phone: string): string {
  // Remove all non-numeric characters
  const digits = phone.replace(/\D/g, '')
  // If starts with 1 and has 11 digits, remove the leading 1
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.substring(1)
  }
  return digits
}

// Generate TwiML response
function generateTwiML(message: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${escapeXml(message)}</Message>
</Response>`
}

// Escape XML special characters
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// Find partner by phone number across all tables
async function findPartnerByPhone(phone: string): Promise<{
  table: string
  id: string
  record: any
} | null> {
  const normalizedPhone = normalizePhone(phone)

  for (const { table, phoneField } of PARTNER_TABLES) {
    // Try exact match first
    let { data, error } = await supabase
      .from(table)
      .select('*')
      .eq(phoneField, phone)
      .limit(1)
      .maybeSingle()

    if (!data && !error) {
      // Try normalized match (just digits)
      const { data: normalizedData } = await supabase
        .from(table)
        .select('*')
        .limit(100)

      if (normalizedData) {
        data = normalizedData.find((record: any) => {
          const recordPhone = record[phoneField]
          return recordPhone && normalizePhone(recordPhone) === normalizedPhone
        })
      }
    }

    if (data) {
      return { table, id: data.id, record: data }
    }
  }

  return null
}

// Update partner SMS opt-in status
async function updateSmsOptIn(
  table: string,
  id: string,
  optIn: boolean
): Promise<boolean> {
  const { error } = await supabase
    .from(table)
    .update({
      sms_opt_in: optIn,
      sms_opt_in_date: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) {
    console.error(`Error updating ${table}:`, error)
    return false
  }
  return true
}

// Log SMS interaction
async function logSmsInteraction(
  fromPhone: string,
  messageBody: string,
  keyword: string,
  action: 'opt_out' | 'opt_in' | 'help' | 'unknown',
  partnerId: string | null,
  partnerTable: string | null
) {
  try {
    await supabase.from('sms_interactions').insert({
      from_phone: fromPhone,
      message_body: messageBody,
      keyword_detected: keyword,
      action_taken: action,
      partner_id: partnerId,
      partner_table: partnerTable,
      created_at: new Date().toISOString(),
    })
  } catch (error) {
    // Log but don't fail if logging fails
    console.error('Error logging SMS interaction:', error)
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get the raw body for validation
    const formData = await request.formData()
    const body: Record<string, string> = {}
    formData.forEach((value, key) => {
      body[key] = value.toString()
    })

    // Validate Twilio signature if auth token is configured
    if (twilioAuthToken) {
      const signature = request.headers.get('x-twilio-signature') || ''
      const url = request.url

      // Convert form data back to object for validation
      const isValid = twilio.validateRequest(
        twilioAuthToken,
        signature,
        url,
        body
      )

      if (!isValid) {
        console.error('Invalid Twilio signature')
        return new NextResponse('Unauthorized', { status: 401 })
      }
    }

    // Extract message details
    const fromPhone = body.From || ''
    const messageBody = (body.Body || '').trim().toUpperCase()
    const messageSid = body.MessageSid || ''

    console.log(`SMS received from ${fromPhone}: "${messageBody}" (SID: ${messageSid})`)

    // Determine the keyword type
    let responseMessage = ''
    let action: 'opt_out' | 'opt_in' | 'help' | 'unknown' = 'unknown'
    let detectedKeyword = messageBody.split(/\s+/)[0] || messageBody

    // Check for STOP keywords
    if (STOP_KEYWORDS.some(kw => messageBody.startsWith(kw))) {
      action = 'opt_out'
      detectedKeyword = STOP_KEYWORDS.find(kw => messageBody.startsWith(kw)) || 'STOP'

      const partner = await findPartnerByPhone(fromPhone)

      if (partner) {
        const updated = await updateSmsOptIn(partner.table, partner.id, false)
        if (updated) {
          responseMessage = 'You have been unsubscribed from SkyYield SMS messages. Reply START to resubscribe. Reply HELP for help.'
        } else {
          responseMessage = 'We received your request to unsubscribe. If you continue to receive messages, please contact support@skyyield.io'
        }
      } else {
        // Even if we can't find the partner, acknowledge the STOP
        responseMessage = 'You have been unsubscribed from SkyYield SMS messages. Reply START to resubscribe.'
      }

      await logSmsInteraction(fromPhone, body.Body || '', detectedKeyword, action, partner?.id || null, partner?.table || null)
    }
    // Check for START keywords
    else if (START_KEYWORDS.some(kw => messageBody.startsWith(kw))) {
      action = 'opt_in'
      detectedKeyword = START_KEYWORDS.find(kw => messageBody.startsWith(kw)) || 'START'

      const partner = await findPartnerByPhone(fromPhone)

      if (partner) {
        const updated = await updateSmsOptIn(partner.table, partner.id, true)
        if (updated) {
          responseMessage = 'You have been resubscribed to SkyYield SMS messages. Reply STOP to unsubscribe. Reply HELP for help. Msg & data rates may apply.'
        } else {
          responseMessage = 'We received your request to resubscribe. Please contact support@skyyield.io if you need assistance.'
        }
      } else {
        responseMessage = 'We could not find your account. Please contact support@skyyield.io or visit skyyield.io to sign up.'
      }

      await logSmsInteraction(fromPhone, body.Body || '', detectedKeyword, action, partner?.id || null, partner?.table || null)
    }
    // Check for HELP keywords
    else if (HELP_KEYWORDS.some(kw => messageBody.startsWith(kw))) {
      action = 'help'
      detectedKeyword = HELP_KEYWORDS.find(kw => messageBody.startsWith(kw)) || 'HELP'

      responseMessage = 'SkyYield SMS Help: You receive msgs about your partnership status, payments & updates. Reply STOP to opt out. Msg frequency varies. Msg & data rates may apply. Contact support@skyyield.io or call (678) 203-5517.'

      const partner = await findPartnerByPhone(fromPhone)
      await logSmsInteraction(fromPhone, body.Body || '', detectedKeyword, action, partner?.id || null, partner?.table || null)
    }
    // Unknown message - don't respond to avoid charges, but log it
    else {
      console.log(`Unknown SMS keyword from ${fromPhone}: "${messageBody}"`)

      const partner = await findPartnerByPhone(fromPhone)
      await logSmsInteraction(fromPhone, body.Body || '', detectedKeyword, 'unknown', partner?.id || null, partner?.table || null)

      // Return empty TwiML to acknowledge receipt without sending a message
      return new NextResponse(
        `<?xml version="1.0" encoding="UTF-8"?><Response></Response>`,
        {
          status: 200,
          headers: { 'Content-Type': 'text/xml' },
        }
      )
    }

    // Return TwiML response
    return new NextResponse(generateTwiML(responseMessage), {
      status: 200,
      headers: { 'Content-Type': 'text/xml' },
    })
  } catch (error) {
    console.error('Twilio SMS webhook error:', error)

    // Return a valid TwiML response even on error
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?><Response></Response>`,
      {
        status: 200,
        headers: { 'Content-Type': 'text/xml' },
      }
    )
  }
}

// Also handle GET for Twilio webhook verification
export async function GET(request: NextRequest) {
  return new NextResponse('Twilio SMS Webhook Active', { status: 200 })
}
