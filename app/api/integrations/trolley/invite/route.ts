// app/api/integrations/trolley/invite/route.ts
// Trolley Payment Invite API
// ===========================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'
import { createRecipient, generateWidgetUrl, isTrolleyConfigured, trolleyRequest } from '@/lib/trolley-api'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Entity type to table mapping
const ENTITY_CONFIG: Record<string, {
  table: string
  idField: string
  nameField: string
  emailField: string
}> = {
  location_partner: {
    table: 'location_partners',
    idField: 'partner_id',
    nameField: 'company_name',
    emailField: 'email',
  },
  referral_partner: {
    table: 'referral_partners',
    idField: 'partner_id',
    nameField: 'company_name',
    emailField: 'contact_email',
  },
  channel_partner: {
    table: 'channel_partners',
    idField: 'partner_id',
    nameField: 'company_name',
    emailField: 'contact_email',
  },
  relationship_partner: {
    table: 'relationship_partners',
    idField: 'partner_id',
    nameField: 'company_name',
    emailField: 'contact_email',
  },
  contractor: {
    table: 'contractors',
    idField: 'contractor_id',
    nameField: 'legal_name',
    emailField: 'contact_email',
  },
  employee: {
    table: 'employees',
    idField: 'employee_id',
    nameField: 'full_name',
    emailField: 'email',
  },
  investor: {
    table: 'investors',
    idField: 'investor_id',
    nameField: 'company_name',
    emailField: 'contact_email',
  },
}

// POST - Create Trolley recipient and send invite
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    const body = await request.json()

    const { entity_type, entity_id } = body

    if (!entity_type || !entity_id) {
      return NextResponse.json({
        error: 'entity_type and entity_id are required'
      }, { status: 400 })
    }

    const config = ENTITY_CONFIG[entity_type]
    if (!config) {
      return NextResponse.json({
        error: `Unknown entity type: ${entity_type}`
      }, { status: 400 })
    }

    // Check if Trolley is configured
    if (!isTrolleyConfigured()) {
      console.log('[Trolley Invite] API not configured, skipping invite')
      return NextResponse.json({
        success: true,
        skipped: true,
        message: 'Trolley API not configured'
      })
    }

    // Get entity data
    const { data: entity, error: entityError } = await supabase
      .from(config.table)
      .select('*')
      .eq('id', entity_id)
      .single()

    if (entityError || !entity) {
      return NextResponse.json({ error: 'Entity not found' }, { status: 404 })
    }

    // Check if already has Trolley ID
    if (entity.trolley_recipient_id) {
      // Generate widget URL for existing recipient
      const widgetUrl = generateWidgetUrl(
        entity[config.emailField],
        entity.trolley_recipient_id
      )

      return NextResponse.json({
        success: true,
        existing: true,
        trolley_recipient_id: entity.trolley_recipient_id,
        widget_url: widgetUrl,
      })
    }

    // Create Trolley recipient
    const referenceId = entity[config.idField] // Use our internal ID as reference
    const recipientType = getRecipientType(entity_type, entity)
    const recipientName = entity[config.nameField] || 'Unknown'
    const recipientEmail = entity[config.emailField]

    if (!recipientEmail) {
      return NextResponse.json({
        error: 'Entity has no email address'
      }, { status: 400 })
    }

    let trolleyRecipientId = referenceId

    try {
      // Create recipient in Trolley
      const trolleyResponse = await createRecipient({
        type: recipientType,
        email: recipientEmail,
        name: recipientName,
        referenceId: referenceId,
      })

      if (trolleyResponse?.recipient?.id) {
        trolleyRecipientId = trolleyResponse.recipient.id
      }

      console.log('[Trolley Invite] Recipient created:', trolleyRecipientId)
    } catch (trolleyError: any) {
      // Log but continue - the recipient may already exist
      console.error('[Trolley Invite] API error:', trolleyError.message)

      // Try to find existing recipient by reference ID
      try {
        const searchResponse = await trolleyRequest('GET', `/recipients?search=${referenceId}`)
        if (searchResponse?.recipients?.length > 0) {
          trolleyRecipientId = searchResponse.recipients[0].id
          console.log('[Trolley Invite] Found existing recipient:', trolleyRecipientId)
        }
      } catch {
        // Use reference ID as fallback
      }
    }

    // Generate widget URL for recipient to complete setup
    const widgetUrl = generateWidgetUrl(recipientEmail, trolleyRecipientId)

    // Update database
    const updateData = {
      trolley_recipient_id: trolleyRecipientId,
      trolley_invite_sent: true,
      trolley_invite_sent_at: new Date().toISOString(),
      trolley_status: 'invited',
      updated_at: new Date().toISOString(),
    }

    await supabase
      .from(config.table)
      .update(updateData)
      .eq('id', entity_id)

    // Log activity
    await supabase.from('activity_log').insert([{
      entity_type: entity_type.replace('_', ''),
      entity_id,
      entity_name: entity[config.nameField],
      user_id: userId || null,
      action: 'trolley_invite_sent',
      action_category: 'trolley',
      description: 'Trolley payment setup invite sent',
      new_values: {
        trolley_recipient_id: trolleyRecipientId,
        email: recipientEmail,
      },
    }])

    return NextResponse.json({
      success: true,
      trolley_recipient_id: trolleyRecipientId,
      widget_url: widgetUrl,
    })
  } catch (error: any) {
    console.error('[Trolley Invite] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// GET - Check Trolley recipient status
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const recipientId = searchParams.get('recipientId')

  if (!recipientId) {
    return NextResponse.json({ error: 'recipientId required' }, { status: 400 })
  }

  if (!isTrolleyConfigured()) {
    return NextResponse.json({
      error: 'Trolley API not configured'
    }, { status: 503 })
  }

  try {
    const response = await trolleyRequest('GET', `/recipients/${recipientId}`)

    if (!response?.recipient) {
      return NextResponse.json({ error: 'Recipient not found' }, { status: 404 })
    }

    const recipient = response.recipient

    return NextResponse.json({
      recipient_id: recipientId,
      status: recipient.status,
      payment_method: recipient.payoutMethod || null,
      is_payable: recipient.status === 'active',
      name: recipient.name,
      email: recipient.email,
    })
  } catch (error: any) {
    console.error('[Trolley Status] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// Helper: Determine Trolley recipient type
function getRecipientType(entityType: string, entity: any): 'individual' | 'business' {
  if (entityType === 'employee') {
    return 'individual'
  }

  if (entity.entity_type === 'individual') {
    return 'individual'
  }

  // Contractors can be either
  if (entityType === 'contractor') {
    const companyType = entity.company_type?.toLowerCase() || ''
    if (companyType.includes('sole') || !entity.company_name) {
      return 'individual'
    }
  }

  // Investors can be individual or business based on entity_type
  if (entityType === 'investor') {
    if (['individual', 'trust', 'ira'].includes(entity.entity_type?.toLowerCase() || '')) {
      return 'individual'
    }
  }

  return 'business' // Default for partners
}
