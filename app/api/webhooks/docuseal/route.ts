// app/api/webhooks/docuseal/route.ts
// Post-Signing Onboarding Automation
// Triggers portal invites, Trolley payment setup, and admin tasks after document signing
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'crypto'
import { autoCompleteTasks, completeTasksByAction } from '@/lib/notifications/activities'
import { onWebhookEvent } from '@/lib/notifications/taskCompletion'
import { triggerWebhookAutomation } from '@/lib/automations'
import { onStageChange } from '@/lib/pipeline/stage-change'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const WEBHOOK_SECRET = process.env.DOCUSEAL_WEBHOOK_SECRET
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'

// Document configuration with post-signing notification triggers
const DOC_CONFIG: Record<string, {
  table: string
  statusField: string
  signedField: string
  stageField: string
  nextStage?: string
  activate?: boolean
  partnerType: string
  documentLabel: string
  postSigning?: string[] // Notification keys to trigger after signing
}> = {
  loi: {
    table: 'location_partners',
    statusField: 'loi_status',
    signedField: 'loi_signed_at',
    stageField: 'stage',
    nextStage: 'loi_signed',
    partnerType: 'location_partner',
    documentLabel: 'Letter of Intent',
    // LOI signed - partner confirmation + admin notification
    postSigning: ['LP_016', 'LP_LOI_SIGNED_ADMIN']
  },
  contract: {
    table: 'location_partners',
    statusField: 'contract_status',
    signedField: 'contract_signed_at',
    stageField: 'stage',
    nextStage: 'active',
    activate: true,
    partnerType: 'location_partner',
    documentLabel: 'Location Contract',
    // Contract signed - trigger portal invite + Trolley setup
    postSigning: ['LP_CONTRACT_SIGNED', 'LP_PORTAL_INVITE', 'LP_TROLLEY_SETUP', 'LP_CONTRACT_SIGNED_ADMIN']
  },
  agreement: {
    table: 'referral_partners',
    statusField: 'agreement_status',
    signedField: 'agreement_signed_at',
    stageField: 'pipeline_stage',
    nextStage: 'agreement_signed',
    partnerType: 'referral_partner',
    documentLabel: 'Partner Agreement',
    // Agreement signed - trigger portal invite + Trolley setup
    postSigning: ['RP_AGREEMENT_SIGNED', 'RP_PORTAL_INVITE', 'RP_TROLLEY_SETUP', 'RP_AGREEMENT_SIGNED_ADMIN']
  },
  partner_agreement: {
    table: 'referral_partners',
    statusField: 'agreement_status',
    signedField: 'agreement_signed_at',
    stageField: 'pipeline_stage',
    nextStage: 'agreement_signed',
    partnerType: 'referral_partner',
    documentLabel: 'Partner Agreement',
    postSigning: ['RP_AGREEMENT_SIGNED', 'RP_PORTAL_INVITE', 'RP_TROLLEY_SETUP', 'RP_AGREEMENT_SIGNED_ADMIN']
  },
  contractor_agreement: {
    table: 'contractors',
    statusField: 'agreement_status',
    signedField: 'agreement_signed_at',
    stageField: 'pipeline_stage',
    nextStage: 'agreement_signed',
    partnerType: 'contractor',
    documentLabel: 'Contractor Agreement',
    // Contractors get portal invite + Trolley for payment setup
    postSigning: ['CON_AGREEMENT_SIGNED', 'CON_PORTAL_INVITE', 'CON_TROLLEY_SETUP', 'CON_AGREEMENT_SIGNED_ADMIN']
  },
  offer_letter: {
    table: 'employees',
    statusField: 'offer_letter_status',
    signedField: 'offer_letter_signed_at',
    stageField: 'pipeline_stage',
    nextStage: 'offer_signed',
    partnerType: 'employee',
    documentLabel: 'Offer Letter',
    // Offer letter signed - admin notification only (wait for noncompete)
    postSigning: ['EMP_OFFER_SIGNED_ADMIN']
  },
  noncompete: {
    table: 'employees',
    statusField: 'noncompete_status',
    signedField: 'noncompete_signed_at',
    stageField: 'pipeline_stage',
    nextStage: 'onboarding',
    partnerType: 'employee',
    documentLabel: 'Non-Compete Agreement',
    // All docs signed - trigger full onboarding
    postSigning: ['EMP_ONBOARDING_START', 'EMP_PORTAL_INVITE', 'EMP_ONBOARDING_ADMIN']
  },
  channel_agreement: {
    table: 'channel_partners',
    statusField: 'agreement_status',
    signedField: 'agreement_signed_at',
    stageField: 'pipeline_stage',
    nextStage: 'agreement_signed',
    partnerType: 'channel_partner',
    documentLabel: 'Channel Partner Agreement',
    // Channel partners get portal invite + Trolley
    postSigning: ['CP_AGREEMENT_SIGNED', 'CP_PORTAL_INVITE', 'CP_TROLLEY_SETUP', 'CP_AGREEMENT_SIGNED_ADMIN']
  },
  relationship_agreement: {
    table: 'relationship_partners',
    statusField: 'agreement_status',
    signedField: 'agreement_signed_at',
    stageField: 'pipeline_stage',
    nextStage: 'agreement_signed',
    partnerType: 'relationship_partner',
    documentLabel: 'Relationship Partner Agreement',
    // Relationship partners get portal invite + Trolley + future M365 provisioning
    postSigning: ['REL_AGREEMENT_SIGNED', 'REL_PORTAL_INVITE', 'REL_TROLLEY_SETUP', 'REL_AGREEMENT_SIGNED_ADMIN']
  },
}

