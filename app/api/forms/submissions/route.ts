// app/api/forms/submissions/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendNotification, sendAdminNotification } from '@/lib/notifications'
import { DEFAULT_FIELD_MAPPINGS, resolveFields } from '@/lib/utils/field-resolver'
import { createPartnerRecord, resolveReferralCode } from '@/lib/partners/create-partner'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
)

// Auto-complete tasks when partner submits a form (checks notification_templates settings)
async function autoCompleteInviteTasks(partnerId: string, partnerType: string) {
  try {
    // Find pending tasks that should auto-complete on form_submitted
    const { data: tasks, error } = await supabase
      .from('user_activities')
      .select('id, notification_key, task_completion_action')
      .eq('entity_type', partnerType)
      .eq('entity_id', partnerId)
      .eq('activity_type', 'task')
      .eq('status', 'pending')

    if (error || !tasks || tasks.length === 0) return

    // Get template settings to check which tasks should auto-complete
    const notificationKeys = tasks.map(t => t.notification_key).filter(Boolean)

    if (notificationKeys.length === 0) return

    const { data: templates } = await supabase
      .from('notification_templates')
      .select('notification_key, task_completion_type, task_completion_action')
      .in('notification_key', notificationKeys)
      .eq('task_completion_type', 'auto_action')
      .eq('task_completion_action', 'form_submitted')

    if (!templates || templates.length === 0) return

    const keysToComplete = templates.map(t => t.notification_key)
    const taskIdsToComplete = tasks
      .filter(t => t.notification_key && keysToComplete.includes(t.notification_key))
      .map(t => t.id)

    if (taskIdsToComplete.length === 0) return

    // Mark tasks as completed
    const { error: updateError } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completion_type: 'auto_action',
        completion_note: 'Auto-completed: Partner submitted application form'
      })
      .in('id', taskIdsToComplete)

    if (updateError) {
      console.error('[Form Submission] Failed to auto-complete tasks:', updateError)
    } else {
      console.log(`[Form Submission] Auto-completed ${taskIdsToComplete.length} tasks for ${partnerType} ${partnerId}`)
    }
  } catch (err) {
    console.error('[Form Submission] Error auto-completing tasks:', err)
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const formId = searchParams.get('formId') || searchParams.get('form_id')
  const status = searchParams.get('status')
  const id = searchParams.get('id')
  const draft = searchParams.get('draft')
  const partnerId = searchParams.get('partner_id')

  console.log('[form_submissions GET] Request:', { formId, status, id, draft, partnerId })

  try {
    // Fetch a specific draft for a form+partner combination
    if (draft === 'true' && formId && partnerId) {
      const { data: draftSubmission, error } = await supabase
        .from('form_submissions')
        .select('*')
        .eq('form_id', formId)
        .eq('partner_id', partnerId)
        .eq('status', 'draft')
        .order('updated_at', { ascending: false })
        .limit(1)
        .single()

      if (error || !draftSubmission) {
        return NextResponse.json({ draft: null })
      }
      return NextResponse.json({ draft: draftSubmission })
    }

    if (id) {
      const { data, error } = await supabase
        .from('form_submissions')
        .select('*')
        .eq('id', id)
        .single()

      if (error || !data) {
        return NextResponse.json({ error: 'Submission not found' }, { status: 404 })
      }
      return NextResponse.json({ submission: data })
    }

    let query = supabase
      .from('form_submissions')
      .select('*')
      .neq('status', 'archived') // Exclude archived submissions
      .order('created_at', { ascending: false })

    if (formId) query = query.eq('form_id', formId)
    if (status && status !== 'all') query = query.eq('status', status)

    const { data: submissions, error } = await query

    if (error) {
      console.error('[form_submissions GET] Error:', error)
      return NextResponse.json({ error: 'Failed to fetch submissions' }, { status: 500 })
    }

    const { data: allSubmissions } = await supabase
      .from('form_submissions')
      .select('status, processed')
      .neq('status', 'archived')

    const stats = {
      total: allSubmissions?.length || 0,
      new: allSubmissions?.filter(s => s.status === 'new' || (!s.status && !s.processed)).length || 0,
      reviewed: allSubmissions?.filter(s => s.status === 'reviewed').length || 0,
      approved: allSubmissions?.filter(s => s.status === 'approved' || s.processed === true).length || 0,
      rejected: allSubmissions?.filter(s => s.status === 'rejected').length || 0,
    }

    console.log('[form_submissions GET] Returning:', { count: submissions?.length, stats })
    return NextResponse.json({ submissions: submissions || [], stats })
  } catch (error: any) {
    console.error('[form_submissions GET] Error:', error)
    return NextResponse.json({ error: 'Failed to fetch submissions' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      formId, form_id,
      formName, formSlug, formType,
      data,
      submittedBy, submitted_by,
      is_draft,
      partner_id,
      partner_type
    } = body

    const actualFormId = formId || form_id
    const actualSubmittedBy = submittedBy || submitted_by

    if (!actualFormId || !data) {
      return NextResponse.json({ error: 'Form ID and data required' }, { status: 400 })
    }

    const { data: formRecord } = await supabase
      .from('forms')
      .select('form_type, pipeline_table, pipeline_stage, name, slug, field_mapping')
      .or(`id.eq.${actualFormId},slug.eq.${formSlug || actualFormId}`)
      .single()

    const actualFormType = formRecord?.form_type || formType || partner_type || null

    const fieldMapping = formRecord?.field_mapping && Object.keys(formRecord.field_mapping).length > 0
      ? formRecord.field_mapping
      : DEFAULT_FIELD_MAPPINGS[actualFormType || ''] || {}

    // Check if there's an existing draft for this form+partner
    let existingDraftId = null
    if (partner_id) {
      const { data: existingDraft } = await supabase
        .from('form_submissions')
        .select('id')
        .eq('form_id', actualFormId)
        .eq('partner_id', partner_id)
        .eq('status', 'draft')
        .limit(1)
        .single()

      if (existingDraft) {
        existingDraftId = existingDraft.id
      }
    }

    if (is_draft) {
      // Save as draft - don't create pipeline records
      const draftRecord = {
        form_id: actualFormId,
        form_name: formName || formRecord?.name || 'Unknown Form',
        form_slug: formSlug || formRecord?.slug,
        form_type: actualFormType,
        data: data,
        name: data.contact_name || data.name || data.full_name || `${data.first_name || ''} ${data.last_name || ''}`.trim() || null,
        email: data.email || data.contact_email || null,
        submitted_by: actualSubmittedBy || null,
        partner_id: partner_id || null,
        partner_type: partner_type || actualFormType || null,
        status: 'draft',
        processed: false,
        pipeline_type: actualFormType,
        updated_at: new Date().toISOString(),
      }

      let submission
      if (existingDraftId) {
        // Update existing draft
        const { data: updated, error } = await supabase
          .from('form_submissions')
          .update(draftRecord)
          .eq('id', existingDraftId)
          .select()
          .single()

        if (error) {
          console.error('[form_submissions POST] Draft update error:', error)
          return NextResponse.json({ error: 'Failed to update draft' }, { status: 500 })
        }
        submission = updated
      } else {
        // Create new draft
        const { data: created, error } = await supabase
          .from('form_submissions')
          .insert({ ...draftRecord, submitted_at: new Date().toISOString() })
          .select()
          .single()

        if (error) {
          console.error('[form_submissions POST] Draft create error:', error)
          return NextResponse.json({ error: 'Failed to save draft' }, { status: 500 })
        }
        submission = created
      }

      return NextResponse.json({
        submission,
        is_draft: true,
        message: 'Draft saved successfully'
      }, { status: 200 })
    }

    // Regular submission - not a draft
    const submissionRecord = {
      form_id: actualFormId,
      form_name: formName || formRecord?.name || 'Unknown Form',
      form_slug: formSlug || formRecord?.slug,
      form_type: actualFormType,
      data: data,
      name: data.contact_name || data.name || data.full_name || `${data.first_name || ''} ${data.last_name || ''}`.trim() || null,
      email: data.email || data.contact_email || null,
      submitted_at: new Date().toISOString(),
      submitted_by: actualSubmittedBy || null,
      status: 'new',
      processed: false,
      pipeline_type: actualFormType,
      partner_id: partner_id || null,
      partner_type: partner_type || actualFormType || null,
    }

    let submission
    if (existingDraftId) {
      // Update existing draft to become a real submission
      const { data: updated, error } = await supabase
        .from('form_submissions')
        .update(submissionRecord)
        .eq('id', existingDraftId)
        .select()
        .single()

      if (error) {
        console.error('[form_submissions POST] Draft finalize error:', error)
        return NextResponse.json({ error: 'Failed to submit form' }, { status: 500 })
      }
      submission = updated
    } else {
      // Create new submission
      const { data: created, error } = await supabase
        .from('form_submissions')
        .insert(submissionRecord)
        .select()
        .single()

      if (error) {
        console.error('[form_submissions POST] Error:', error)
        return NextResponse.json({ error: 'Failed to create submission' }, { status: 500 })
      }
      submission = created
    }

    // Create pipeline records for non-draft submissions
    let pipelineRecord = null
    if (actualFormType === 'location_partner') {
      pipelineRecord = await createLocationPartner(data, submission.id, fieldMapping)
    } else if (actualFormType === 'referral_partner') {
      pipelineRecord = await createReferralPartner(data, submission.id, fieldMapping)
    } else if (actualFormType === 'channel_partner') {
      pipelineRecord = await createChannelPartner(data, submission.id, fieldMapping)
    } else if (actualFormType === 'relationship_partner') {
      pipelineRecord = await createRelationshipPartner(data, submission.id, fieldMapping)
    } else if (actualFormType === 'contractor') {
      pipelineRecord = await createContractor(data, submission.id, fieldMapping)
    } else if (actualFormType === 'employee') {
      pipelineRecord = await createEmployee(data, submission.id, fieldMapping)
    }

    if (pipelineRecord) {
      await supabase
        .from('form_submissions')
        .update({
          pipeline_id: pipelineRecord.id,
          created_entity_type: actualFormType,
          created_entity_id: pipelineRecord.id,
        })
        .eq('id', submission.id)

      // Auto-complete any pending INVITE_SENT tasks (based on template settings)
      await autoCompleteInviteTasks(pipelineRecord.id, actualFormType)
    }

    // Update partner record if this was an internal form submission
    if (partner_id && partner_type) {
      const tableMap: Record<string, string> = {
        location_partner: 'location_partners',
        referral_partner: 'referral_partners',
        channel_partner: 'channel_partners',
        relationship_partner: 'relationship_partners',
        contractor: 'contractors',
        employee: 'employees',
      }
      const tableName = tableMap[partner_type]
      if (tableName) {
        // Mark the stage form as completed
        const stageFormKey = `${formRecord?.pipeline_stage || 'form'}_form`
        await supabase
          .from(tableName)
          .update({
            [`${stageFormKey}_status`]: 'completed',
            [`${stageFormKey}_completed_at`]: new Date().toISOString(),
            [`${stageFormKey}_submission_id`]: submission.id,
            updated_at: new Date().toISOString(),
          })
          .eq('id', partner_id)
      }
    }

    return NextResponse.json({
      submission,
      pipelineRecord,
      message: 'Submission received successfully'
    }, { status: 201 })
  } catch (error: any) {
    console.error('[form_submissions POST] Error:', error)
    // Pass through specific error messages from createPartnerRecord
    const errorMessage = error.message || 'Failed to submit form'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, status, notes, processed } = body

    if (!id) return NextResponse.json({ error: 'Submission ID required' }, { status: 400 })

    const updates: Record<string, any> = { updated_at: new Date().toISOString() }
    if (status !== undefined) updates.status = status
    if (notes !== undefined) updates.notes = notes
    if (processed !== undefined) updates.processed = processed

    const { data, error } = await supabase
      .from('form_submissions')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) return NextResponse.json({ error: 'Failed to update submission' }, { status: 500 })
    return NextResponse.json({ submission: data })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update submission' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Submission ID required' }, { status: 400 })

  const { error } = await supabase.from('form_submissions').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Failed to delete submission' }, { status: 500 })
  return NextResponse.json({ success: true })
}

