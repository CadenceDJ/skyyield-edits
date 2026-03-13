// app/api/pipeline/partners/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'
import { autoCompleteTasks } from '@/lib/notifications/activities'
import { onStageChange } from '@/lib/notifications/taskCompletion'
import { sendNotification, sendAdminNotification } from '@/lib/notifications'
import { onStageChange as triggerStageAutomations } from '@/lib/pipeline/stage-change'
import { createPartnerRecord, resolveReferralCode } from '@/lib/partners/create-partner'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Transform database fields to UI-expected format for location partners
const transformLocationPartner = (p: any) => ({
  id: p.id,
  partner_id: p.partner_id,
  partnerType: 'Location Partner',
  contactFullName: p.contact_full_name || `${p.contact_first_name || ''} ${p.contact_last_name || ''}`.trim() || p.contact_name,
  contact_first_name: p.contact_first_name,
  contact_last_name: p.contact_last_name,
  contactEmail: p.contact_email || p.email,
  contactPhone: p.contact_phone || p.phone,
  companyLegalName: p.company_legal_name || p.company_name,
  companyDBA: p.dba_name || p.company_dba,
  companyCity: p.city,
  companyState: p.state,
  city: p.city,
  state: p.state,
  address: p.address,
  zip: p.zip,
  stage: p.pipeline_stage || p.stage,
  pipeline_stage: p.pipeline_stage,
  initialReviewStatus: p.initial_review_status,
  postCallReviewStatus: p.post_call_review_status,
  discoveryCallStatus: p.discovery_call_status,
  trialDaysRemaining: p.trial_days_remaining,
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  created_at: p.created_at,
  updated_at: p.updated_at,
  clerk_user_id: p.clerk_user_id,
  notes: p.notes,
  referral_source: p.referral_source,
  lead_source: p.lead_source,
    venues: [] as any[],
    venueCount: 0,
    clerkUserId: null as string | null,
})

// Transform for referral/channel/relationship partners
const transformReferralPartner = (p: any, partnerType: string) => ({
  id: p.id,
  partner_id: p.partner_id,
  partnerType,
  contactFullName: p.contact_full_name || `${p.contact_first_name || ''} ${p.contact_last_name || ''}`.trim(),
  contact_first_name: p.contact_first_name,
  contact_last_name: p.contact_last_name,
  contactEmail: p.contact_email,
  contactPhone: p.contact_phone,
  companyLegalName: p.company_name,
  companyCity: p.city,
  companyState: p.state,
  city: p.city,
  state: p.state,
  stage: p.pipeline_stage,
  pipeline_stage: p.pipeline_stage,
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  created_at: p.created_at,
  updated_at: p.updated_at,
  notes: p.notes,
  partner_type: p.partner_type,
})

