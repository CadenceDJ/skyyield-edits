import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Hardcoded fallbacks — used only when calendly_links DB table has no match
const FALLBACK_LINKS: Record<string, { url: string; name: string }> = {
  location_partner_discovery: {
    url: process.env.CALENDLY_LP_DISCOVERY_URL || 'https://calendly.com/skyyield/location-partner-discovery',
    name: 'Location Partner Discovery Call'
  },
  referral_partner_discovery: {
    url: process.env.CALENDLY_RP_DISCOVERY_URL || 'https://calendly.com/skyyield/referral-partner-discovery',
    name: 'Referral Partner Discovery Call'
  },
  location_partner_install: {
    url: process.env.CALENDLY_LP_INSTALL_URL || 'https://calendly.com/skyyield/installation-scheduling',
    name: 'Installation Scheduling'
  },
  trial_review: {
    url: process.env.CALENDLY_TRIAL_REVIEW_URL || 'https://calendly.com/skyyield/trial-review',
    name: 'Trial Review Call'
  },
}

// Lookup calendly link from DB, falling back to hardcoded constants
async function resolveCalendlyLink(
  calendlyType: string,
  pipelineStage?: string
): Promise<{ url: string; name: string } | null> {
  // Try DB lookup by slug first
  const { data: bySlug } = await supabase
    .from('calendly_links')
    .select('url, name')
    .eq('slug', calendlyType)
    .eq('active', true)
    .limit(1)
    .single()

  if (bySlug) return bySlug

  // Try DB lookup by pipeline_stage if provided
  if (pipelineStage) {
    const { data: byStage } = await supabase
      .from('calendly_links')
      .select('url, name')
      .eq('pipeline_stage', pipelineStage)
      .eq('active', true)
      .order('display_order', { ascending: true })
      .limit(1)
      .single()

    if (byStage) return byStage
  }

  // Fall back to hardcoded constants
  return FALLBACK_LINKS[calendlyType] || null
}