async function createLocationPartner(data: Record<string, any>, submissionId: string, fieldMapping: Record<string, string[]>) {
  // Resolve referral code if provided
  const referralCode = data.referred_by_code || data.referral_code || data.ref
  let referredByPartnerId = data.referred_by_partner_id || null
  if (!referredByPartnerId && referralCode) {
    referredByPartnerId = await resolveReferralCode(referralCode)
  }

  const result = await createPartnerRecord({
    partnerType: 'location_partner',
    data,
    fieldMapping,
    submissionId,
    referredByPartnerId: referredByPartnerId || undefined,
  })

  if (!result.success) throw new Error(result.error)

  const newPartner = result.partner
  const partnerId = result.partnerId!
  const firstName = newPartner.contact_first_name || newPartner.first_name
  const contactName = `${newPartner.contact_first_name || ''} ${newPartner.contact_last_name || ''}`.trim()
  const contactEmail = newPartner.contact_email

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTO-COMPLETE INVITE_SENT TASK (partner submitted their application)
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    const { error: completeError } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completion_type: 'auto',
        completion_note: 'Partner submitted application form'
      })
      .eq('entity_id', newPartner.id)
      .eq('notification_key', 'LP_INVITE_SENT')
      .eq('status', 'pending')

    if (completeError) {
      console.error('[FormSubmission] Failed to complete LP_INVITE_SENT task:', completeError)
    } else {
      console.log(`[FormSubmission] Auto-completed LP_INVITE_SENT task for ${partnerId}`)
    }
  } catch (err) {
    console.error('[FormSubmission] Error completing LP_INVITE_SENT task:', err)
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TRIGGER NOTIFICATIONS FOR NEW APPLICATION
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    const notificationData = {
      partner_name: firstName || contactName,
      company_name: newPartner.company_legal_name || null,
      email: contactEmail,
      phone: newPartner.contact_phone || null,
      partner_id: partnerId,
      submitted_at: new Date().toISOString(),
    }

    await sendAdminNotification('LP_001', 'location_partner', newPartner.id, notificationData)
    console.log(`[FormSubmission] Sent LP_001 admin notification for ${partnerId}`)

    await sendNotification('LP_002', 'location_partner', newPartner.id, notificationData)
    console.log(`[FormSubmission] Sent LP_002 partner notification for ${partnerId}`)

  } catch (notifyError) {
    console.error('[FormSubmission] Failed to send LP notifications:', notifyError)
  }

  return newPartner
}