// Transform for contractors
const transformContractor = (p: any) => ({
  id: p.id,
  partner_id: p.partner_id,
  partnerType: 'Contractor',
  contactFullName: p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim(),
  contactEmail: p.email,
  contactPhone: p.phone,
  companyLegalName: p.company_name || p.full_name,
  companyCity: p.city,
  companyState: p.state,
  city: p.city,
  state: p.state,
  stage: p.pipeline_stage,
  pipeline_stage: p.pipeline_stage,
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  created_at: p.created_at,
  updated_at: p.updated_at,
  notes: p.notes,
})

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  const partnerType = searchParams.get('partnerType')
  const stage = searchParams.get('stage')
  const status = searchParams.get('status')
  const includeVenues = searchParams.get('includeVenues') === 'true'

  try {
    // Single partner fetch by ID
    if (id) {
      let partner = null
      let entityType = ''

      const { data: lp } = await supabase.from('location_partners').select('*').eq('id', id).single()
      if (lp) {
        partner = transformLocationPartner(lp)
        entityType = 'location_partner'
      }

      if (!partner) {
        const { data: rp } = await supabase.from('referral_partners').select('*').eq('id', id).single()
        if (rp) {
          const type = rp.partner_type === 'channel' ? 'Channel Partner' : rp.partner_type === 'relationship' ? 'Relationship Partner' : 'Referral Partner'
          partner = transformReferralPartner(rp, type)
          entityType = 'referral_partner'
        }
      }

      if (!partner) {
        const { data: cp } = await supabase.from('channel_partners').select('*').eq('id', id).single()
        if (cp) {
          partner = transformReferralPartner(cp, 'Channel Partner')
          entityType = 'channel_partner'
        }
      }

      if (!partner) {
        const { data: relp } = await supabase.from('relationship_partners').select('*').eq('id', id).single()
        if (relp) {
          partner = transformReferralPartner(relp, 'Relationship Partner')
          entityType = 'relationship_partner'
        }
      }

      if (!partner) {
        const { data: con } = await supabase.from('contractors').select('*').eq('id', id).single()
        if (con) {
          partner = transformContractor(con)
          entityType = 'contractor'
        }
      }

      if (!partner) {
        return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
      }

      const response: any = { partner }
      if (includeVenues && entityType === 'location_partner') {
        const { data: venues } = await supabase.from('venues').select('*').eq('location_partner_id', id)
        response.venues = venues || []
      }
      const { data: activityLog } = await supabase
        .from('activity_log').select('*')
        .eq('entity_type', entityType).eq('entity_id', id)
        .order('created_at', { ascending: false }).limit(50)
      response.activityLog = activityLog || []
      return NextResponse.json(response)
    }

    // Fetch all partner types in parallel
    const [lpResult, rpResult, cpResult, relpResult, conResult] = await Promise.all([
      supabase.from('location_partners').select('*').neq('pipeline_stage', 'inactive').order('created_at', { ascending: false }).limit(500),
      supabase.from('referral_partners').select('*').neq('pipeline_stage', 'inactive').order('created_at', { ascending: false }).limit(100),
      supabase.from('channel_partners').select('*').neq('pipeline_stage', 'inactive').order('created_at', { ascending: false }).limit(100),
      supabase.from('relationship_partners').select('*').neq('pipeline_stage', 'inactive').order('created_at', { ascending: false }).limit(100),
      supabase.from('contractors').select('*').neq('pipeline_stage', 'inactive').order('created_at', { ascending: false }).limit(100),
    ])

    // Group location_partners by clerk_user_id
    const locationPartners = lpResult.data || []
    const groupedByClerk = new Map<string, any[]>()
    const ungroupedPartners: any[] = []

    for (const lp of locationPartners) {
      if (lp.clerk_user_id) {
        const existing = groupedByClerk.get(lp.clerk_user_id) || []
        existing.push(lp)
        groupedByClerk.set(lp.clerk_user_id, existing)
      } else {
        ungroupedPartners.push(lp)
      }
    }

    // Transform grouped location partners
    const groupedLocationPartners: any[] = []
    for (const [clerkUserId, partners] of groupedByClerk) {
      partners.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      const primary = partners[0]
      const transformed = transformLocationPartner(primary)

      // FIXED: Create separate venue objects to avoid circular reference
      transformed.venues = partners.map(p => ({
        id: p.id,
        partner_id: p.partner_id,
        company_legal_name: p.company_legal_name,
        dba_name: p.dba_name,
        city: p.city,
        state: p.state,
        pipeline_stage: p.pipeline_stage,
      }))
      transformed.venueCount = partners.length
      transformed.clerkUserId = clerkUserId

      // Use the most advanced pipeline stage among all partners
      const stageOrder = ['application', 'form_submitted', 'initial_review', 'post_form_approval', 'venue_device_setup', 'loi_pending', 'loi_sent', 'loi_signed', 'install_scheduling', 'install_scheduled', 'install_complete', 'trial_active', 'trial_ending', 'contract_pending', 'contract_sent', 'contract_signed', 'active']
      let maxStageIndex = -1
      for (const p of partners) {
        const idx = stageOrder.indexOf(p.pipeline_stage)
        if (idx > maxStageIndex) {
          maxStageIndex = idx
          transformed.stage = p.pipeline_stage
        }
      }

      groupedLocationPartners.push(transformed)
    }

    // Transform ungrouped location partners (no clerk_user_id)
    // FIXED: Create separate venue objects to avoid circular reference
    const ungroupedTransformed = ungroupedPartners.map(p => {
      const transformed = transformLocationPartner(p)
      // Create a simple venue object instead of referencing transformed
      transformed.venues = [{
        id: p.id,
        partner_id: p.partner_id,
        company_legal_name: p.company_legal_name,
        dba_name: p.dba_name,
        city: p.city,
        state: p.state,
        pipeline_stage: p.pipeline_stage,
      }]
      transformed.venueCount = 1
      return transformed
    })

    // Transform and combine all partners
    const allPartners = [
      ...groupedLocationPartners,
      ...ungroupedTransformed,
      ...(rpResult.data || []).map(p => {
        const type = p.partner_type === 'channel' ? 'Channel Partner' : p.partner_type === 'relationship' ? 'Relationship Partner' : 'Referral Partner'
        return transformReferralPartner(p, type)
      }),
      ...(cpResult.data || []).map(p => transformReferralPartner(p, 'Channel Partner')),
      ...(relpResult.data || []).map(p => transformReferralPartner(p, 'Relationship Partner')),
      ...(conResult.data || []).map(p => transformContractor(p)),
    ]

    // Apply filters
    let filtered = allPartners
    if (partnerType && partnerType !== 'all') {
      filtered = filtered.filter(p => p.partnerType === partnerType)
    }
    if (stage) {
      filtered = filtered.filter(p => p.stage === stage)
    }
    if (status) {
      filtered = filtered.filter(p => p.status === status)
    }

    // Sort by created date descending
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    return NextResponse.json({ partners: filtered })
  } catch (error: any) {
    console.error('Pipeline partners GET error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Resolve referral code if provided
    let referredByPartnerId = body.referred_by_partner_id || null
    const referralCode = body.referred_by_code || body.referral_code
    if (!referredByPartnerId && referralCode) {
      referredByPartnerId = await resolveReferralCode(referralCode)
    }

    // Create the partner record through universal function
    const result = await createPartnerRecord({
      partnerType: 'location_partner',
      data: body,
      referredByPartnerId: referredByPartnerId || undefined,
    })

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const data = result.partner

    await supabase.from('activity_log').insert([{
      entity_type: 'location_partner',
      entity_id: data.id,
      entity_name: data.company_legal_name,
      action: 'application_submitted',
      action_category: 'pipeline',
      description: `Application submitted by ${data.contact_first_name || ''} ${data.contact_last_name || ''}`.trim(),
    }])

    return NextResponse.json({ success: true, partner: transformLocationPartner(data) })
  } catch (error: any) {
    console.error('Pipeline partners POST error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// Helper to find partner and its table
async function findPartnerTable(id: string): Promise<{ table: string; entityType: string; data: any } | null> {
  console.log('findPartnerTable - searching for ID:', id)

  const { data: lp, error: lpErr } = await supabase.from('location_partners').select('*').eq('id', id).single()
  console.log('findPartnerTable - location_partners:', { found: !!lp, error: lpErr?.message })
  if (lp) return { table: 'location_partners', entityType: 'location_partner', data: lp }

  const { data: rp, error: rpErr } = await supabase.from('referral_partners').select('*').eq('id', id).single()
  console.log('findPartnerTable - referral_partners:', { found: !!rp, error: rpErr?.message })
  if (rp) return { table: 'referral_partners', entityType: 'referral_partner', data: rp }

  const { data: cp, error: cpErr } = await supabase.from('channel_partners').select('*').eq('id', id).single()
  console.log('findPartnerTable - channel_partners:', { found: !!cp, error: cpErr?.message })
  if (cp) return { table: 'channel_partners', entityType: 'channel_partner', data: cp }

  const { data: relp, error: relpErr } = await supabase.from('relationship_partners').select('*').eq('id', id).single()
  console.log('findPartnerTable - relationship_partners:', { found: !!relp, error: relpErr?.message })
  if (relp) return { table: 'relationship_partners', entityType: 'relationship_partner', data: relp }

  const { data: con, error: conErr } = await supabase.from('contractors').select('*').eq('id', id).single()
  console.log('findPartnerTable - contractors:', { found: !!con, error: conErr?.message })
  if (con) return { table: 'contractors', entityType: 'contractor', data: con }

  console.log('findPartnerTable - partner not found in any table')
  return null
}

export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth()
    const body = await request.json()
    const { id, ...updates } = body
    console.log('PUT /api/pipeline/partners - request:', { id, updates })

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })

    const partnerInfo = await findPartnerTable(id)
    console.log('PUT /api/pipeline/partners - partnerInfo:', partnerInfo ? { table: partnerInfo.table, entityType: partnerInfo.entityType } : 'not found')

    if (!partnerInfo) return NextResponse.json({ error: 'Partner not found' }, { status: 404 })

    const { table, entityType, data: old } = partnerInfo
    const partnerName = old.company_legal_name || old.company_name || old.contact_full_name || old.full_name

    updates.updated_at = new Date().toISOString()

    // Location partners use 'stage' column, all others use 'pipeline_stage'
    const stageColumn = table === 'location_partners' ? 'stage' : 'pipeline_stage'
    const oldStage = old?.[stageColumn]

    // Normalize incoming stage value to the correct column
    const incomingStage = updates.pipeline_stage || updates.stage
    if (incomingStage) {
      delete updates.pipeline_stage
      delete updates.stage
      updates[stageColumn] = incomingStage
    }

    // Set stage_entered_at when stage changes
    if (updates[stageColumn] && oldStage !== updates[stageColumn]) {
      updates.stage_entered_at = new Date().toISOString()
    }

    const { data, error } = await supabase.from(table)
      .update(updates).eq('id', id).select().single()
    if (error) throw error

    if (updates[stageColumn] && oldStage !== updates[stageColumn]) {
      await supabase.from('activity_log').insert([{
        entity_type: entityType,
        entity_id: id,
        entity_name: partnerName,
        user_id: userId,
        action: 'stage_changed',
        action_category: 'pipeline',
        description: `Stage: ${oldStage} → ${updates[stageColumn]}`,
      }])

      // Auto-complete tasks related to the old stage
      const stageTaskMap: Record<string, Record<string, string[]>> = {
        location_partner: {
          'application': ['LP_001'],
          'initial_review': ['LP_003', 'LP_005'],
          'discovery_scheduled': ['LP_006', 'LP_007'],
          'discovery_complete': ['LP_008'],
          'venues_setup': ['LP_011', 'LP_012'],
          'loi_sent': ['LP_013', 'LP_014'],
          'loi_signed': ['LP_015', 'LP_016'],
          'install_scheduled': ['LP_017', 'LP_018', 'LP_019', 'LP_020'],
          'trial_active': ['LP_021', 'LP_022', 'LP_023'],
          'contract_sent': ['LP_030', 'LP_031'],
          'contract_signed': ['LP_032', 'LP_033'],
        },
        referral_partner: {
          'application': ['RP_001'],
          'post_call': ['RP_003', 'RP_004'],
          'agreement_sent': ['RP_005'],
          'agreement_signed': ['RP_006', 'RP_007'],
        },
        channel_partner: {
          'application': ['CP_001'],
          'agreement_sent': ['CP_003'],
          'agreement_signed': ['CP_004', 'CP_005'],
        },
        relationship_partner: {
          'application': ['REL_001'],
          'agreement_sent': ['REL_003'],
          'agreement_signed': ['REL_004'],
        },
        contractor: {
          'application': ['CON_001'],
          'background_check': ['CON_002', 'CON_003'],
          'agreement_sent': ['CON_004'],
          'agreement_signed': ['CON_005'],
        },
      }

      const tasksToComplete = stageTaskMap[entityType]?.[oldStage] || []
      for (const notificationKey of tasksToComplete) {
        try {
          await autoCompleteTasks(entityType, id, notificationKey)
        } catch (err) {
          console.error(`Failed to auto-complete task ${notificationKey}:`, err)
        }
      }

      // ═══════════════════════════════════════════════════════════════════════
      // NEW: STAGE-TRIGGERED NOTIFICATIONS
      // ═══════════════════════════════════════════════════════════════════════

      // Map of stages to notification keys for each partner type
      const stageNotificationMap: Record<string, Record<string, { partner?: string; admin?: string }>> = {
        location_partner: {
          'initial_review': { admin: 'LP_003' },
          'discovery_scheduled': { partner: 'LP_006', admin: 'LP_007' },
          'discovery_complete': { admin: 'LP_008' },
          'venues_setup': { partner: 'LP_011', admin: 'LP_012' },
          'loi_sent': { partner: 'LP_013', admin: 'LP_014' },
          'loi_signed': { partner: 'LP_016', admin: 'LP_015' },
          'install_scheduled': { partner: 'LP_017', admin: 'LP_018' },
          'install_complete': { partner: 'LP_019', admin: 'LP_020' },
          'trial_active': { partner: 'LP_021', admin: 'LP_022' },
          'trial_ending': { partner: 'LP_025', admin: 'LP_026' },
          'contract_sent': { partner: 'LP_030', admin: 'LP_031' },
          'contract_signed': { partner: 'LP_032', admin: 'LP_033' },
          'active': { partner: 'LP_035', admin: 'LP_036' },
        },
        referral_partner: {
          'initial_review': { admin: 'RP_003' },
          'discovery_scheduled': { partner: 'RP_004', admin: 'RP_DISCOVERY_ADMIN' },
          'agreement_sent': { partner: 'RP_005', admin: 'RP_AGREEMENT_SENT_ADMIN' },
          'agreement_signed': { partner: 'RP_006', admin: 'RP_007' },
          'active': { partner: 'RP_010', admin: 'RP_011' },
        },
        channel_partner: {
          'initial_review': { admin: 'CP_002' },
          'agreement_sent': { partner: 'CP_003', admin: 'CP_AGREEMENT_SENT_ADMIN' },
          'agreement_signed': { partner: 'CP_004', admin: 'CP_005' },
          'active': { partner: 'CP_008', admin: 'CP_009' },
        },
        relationship_partner: {
          'initial_review': { admin: 'REL_002' },
          'agreement_sent': { partner: 'REL_003', admin: 'REL_AGREEMENT_SENT_ADMIN' },
          'agreement_signed': { partner: 'REL_004', admin: 'REL_005' },
          'active': { partner: 'REL_008', admin: 'REL_009' },
        },
        contractor: {
          'initial_review': { admin: 'CON_003' },
          'background_check': { partner: 'CON_BACKGROUND', admin: 'CON_004' },
          'agreement_sent': { partner: 'CON_005', admin: 'CON_AGREEMENT_SENT_ADMIN' },
          'agreement_signed': { partner: 'CON_006', admin: 'CON_007' },
          'active': { partner: 'CON_010', admin: 'CON_011' },
        },
      }

      // Get the new stage from updates
      const newStage = updates[stageColumn]

      // Send notifications for the new stage
      if (newStage && stageNotificationMap[entityType]?.[newStage]) {
        const notifications = stageNotificationMap[entityType][newStage]

        // Build notification data from the updated partner record
        const notificationData = {
          partner_name: data.contact_first_name || data.contact_name || data.full_name || 'Partner',
          company_name: data.company_legal_name || data.company_name || data.business_name || '',
          email: data.contact_email || data.email || data.work_email || '',
          phone: data.contact_phone || data.phone || '',
          partner_id: data.partner_id || data.contractor_id || '',
          stage: newStage,
          previous_stage: oldStage || '',
          updated_at: new Date().toISOString(),
        }

        try {
          // Send partner notification if configured
          if (notifications.partner) {
            await sendNotification(notifications.partner, entityType, id, notificationData)
            console.log(`[Pipeline] Sent ${notifications.partner} partner notification for stage ${newStage}`)
          }

          // Send admin notification if configured
          if (notifications.admin) {
            await sendAdminNotification(notifications.admin, entityType, id, notificationData)
            console.log(`[Pipeline] Sent ${notifications.admin} admin notification for stage ${newStage}`)
          }
        } catch (notifyError) {
          console.error(`[Pipeline] Failed to send stage notifications for ${newStage}:`, notifyError)
          // Don't fail the stage update - notifications are non-critical
        }
      }

      // Process dynamic task completion triggers based on template configuration
      await onStageChange(entityType, id, updates[stageColumn])

      // ═══════════════════════════════════════════════════════
      // TRIGGER AUTOMATIONS ENGINE — Stage Change
      // ═══════════════════════════════════════════════════════
      await triggerStageAutomations({
        partnerId: id,
        partnerType: entityType,
        fromStage: oldStage || '',
        toStage: updates[stageColumn],
        changedBy: userId || 'admin',
      })
    }

    let transformed
    if (table === 'location_partners') {
      transformed = transformLocationPartner(data)
    } else if (table === 'contractors') {
      transformed = transformContractor(data)
    } else {
      const type = table === 'channel_partners' ? 'Channel Partner' : table === 'relationship_partners' ? 'Relationship Partner' : 'Referral Partner'
      transformed = transformReferralPartner(data, type)
    }

    return NextResponse.json({ success: true, partner: transformed })
  } catch (error: any) {
    console.error('Pipeline partners PUT error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth()
    const { searchParams } = new URL(request.url)

    // Support both ?id=xxx and /partners/xxx URL styles
    let id = searchParams.get('id')

    // If no query param, check if ID is in the path
    if (!id) {
      const url = new URL(request.url)
      const pathSegments = url.pathname.split('/').filter(Boolean)
      const lastSegment = pathSegments[pathSegments.length - 1]
      // Check if last segment looks like a UUID
      if (lastSegment && lastSegment.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
        id = lastSegment
      }
    }

    if (!id) {
      return NextResponse.json({ error: 'Partner ID required' }, { status: 400 })
    }

    const partnerInfo = await findPartnerTable(id)
    if (!partnerInfo) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
    }

    const { table, entityType, data: partnerData } = partnerInfo
    const partnerName = partnerData?.company_legal_name ||
                        partnerData?.company_name ||
                        partnerData?.contact_full_name ||
                        partnerData?.full_name ||
                        'Unknown'

    // Delete related records first (to avoid foreign key issues)
    // Delete from invites
    await supabase.from('invites').delete().eq('created_partner_id', id)

    // Delete from activity_log
    await supabase.from('activity_log').delete().eq('entity_id', id)

    // Delete from notification_log
    await supabase.from('notification_log').delete().eq('partner_id', id)

    // Delete from partner_tasks
    await supabase.from('partner_tasks').delete().eq('partner_id', id)

    // Delete associated user record from users table
    const fkColumnMap: Record<string, string> = {
      'location_partners': 'location_partner_ids',
      'referral_partners': 'referral_partner_id',
      'channel_partners': 'channel_partner_id',
      'relationship_partners': 'relationship_partner_id',
      'contractors': 'contractor_id',
      'employees': 'employee_id',
    }
    const fkColumn = fkColumnMap[table]
    let userDeleted = false
    if (fkColumn) {
      if (fkColumn === 'location_partner_ids') {
        const { data: deletedUsers } = await supabase.from('users').delete().contains('location_partner_ids', [id]).select('id')
        userDeleted = !!deletedUsers?.length
      } else {
        const { data: deletedUsers } = await supabase.from('users').delete().eq(fkColumn, id).select('id')
        userDeleted = !!deletedUsers?.length
      }
    }
    // Fallback: delete by email if no user was found via FK column
    // employees use 'email'; all other partner tables use 'contact_email'
    if (!userDeleted) {
      const partnerEmail = partnerData?.contact_email || partnerData?.email || null
      if (partnerEmail) {
        await supabase.from('users').delete().eq('email', partnerEmail)
      }
    }

    // Now delete the partner record
    const { error } = await supabase.from(table).delete().eq('id', id)

    if (error) {
      console.error('Delete error:', error)
      throw error
    }

    // Log the deletion
    await supabase.from('activity_log').insert([{
      entity_type: entityType,
      entity_id: id,
      entity_name: partnerName,
      user_id: userId || null,
      action: 'deleted',
      action_category: 'pipeline',
      description: `${entityType} "${partnerName}" permanently deleted`,
    }])

    console.log(`[Pipeline] Deleted ${entityType} ${id} (${partnerName})`)

    return NextResponse.json({ success: true, deleted: { id, name: partnerName, type: entityType } })
  } catch (error: any) {
    console.error('Pipeline partners DELETE error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
