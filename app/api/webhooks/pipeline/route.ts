import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendNotification } from '@/lib/notifications'

// Map pipeline stages to notification keys
const STAGE_NOTIFICATIONS: Record<string, Record<string, string>> = {
  location_partner: {
    applied: 'LP_001',
    approved: 'LP_002',
    contract_sent: 'LP_004',
    contract_signed: 'LP_005',
    installation_scheduled: 'LP_006',
    installed: 'LP_007'
  },
  referral_partner: {
    approved: 'RP_001'
  },
  channel_partner: {
    approved: 'CP_001'
  },
  contractor: {
    approved: 'CON_001'
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { partner_type, partner_id, old_stage, new_stage, triggered_by } = body

    console.log('Pipeline webhook:', partner_type, partner_id, old_stage, '->', new_stage)

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Get notification key for this stage transition
    const notificationKey = STAGE_NOTIFICATIONS[partner_type]?.[new_stage]

    if (!notificationKey) {
      console.log('No notification configured for stage:', new_stage)
      return NextResponse.json({ received: true, notification_sent: false })
    }

    // Get partner data
    const partnerTable = partner_type === 'location_partner' ? 'location_partners' :
                        partner_type === 'referral_partner' ? 'referral_partners' :
                        partner_type === 'channel_partner' ? 'channel_partners' :
                        partner_type === 'contractor' ? 'contractors' : null

    if (!partnerTable) {
      return NextResponse.json({ error: 'Invalid partner type' }, { status: 400 })
    }

    const { data: partner } = await supabase
      .from(partnerTable)
      .select('*')
      .eq('id', partner_id)
      .single()

    if (!partner) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
    }

    // Build notification data
    const notificationData: Record<string, any> = {
      contact_first_name: partner.contact_first_name || partner.first_name || 'Partner',
      contact_name: partner.contact_name || `${partner.first_name || ''} ${partner.last_name || ''}`.trim(),
      contact_email: partner.contact_email || partner.email,
      company_name: partner.company_name || partner.dba_name || partner.legal_name,
      old_stage,
      new_stage
    }

    // Add stage-specific data
    if (new_stage === 'approved' && partner_type === 'referral_partner') {
      notificationData.referral_code = partner.referral_code
    }

    // Send notification
    const result = await sendNotification(notificationKey, partner_type, partner_id, notificationData)

    // Log the pipeline transition
    await supabase.from('pipeline_history').insert({
      partner_type,
      partner_id,
      old_stage,
      new_stage,
      triggered_by,
      notification_sent: result.success,
      notification_log_id: result.logId
    })

    return NextResponse.json({
      received: true,
      notification_sent: result.success,
      notification_key: notificationKey
    })
  } catch (error) {
    console.error('Pipeline webhook error:', error)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