async function createReferralPartner(data: Record<string, any>, submissionId: string, fieldMapping: Record<string, string[]>) {
  const referralCode = data.referred_by_code || data.referral_code || data.ref
  const referredByPartnerId = referralCode ? await resolveReferralCode(referralCode) : null

  const result = await createPartnerRecord({
    partnerType: 'referral_partner',
    data,
    fieldMapping,
    submissionId,
    referredByPartnerId: referredByPartnerId || undefined,
  })

  if (!result.success) throw new Error(result.error)

  const newPartner = result.partner
  const partnerId = result.partnerId!
  const contactName = newPartner.contact_name
  const firstName = newPartner.first_name
  const contactEmail = newPartner.contact_email
  const generatedReferralCode = newPartner.referral_code

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTO-COMPLETE INVITE_SENT TASK (partner submitted their application)
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    const { error: completeError } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completion_type: 'auto',
        completion_note: 'Partner submitted application form'
      })
      .eq('entity_id', newPartner.id)
      .eq('notification_key', 'RP_INVITE_SENT')
      .eq('status', 'pending')

    if (completeError) {
      console.error('[FormSubmission] Failed to complete RP_INVITE_SENT task:', completeError)
    } else {
      console.log(`[FormSubmission] Auto-completed RP_INVITE_SENT task for ${partnerId}`)
    }
  } catch (err) {
    console.error('[FormSubmission] Error completing RP_INVITE_SENT task:', err)
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TRIGGER NOTIFICATIONS FOR NEW APPLICATION
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    const notificationData = {
      partner_name: firstName || contactName,
      company_name: newPartner.company_name || null,
      email: contactEmail,
      phone: newPartner.contact_phone || null,
      partner_id: partnerId,
      referral_code: generatedReferralCode,
      submitted_at: new Date().toISOString(),
    }

    await sendAdminNotification('RP_001', 'referral_partner', newPartner.id, notificationData)
    console.log(`[FormSubmission] Sent RP_001 admin notification for ${partnerId}`)

    await sendNotification('RP_002', 'referral_partner', newPartner.id, notificationData)
    console.log(`[FormSubmission] Sent RP_002 partner notification for ${partnerId}`)

  } catch (notifyError) {
    console.error('[FormSubmission] Failed to send RP notifications:', notifyError)
  }

  return newPartner
}