// Process LOI device fields and create purchase request if needed
async function processLOIDeviceFields(
  partnerId: string,
  submissionData: Record<string, any>,
  partnerRecord: Record<string, any>
): Promise<void> {
  try {
    // Extract device fields from the signed form data
    // DocuSeal returns form fields in submitters[0].values or data.values
    const submitters = submissionData.submitters || []
    const firstSubmitter = submitters[0] || {}
    const formValues = firstSubmitter.values || submissionData.values || {}

    // Map DocuSeal field names to our database fields
    // These field names should match your DocuSeal LOI template
    const deviceOwnership = formValues.loi_device_ownership ||
      formValues.device_ownership ||
      formValues.equipment_ownership ||
      formValues['Device Ownership'] ||
      null

    const deviceCount = parseInt(formValues.loi_device_count ||
      formValues.device_count ||
      formValues.equipment_count ||
      formValues['Number of Devices'] ||
      '0', 10)

    const deviceType = formValues.loi_device_type ||
      formValues.device_type ||
      formValues.equipment_type ||
      formValues['Device Type'] ||
      'Access Point'

    const deviceNotes = formValues.loi_device_notes ||
      formValues.device_notes ||
      formValues.equipment_notes ||
      formValues['Equipment Notes'] ||
      null

    // Normalize ownership value
    const normalizedOwnership = deviceOwnership?.toLowerCase()?.replace(/\s+/g, '_') || 'not_specified'

    console.log(`[DocuSeal LOI] Device fields extracted:`, {
      ownership: normalizedOwnership,
      count: deviceCount,
      type: deviceType,
      notes: deviceNotes ? 'present' : 'none'
    })

    // Update location partner with device fields
    const partnerUpdates: Record<string, any> = {
      loi_device_ownership: normalizedOwnership,
      loi_device_count: deviceCount || null,
      loi_device_type: deviceType || null,
      loi_device_notes: deviceNotes || null,
      updated_at: new Date().toISOString()
    }

    await supabase
      .from('location_partners')
      .update(partnerUpdates)
      .eq('id', partnerId)

    console.log(`[DocuSeal LOI] Updated location partner ${partnerId} with device fields`)

    // Check if SkyYield is providing/purchasing equipment
    const skyyieldOwnership = ['skyyield', 'skyyield_purchase', 'skyyield_owned', 'company', 'company_owned']
    if (skyyieldOwnership.includes(normalizedOwnership) && deviceCount > 0) {
      // Get or create venue for this partner
      let venueId: string | null = null

      // First try to get existing venue
      const { data: existingVenue } = await supabase
        .from('venues')
        .select('id')
        .eq('location_partner_id', partnerId)
        .limit(1)
        .single()

      if (existingVenue) {
        venueId = existingVenue.id
      } else {
        // Create a default venue from partner data
        const { data: newVenue, error: venueError } = await supabase
          .from('venues')
          .insert({
            location_partner_id: partnerId,
            venue_name: partnerRecord.company_name || partnerRecord.dba_name || 'Primary Location',
            venue_type: 'Primary',
            address_line_1: partnerRecord.address_line_1 || partnerRecord.address,
            city: partnerRecord.city,
            state: partnerRecord.state,
            zip: partnerRecord.zip,
            status: 'pending',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .select('id')
          .single()

        if (venueError) {
          console.error('[DocuSeal LOI] Failed to create venue:', venueError)
        } else {
          venueId = newVenue?.id || null
          console.log(`[DocuSeal LOI] Created venue ${venueId} for partner ${partnerId}`)
        }
      }

      // Generate request number
      const requestNumber = `DPR-${Date.now().toString(36).toUpperCase()}`

      // Create device purchase request
      const { data: purchaseRequest, error: prError } = await supabase
        .from('device_purchase_requests')
        .insert({
          request_number: requestNumber,
          source: 'loi',
          source_document_id: submissionData.id || submissionData.submission_id,
          location_partner_id: partnerId,
          venue_id: venueId,
          product_name: deviceType,
          quantity: deviceCount,
          ownership: 'skyyield',
          status: 'pending_approval',
          requires_approval: true,
          urgency: 'normal',
          requested_by: 'system',
          requested_at: new Date().toISOString(),
          notes: deviceNotes || `Auto-created from LOI signing. Device ownership: ${normalizedOwnership}`,
          metadata: {
            loi_device_ownership: normalizedOwnership,
            loi_device_type: deviceType,
            loi_device_count: deviceCount,
            docuseal_submission_id: submissionData.id,
            partner_company: partnerRecord.company_name || partnerRecord.dba_name,
          },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single()

      if (prError) {
        console.error('[DocuSeal LOI] Failed to create device purchase request:', prError)
      } else {
        console.log(`[DocuSeal LOI] Created device purchase request ${requestNumber} for ${deviceCount}x ${deviceType}`)

        // Create admin task for approval
        const companyName = partnerRecord.company_name || partnerRecord.dba_name || 'Partner'
        await supabase.from('admin_tasks').insert({
          title: `Approve Device Purchase: ${companyName}`,
          description: `LOI signed with ${deviceCount}x ${deviceType} (SkyYield-owned). Review and approve the device purchase request.`,
          severity: 'high',
          partner_id: partnerId,
          partner_type: 'location_partner',
          due_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 3 days
          completion_type: 'user_complete',
          status: 'pending',
          source: 'loi_device_purchase',
          metadata: {
            device_purchase_request_id: purchaseRequest?.id,
            request_number: requestNumber,
            device_type: deviceType,
            device_count: deviceCount
          },
          created_at: new Date().toISOString()
        })

        console.log(`[DocuSeal LOI] Created admin task for device purchase approval`)

        // Log activity
        await supabase.from('activity_log').insert({
          entity_type: 'location_partner',
          entity_id: partnerId,
          entity_name: companyName,
          action: 'device_purchase_requested',
          action_category: 'equipment',
          description: `Device purchase request created from LOI: ${deviceCount}x ${deviceType}`,
          metadata: {
            request_number: requestNumber,
            device_type: deviceType,
            device_count: deviceCount,
            ownership: normalizedOwnership
          }
        })
      }
    } else if (normalizedOwnership === 'customer' || normalizedOwnership === 'customer_owned' || normalizedOwnership === 'partner') {
      // Customer owns equipment - just log it
      console.log(`[DocuSeal LOI] Customer-owned equipment for partner ${partnerId}, no purchase request needed`)

      await supabase.from('activity_log').insert({
        entity_type: 'location_partner',
        entity_id: partnerId,
        entity_name: partnerRecord.company_name || partnerRecord.dba_name,
        action: 'loi_device_ownership_set',
        action_category: 'equipment',
        description: `LOI signed with customer-owned equipment (${deviceCount}x ${deviceType})`,
        metadata: {
          ownership: normalizedOwnership,
          device_type: deviceType,
          device_count: deviceCount
        }
      })
    }
  } catch (error) {
    console.error('[DocuSeal LOI] Error processing device fields:', error)
    // Don't throw - we don't want to fail the webhook for this
  }
}

// Generate secure portal signup URL with token
async function generatePortalSignupUrl(partnerId: string, partnerType: string, email: string): Promise<string> {
  // Create a secure signup token
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

  // Store the invite token
  await supabase.from('portal_invites').insert({
    partner_id: partnerId,
    partner_type: partnerType,
    email: email,
    token: token,
    expires_at: expiresAt.toISOString(),
    status: 'pending',
    created_at: new Date().toISOString()
  })

  return `${APP_URL}/signup?token=${token}`
}

// Generate Trolley widget URL for payment setup
async function generateTrolleyWidgetUrl(partnerId: string, partnerType: string, email: string): Promise<string> {
  // Create a Trolley setup token
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) // 14 days

  // Store the Trolley setup request
  await supabase.from('trolley_setup_requests').insert({
    partner_id: partnerId,
    partner_type: partnerType,
    email: email,
    token: token,
    expires_at: expiresAt.toISOString(),
    status: 'pending',
    created_at: new Date().toISOString()
  })

  return `${APP_URL}/payment-setup?token=${token}`
}

// Trigger post-signing notifications
async function triggerPostSigningNotifications(
  notificationKeys: string[],
  partnerId: string,
  partnerType: string,
  partnerData: Record<string, any>,
  documentType: string
) {
  const email = partnerData.contact_email || partnerData.email || partnerData.work_email
  const contactName = partnerData.contact_name || partnerData.contact_full_name || partnerData.full_name || 'Partner'
  const companyName = partnerData.company_name || partnerData.business_name || contactName

  // Generate URLs for notifications that need them
  let portalSignupUrl = ''
  let trolleyWidgetUrl = ''

  // Check if any notification needs portal URL
  const needsPortalUrl = notificationKeys.some(key => key.includes('PORTAL_INVITE'))
  const needsTrolleyUrl = notificationKeys.some(key => key.includes('TROLLEY'))

  if (needsPortalUrl && email) {
    try {
      portalSignupUrl = await generatePortalSignupUrl(partnerId, partnerType, email)
    } catch (err) {
      console.error('[DocuSeal] Failed to generate portal signup URL:', err)
    }
  }

  if (needsTrolleyUrl && email) {
    try {
      trolleyWidgetUrl = await generateTrolleyWidgetUrl(partnerId, partnerType, email)
    } catch (err) {
      console.error('[DocuSeal] Failed to generate Trolley widget URL:', err)
    }
  }

  // Queue notifications for each key
  for (const notificationKey of notificationKeys) {
    try {
      // Get the notification template
      const { data: template } = await supabase
        .from('notification_templates')
        .select('*')
        .eq('notification_key', notificationKey)
        .eq('is_active', true)
        .single()

      if (!template) {
        console.log(`[DocuSeal] Notification template not found or inactive: ${notificationKey}`)
        continue
      }

      // Determine recipient
      const isAdminNotification = notificationKey.includes('_ADMIN')

      // Build notification data with variable substitutions
      const variables: Record<string, string> = {
        PARTNER_NAME: contactName,
        COMPANY_NAME: companyName,
        CONTACT_NAME: contactName,
        EMAIL: email || '',
        DOCUMENT_TYPE: documentType.replace(/_/g, ' '),
        PORTAL_URL: portalSignupUrl,
        SIGNUP_URL: portalSignupUrl,
        TROLLEY_URL: trolleyWidgetUrl,
        PAYMENT_SETUP_URL: trolleyWidgetUrl,
      }

      // Queue the notification
      await supabase.from('notification_queue').insert({
        notification_key: notificationKey,
        template_id: template.id,
        recipient_type: isAdminNotification ? 'admin' : 'partner',
        recipient_id: isAdminNotification ? null : partnerId,
        recipient_email: isAdminNotification ? null : email,
        partner_id: partnerId,
        partner_type: partnerType,
        variables: variables,
        status: 'pending',
        scheduled_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        metadata: {
          trigger: 'docuseal_webhook',
          document_type: documentType,
          triggered_at: new Date().toISOString()
        }
      })

      console.log(`[DocuSeal] Queued notification: ${notificationKey} for ${isAdminNotification ? 'admin' : partnerId}`)

      // Create admin task if template specifies
      if (template.creates_task && isAdminNotification) {
        const taskTitle = (template.task_title || `Follow up on ${documentType}`)
          .replace(/PARTNER_NAME/g, contactName)
          .replace(/COMPANY_NAME/g, companyName)

        await supabase.from('admin_tasks').insert({
          title: taskTitle,
          description: `Post-signing follow-up for ${companyName} (${partnerType})`,
          severity: template.task_severity || 'normal',
          partner_id: partnerId,
          partner_type: partnerType,
          due_date: template.task_due_days
            ? new Date(Date.now() + template.task_due_days * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
            : null,
          auto_expire_days: template.task_auto_expire_days,
          completion_type: template.task_completion_type || 'user_complete',
          status: 'pending',
          source: 'docuseal_webhook',
          created_at: new Date().toISOString()
        })

        console.log(`[DocuSeal] Created admin task: ${taskTitle}`)
      }
    } catch (err) {
      console.error(`[DocuSeal] Failed to queue notification ${notificationKey}:`, err)
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    // Verify webhook secret if configured
    if (WEBHOOK_SECRET) {
      const headerSecret = request.headers.get('X-Webhook-Secret')
      if (headerSecret !== WEBHOOK_SECRET) {
        console.error('Invalid DocuSeal webhook secret')
        return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 })
      }
    }

    const body = await request.json()
    const { event_type, data } = body
    const metadata = data?.metadata || {}
    const partnerId = metadata.partner_id
    const documentType = metadata.document_type

    if (!partnerId || !documentType) {
      return NextResponse.json({ message: 'Missing metadata' })
    }

    const config = DOC_CONFIG[documentType]
    if (!config) {
      return NextResponse.json({ message: 'Unknown document type' })
    }

    const updates: Record<string, any> = { updated_at: new Date().toISOString() }

    const signedAt = new Date().toISOString()
    let documentStatus = 'sent'

    if (event_type === 'form.completed' || event_type === 'submission.completed') {
      updates[config.statusField] = 'signed'
      updates[config.signedField] = signedAt
      if (config.nextStage) {
        updates[config.stageField] = config.nextStage
        updates.stage_entered_at = signedAt
      }
      if (config.activate) {
        updates.status = 'active'
        updates.activation_date = signedAt.split('T')[0]
      }
      documentStatus = 'completed'
      console.log(`[DocuSeal] Document signed - advancing ${config.table} ${partnerId} to ${config.nextStage}`)

      // Store to signed_documents table for Documents Library
      try {
        const submissionData = data || {}
        const submitters = submissionData.submitters || []
        const firstSubmitter = submitters[0] || {}

        await supabase.from('signed_documents').insert({
          partner_id: partnerId,
          partner_type: config.partnerType,
          document_type: documentType,
          document_name: config.documentLabel,
          docuseal_submission_id: submissionData.id || submissionData.submission_id,
          docuseal_slug: submissionData.slug,
          status: 'completed',
          signed_at: signedAt,
          download_url: submissionData.documents?.[0]?.url || submissionData.download_url,
          view_url: submissionData.embed_src || submissionData.view_url,
          signer_email: firstSubmitter.email || metadata.signer_email,
          signer_name: firstSubmitter.name || metadata.signer_name,
          signer_ip: firstSubmitter.ip,
          metadata: {
            submission_id: submissionData.id,
            template_id: submissionData.template_id,
            source: submissionData.source,
            completed_at: submissionData.completed_at || signedAt,
          }
        })
        console.log(`[DocuSeal] Document stored in signed_documents for ${partnerId}`)
      } catch (docError) {
        console.error('[DocuSeal] Failed to store signed document:', docError)
        // Don't fail the webhook - document signing was successful
      }
    } else if (event_type === 'form.viewed') {
      updates[config.statusField] = 'viewed'
      documentStatus = 'viewed'
      console.log(`[DocuSeal] Document viewed by ${config.table} ${partnerId}`)
    } else if (event_type === 'form.sent') {
      updates[config.statusField] = 'sent'
      documentStatus = 'sent'
      console.log(`[DocuSeal] Document sent to ${config.table} ${partnerId}`)
    }

    // Capture previous stage before update (for stage change automations)
    let previousStage: string | null = null
    if (config.nextStage) {
      const { data: currentRecord } = await supabase
        .from(config.table)
        .select(config.stageField)
        .eq('id', partnerId)
        .single()
      previousStage = (currentRecord as unknown as Record<string, unknown>)?.[config.stageField] as string || null
    }

    // Get partner record with all needed fields for notifications
    const { data: record } = await supabase
      .from(config.table)
      .update(updates)
      .eq('id', partnerId)
      .select('*, company_name, business_name, contact_name, contact_full_name, full_name, contact_email, email, work_email, dba_name, address_line_1, address, city, state, zip')
      .single()

    // Process LOI device fields when LOI is signed
    if (documentType === 'loi' && documentStatus === 'completed' && record) {
      try {
        await processLOIDeviceFields(partnerId, data || {}, record)
        console.log(`[DocuSeal] LOI device fields processed for ${partnerId}`)
      } catch (loiError) {
        console.error('[DocuSeal] Error processing LOI device fields:', loiError)
        // Don't fail the webhook - document processing was successful
      }
    }

    // Determine entity type from table name
    const entityTypeMap: Record<string, string> = {
      location_partners: 'location_partner',
      referral_partners: 'referral_partner',
      channel_partners: 'channel_partner',
      relationship_partners: 'relationship_partner',
      contractors: 'contractor',
      employees: 'employee',
    }
    const entityType = entityTypeMap[config.table] || 'partner'

    const actionType = event_type.split('.')[1] // completed, viewed, sent
    const docLabel = documentType.replace(/_/g, ' ').toUpperCase()

    await supabase.from('activity_log').insert([{
      entity_type: entityType,
      entity_id: partnerId,
      entity_name: record?.company_name || record?.contact_name || record?.contact_full_name || record?.full_name,
      action: `document_${actionType}`,
      action_category: 'docuseal',
      description: actionType === 'completed'
        ? `${docLabel} signed - advanced to ${config.nextStage || 'next stage'}`
        : `${docLabel} ${actionType}`,
      metadata: {
        document_type: documentType,
        new_stage: config.nextStage,
        activated: config.activate && actionType === 'completed',
      }
    }])

    // ═══════════════════════════════════════════════════════
    // TRIGGER STAGE CHANGE AUTOMATIONS
    // ═══════════════════════════════════════════════════════
    if (config.nextStage && previousStage && previousStage !== config.nextStage) {
      try {
        await onStageChange({
          partnerId,
          partnerType: config.partnerType,
          fromStage: previousStage,
          toStage: config.nextStage,
          changedBy: 'webhook:docuseal',
        })
        console.log(`[DocuSeal] Stage change automation triggered: ${previousStage} → ${config.nextStage}`)
      } catch (stageChangeError) {
        console.error('[DocuSeal] Error triggering stage change automation:', stageChangeError)
        // Don't fail the webhook - stage change was successful
      }
    }

    // Trigger post-signing onboarding notifications
    if (documentStatus === 'completed' && config.postSigning && config.postSigning.length > 0 && record) {
      try {
        await triggerPostSigningNotifications(
          config.postSigning,
          partnerId,
          config.partnerType,
          record,
          documentType
        )
        console.log(`[DocuSeal] Post-signing notifications triggered for ${partnerId}`)
      } catch (notifyError) {
        console.error('[DocuSeal] Failed to trigger post-signing notifications:', notifyError)
        // Don't fail the webhook - document processing was successful
      }
    }

    // Auto-complete related tasks when document is signed
    if (documentStatus === 'completed') {
      const docTaskMap: Record<string, string[]> = {
        'loi': ['LP_013', 'LP_014', 'LP_015'],           // LOI signing tasks
        'contract': ['LP_030', 'LP_031', 'LP_032'],      // Contract signing tasks
        'agreement': ['RP_005', 'RP_006'],               // Referral partner agreement tasks
        'partner_agreement': ['RP_005', 'RP_006'],       // Partner agreement tasks
        'contractor_agreement': ['CON_004', 'CON_005'], // Contractor agreement tasks
        'offer_letter': ['EMP_003', 'EMP_004'],          // Offer letter tasks
        'noncompete': ['EMP_005', 'EMP_006'],            // Non-compete tasks
        'channel_agreement': ['CP_004', 'CP_005'],       // Channel partner agreement tasks
        'relationship_agreement': ['REL_004', 'REL_005'], // Relationship partner agreement tasks
      }
      const tasksToComplete = docTaskMap[documentType] || []
      for (const notificationKey of tasksToComplete) {
        try {
          await autoCompleteTasks(entityType, partnerId, notificationKey)
          console.log(`[DocuSeal] Auto-completed task ${notificationKey} for ${partnerId}`)
        } catch (taskErr) {
          console.error(`[DocuSeal] Failed to auto-complete task ${notificationKey}:`, taskErr)
        }
      }
    }

    // Process dynamic task completion triggers based on template configuration
    if (actionType === 'completed') {
      await onWebhookEvent(entityType, partnerId, 'docuseal_signed')

      // Complete tasks waiting for document_signed action
      const { completed } = await completeTasksByAction({
        entity_id: partnerId,
        entity_type: entityType,
        completion_action: 'document_signed',
        completed_by: 'docuseal_webhook'
      })
      if (completed > 0) {
        console.log(`[DocuSeal] Auto-completed ${completed} tasks waiting for document_signed`)
      }
    } else if (actionType === 'viewed') {
      await onWebhookEvent(entityType, partnerId, 'docuseal_viewed')
    }

    // ═══════════════════════════════════════════════════════
    // TRIGGER AUTOMATIONS ENGINE
    // ═══════════════════════════════════════════════════════
    // Runs in parallel with existing notification/task logic.
    // Both systems will fire during testing phase.
    // Remove legacy logic after automations are verified.

    const automationEventMap: Record<string, string> = {
      'form.completed': 'form.completed',
      'submission.completed': 'form.completed',
      'form.sent': 'form.sent',
      'form.viewed': 'form.viewed',
    }

    const automationEvent = automationEventMap[event_type]
    if (automationEvent) {
      try {
        const automationResults = await triggerWebhookAutomation(
          'docuseal',
          automationEvent,
          partnerId,
          config.partnerType,
          {
            company_name: record?.company_name || record?.business_name || record?.dba_name || '',
            contact_name: record?.contact_name || record?.contact_full_name || record?.full_name || '',
            contact_email: record?.contact_email || record?.email || record?.work_email || '',
            first_name: (record?.contact_name || record?.contact_full_name || record?.full_name || '').split(' ')[0],
            document_type: documentType,
            document_label: config.documentLabel,
            stage: record?.stage || record?.pipeline_stage || '',
            city: record?.city || record?.company_city || '',
            state: record?.state || record?.company_state || '',
            partner_id: partnerId,
            partner_type: config.partnerType,
          },
          { document_type: documentType }
        )
        console.log(`[DocuSeal] Automations engine ran ${automationResults.length} automations for ${automationEvent}`)
        for (const result of automationResults) {
          if (!result.success) {
            console.error(`[DocuSeal] Automation "${result.automationName}" failed:`, result.error)
          }
        }
      } catch (automationError) {
        console.error('[DocuSeal] Error running automations:', automationError)
        // Don't fail the webhook — automation errors must not block document processing
      }
    }

    return NextResponse.json({ success: true, partnerId })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({ status: 'DocuSeal webhook active' })
}