// Entity type to table mapping
const ENTITY_CONFIG: Record<string, {
  table: string
  emailField: string
  nameField: string
}> = {
  location_partner: { table: 'location_partners', emailField: 'email', nameField: 'company_name' },
  referral_partner: { table: 'referral_partners', emailField: 'contact_email', nameField: 'company_name' },
  contractor: { table: 'contractors', emailField: 'contact_email', nameField: 'legal_name' },
  employee: { table: 'employees', emailField: 'email', nameField: 'full_name' },
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    const body = await request.json()
    const { calendly_type, entity_id, entity_type, email, name, pipeline_stage } = body

    if (!calendly_type || !entity_id || !entity_type) {
      return NextResponse.json({
        error: 'calendly_type, entity_id, and entity_type are required'
      }, { status: 400 })
    }

    const calendlyConfig = await resolveCalendlyLink(calendly_type, pipeline_stage)
    if (!calendlyConfig) {
      return NextResponse.json({
        error: `No calendly link found for type: ${calendly_type}`
      }, { status: 400 })
    }

    const entityConfig = ENTITY_CONFIG[entity_type]
    if (!entityConfig) {
      return NextResponse.json({ error: `Unknown entity_type: ${entity_type}` }, { status: 400 })
    }

    // Always fetch entity data for validation
    const { data: entity, error: entityError } = await supabase
      .from(entityConfig.table)
      .select('*')
      .eq('id', entity_id)
      .single()

    if (entityError || !entity) {
      return NextResponse.json({ error: 'Entity not found' }, { status: 404 })
    }

    // === SERVER-SIDE REQUIRED FIELD VALIDATION ===
    const { data: formData } = await supabase
      .from('forms')
      .select('fields')
      .eq('form_type', entity_type)
      .or('category.eq.application,pipeline_stage.is.null')
      .eq('status', 'active')
      .limit(1)
      .single()

    if (formData?.fields) {
      const requiredFields = formData.fields.filter((f: any) => f.required && f.db_column)
      const missingFields: string[] = []

      for (const field of requiredFields) {
        const value = entity[field.db_column]
        if (value === null || value === undefined || value === '' ||
            (typeof value === 'string' && value.trim() === '') ||
            (Array.isArray(value) && value.length === 0)) {
          missingFields.push(field.label)
        }
      }

      if (missingFields.length > 0) {
        return NextResponse.json({
          error: 'Missing required fields',
          missing_fields: missingFields,
          message: `Cannot send invite. Please complete: ${missingFields.join(', ')}`
        }, { status: 400 })
      }
    }

    // Get recipient email/name from entity or use provided values
    const recipientEmail = email || entity[entityConfig.emailField]
    const recipientName = name || entity[entityConfig.nameField]

    if (!recipientEmail) {
      return NextResponse.json({ error: 'No email address available' }, { status: 400 })
    }

    // Generate personalized Calendly URL with prefill
    const calendlyUrl = new URL(calendlyConfig.url)
    calendlyUrl.searchParams.set('email', recipientEmail)
    if (recipientName) {
      calendlyUrl.searchParams.set('name', recipientName)
    }

    // Update entity with calendly link sent timestamp
    const updateData: Record<string, any> = {
      calendly_link_sent_at: new Date().toISOString(),
      calendly_link_type: calendly_type,
      updated_at: new Date().toISOString(),
    }

    await supabase
      .from(entityConfig.table)
      .update(updateData)
      .eq('id', entity_id)

    // Log activity
    await supabase.from('activity_log').insert([{
      entity_type,
      entity_id,
      entity_name: recipientName,
      user_id: userId || null,
      action: 'calendly_link_sent',
      action_category: 'calendly',
      description: `${calendlyConfig.name} link sent to ${recipientEmail}`,
      metadata: {
        calendly_type,
        calendly_url: calendlyUrl.toString(),
        recipient_email: recipientEmail,
      },
    }])

    // Send email with Calendly link
    try {
      if (process.env.RESEND_API_KEY) {
        const { Resend } = await import('resend')
        const resendClient = new Resend(process.env.RESEND_API_KEY)

        const firstName = (recipientName || '').split(' ')[0] || 'there'

        await resendClient.emails.send({
          from: 'SkyYield <noreply@mail.skyyield.io>',
          to: recipientEmail,
          subject: `Schedule Your ${calendlyConfig.name} — SkyYield`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #0A0F2C; font-size: 24px; margin: 0;">SkyYield</h1>
              </div>
              <p style="color: #333; font-size: 16px;">Hi ${firstName},</p>
              <p style="color: #333; font-size: 16px;">We'd like to schedule your <strong>${calendlyConfig.name}</strong>. Please use the link below to pick a time that works best for you:</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${calendlyUrl.toString()}" style="background: #0EA5E9; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-size: 16px; font-weight: 600; display: inline-block;">Schedule Now</a>
              </div>
              <p style="color: #666; font-size: 14px;">If you have any questions, feel free to reply to this email.</p>
              <p style="color: #333; font-size: 16px;">Best regards,<br>The SkyYield Team</p>
              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
              <p style="color: #999; font-size: 12px; text-align: center;">SkyYield, LLC • 925B Peachtree St NE #318, Atlanta, GA 30309</p>
            </div>
          `
        })
        console.log(`[Calendly Send] Email sent to ${recipientEmail} with ${calendlyConfig.name} link`)
      } else {
        console.log(`[Calendly Send] No RESEND_API_KEY configured. Would send to ${recipientEmail}: ${calendlyUrl.toString()}`)
      }
    } catch (emailError) {
      console.error('[Calendly Send] Email send error:', emailError)
      // Don't fail the API call — the URL was generated and partner record was updated
    }

    return NextResponse.json({
      success: true,
      calendly_url: calendlyUrl.toString(),
      calendly_type,
      recipient_email: recipientEmail,
      message: `Calendly link generated for ${recipientEmail}`,
    })

  } catch (error: any) {
    console.error('Calendly send error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function GET() {
  const { data: dbLinks } = await supabase
    .from('calendly_links')
    .select('slug, name, pipeline_stage')
    .eq('active', true)
    .order('display_order', { ascending: true })

  return NextResponse.json({
    status: 'Calendly send endpoint active',
    available_types: (dbLinks || []).map(l => l.slug),
    fallback_types: Object.keys(FALLBACK_LINKS),
  })
}