async function createContractor(data: Record<string, any>, submissionId: string, fieldMapping: Record<string, string[]>) {
  const result = await createPartnerRecord({
    partnerType: 'contractor',
    data,
    fieldMapping,
    submissionId,
  })

  if (!result.success) throw new Error(result.error)

  const newContractor = result.partner
  const contractorId = result.partnerId!
  const legalName = newContractor.legal_name
  const firstName = newContractor.first_name
  const contactEmail = newContractor.contact_email

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTO-COMPLETE INVITE_SENT TASK (contractor submitted their application)
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    const { error: completeError } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completion_type: 'auto',
        completion_note: 'Contractor submitted application form'
      })
      .eq('entity_id', newContractor.id)
      .eq('notification_key', 'CON_INVITE_SENT')
      .eq('status', 'pending')

    if (completeError) {
      console.error('[FormSubmission] Failed to complete CON_INVITE_SENT task:', completeError)
    } else {
      console.log(`[FormSubmission] Auto-completed CON_INVITE_SENT task for ${contractorId}`)
    }
  } catch (err) {
    console.error('[FormSubmission] Error completing CON_INVITE_SENT task:', err)
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TRIGGER NOTIFICATIONS FOR NEW APPLICATION
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    const notificationData = {
      contractor_name: firstName || legalName,
      full_name: legalName,
      email: contactEmail,
      phone: newContractor.contact_phone || null,
      contractor_id: contractorId,
      service_area: newContractor.service_area || null,
      submitted_at: new Date().toISOString(),
    }

    await sendAdminNotification('CON_001', 'contractor', newContractor.id, notificationData)
    console.log(`[FormSubmission] Sent CON_001 admin notification for ${contractorId}`)

    await sendNotification('CON_002', 'contractor', newContractor.id, notificationData)
    console.log(`[FormSubmission] Sent CON_002 contractor notification for ${contractorId}`)

  } catch (notifyError) {
    console.error('[FormSubmission] Failed to send CON notifications:', notifyError)
  }

  return newContractor
}

async function createChannelPartner(data: Record<string, any>, submissionId: string, fieldMapping: Record<string, string[]>) {
  const result = await createPartnerRecord({
    partnerType: 'channel_partner',
    data,
    fieldMapping,
    submissionId,
  })

  if (!result.success) throw new Error(result.error)

  const newPartner = result.partner
  const partnerId = result.partnerId!
  const contactName = newPartner.contact_name
  const firstName = newPartner.first_name
  const contactEmail = newPartner.contact_email

  try {
    const { error: completeError } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completion_type: 'auto',
        completion_note: 'Partner submitted application form'
      })
      .eq('entity_id', newPartner.id)
      .eq('notification_key', 'CP_INVITE_SENT')
      .eq('status', 'pending')

    if (!completeError) {
      console.log(`[FormSubmission] Auto-completed CP_INVITE_SENT task for ${partnerId}`)
    }
  } catch (err) {
    console.error('[FormSubmission] Error completing CP_INVITE_SENT task:', err)
  }

  try {
    const notificationData = {
      partner_name: firstName || contactName,
      company_name: newPartner.company_name || null,
      email: contactEmail,
      phone: newPartner.contact_phone || null,
      partner_id: partnerId,
      submitted_at: new Date().toISOString(),
    }

    await sendAdminNotification('CP_001', 'channel_partner', newPartner.id, notificationData)
    console.log(`[FormSubmission] Sent CP_001 admin notification for ${partnerId}`)

    await sendNotification('CP_002', 'channel_partner', newPartner.id, notificationData)
    console.log(`[FormSubmission] Sent CP_002 partner notification for ${partnerId}`)
  } catch (notifyError) {
    console.error('[FormSubmission] Failed to send CP notifications:', notifyError)
  }

  return newPartner
}

async function createRelationshipPartner(data: Record<string, any>, submissionId: string, fieldMapping: Record<string, string[]>) {
  const result = await createPartnerRecord({
    partnerType: 'relationship_partner',
    data,
    fieldMapping,
    submissionId,
  })

  if (!result.success) throw new Error(result.error)

  const newPartner = result.partner
  const partnerId = result.partnerId!
  const contactName = newPartner.contact_name
  const firstName = newPartner.first_name
  const contactEmail = newPartner.contact_email

  try {
    const { error: completeError } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completion_type: 'auto',
        completion_note: 'Partner submitted application form'
      })
      .eq('entity_id', newPartner.id)
      .eq('notification_key', 'REL_INVITE_SENT')
      .eq('status', 'pending')

    if (!completeError) {
      console.log(`[FormSubmission] Auto-completed REL_INVITE_SENT task for ${partnerId}`)
    }
  } catch (err) {
    console.error('[FormSubmission] Error completing REL_INVITE_SENT task:', err)
  }

  try {
    const notificationData = {
      partner_name: firstName || contactName,
      company_name: newPartner.company_name || null,
      email: contactEmail,
      phone: newPartner.contact_phone || null,
      partner_id: partnerId,
      submitted_at: new Date().toISOString(),
    }

    await sendAdminNotification('REL_001', 'relationship_partner', newPartner.id, notificationData)
    console.log(`[FormSubmission] Sent REL_001 admin notification for ${partnerId}`)

    await sendNotification('REL_002', 'relationship_partner', newPartner.id, notificationData)
    console.log(`[FormSubmission] Sent REL_002 partner notification for ${partnerId}`)
  } catch (notifyError) {
    console.error('[FormSubmission] Failed to send REL notifications:', notifyError)
  }

  return newPartner
}

async function createEmployee(data: Record<string, any>, submissionId: string, fieldMapping: Record<string, string[]>) {
  const result = await createPartnerRecord({
    partnerType: 'employee',
    data,
    fieldMapping,
    submissionId,
  })

  if (!result.success) throw new Error(result.error)

  let newEmployee = result.partner
  const employeeId = result.partnerId!

  // Handle "Admin adds user → user fills out form" flow:
  // If createPartnerRecord returned an existing record to update, merge form data into it
  if (result.existingRecordToUpdate) {
    const resolved = resolveFields(data, fieldMapping || {})
    const updateData: Record<string, any> = {
      first_name: resolved.first_name || data.first_name || newEmployee.first_name,
      last_name: resolved.last_name || data.last_name || newEmployee.last_name,
      phone: resolved.phone || resolved.contact_phone || data.phone || newEmployee.phone,
      job_title: data.job_title || data.position || newEmployee.job_title,
      department: data.department || newEmployee.department,
      employment_type: data.employment_type || newEmployee.employment_type,
      address_street: resolved.address_street || data.address_street || null,
      address_city: resolved.address_city || resolved.city || data.city || null,
      address_state: resolved.address_state || resolved.state || data.state || null,
      address_zip: resolved.address_zip || resolved.zip || data.zip || null,
      address_country: resolved.address_country || resolved.country || data.country || null,
      date_of_birth: resolved.date_of_birth || data.date_of_birth || null,
      ssn_last_four: resolved.ssn_last_four || data.ssn_last_four || null,
      form_completed_at: new Date().toISOString(),
      onboarding_complete: true,
      updated_at: new Date().toISOString(),
    }

    // Remove null/undefined values to avoid overwriting existing data
    for (const key of Object.keys(updateData)) {
      if (updateData[key] === null || updateData[key] === undefined) {
        delete updateData[key]
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from('employees')
      .update(updateData)
      .eq('id', result.existingRecordToUpdate)
      .select()
      .single()

    if (updateError) {
      console.error('[FormSubmission] Error updating admin-created employee with form data:', updateError)
      throw new Error(`Failed to update employee record: ${updateError.message}`)
    }

    newEmployee = updated
    console.log(`[FormSubmission] Updated admin-created employee ${employeeId} with form data`)
  }
  const firstName = newEmployee.first_name
  const lastName = newEmployee.last_name
  const fullName = `${firstName || ''} ${lastName || ''}`.trim()

  try {
    const { error: completeError } = await supabase
      .from('user_activities')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completion_type: 'auto',
        completion_note: 'Employee submitted application form'
      })
      .eq('entity_id', newEmployee.id)
      .eq('notification_key', 'EMP_INVITE_SENT')
      .eq('status', 'pending')

    if (!completeError) {
      console.log(`[FormSubmission] Auto-completed EMP_INVITE_SENT task for ${employeeId}`)
    }
  } catch (err) {
    console.error('[FormSubmission] Error completing EMP_INVITE_SENT task:', err)
  }

  try {
    const notificationData = {
      employee_name: firstName || fullName,
      full_name: fullName,
      email: newEmployee.email || null,
      phone: newEmployee.phone || null,
      employee_id: employeeId,
      job_title: newEmployee.job_title || null,
      submitted_at: new Date().toISOString(),
    }

    await sendAdminNotification('EMP_001', 'employee', newEmployee.id, notificationData)
    console.log(`[FormSubmission] Sent EMP_001 admin notification for ${employeeId}`)

    await sendNotification('EMP_002', 'employee', newEmployee.id, notificationData)
    console.log(`[FormSubmission] Sent EMP_002 employee notification for ${employeeId}`)
  } catch (notifyError) {
    console.error('[FormSubmission] Failed to send EMP notifications:', notifyError)
  }

  return newEmployee
}
