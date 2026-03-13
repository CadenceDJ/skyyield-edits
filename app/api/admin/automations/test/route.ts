import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const partnerTableMap: Record<string, { table: string; stageField: string }> = {
  location_partner: { table: 'location_partners', stageField: 'stage' },
  referral_partner: { table: 'referral_partners', stageField: 'pipeline_stage' },
  channel_partner: { table: 'channel_partners', stageField: 'pipeline_stage' },
  relationship_partner: { table: 'relationship_partners', stageField: 'pipeline_stage' },
  contractor: { table: 'contractors', stageField: 'pipeline_stage' },
  employee: { table: 'employees', stageField: 'pipeline_stage' },
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { automationId, partnerId, partnerType } = await request.json()

    if (!automationId) {
      return NextResponse.json({ error: 'automationId is required' }, { status: 400 })
    }

    // Fetch the automation
    const { data: automation, error: autoError } = await supabase
      .from('automations')
      .select('*')
      .eq('id', automationId)
      .single()

    if (autoError || !automation) {
      return NextResponse.json({ error: 'Automation not found' }, { status: 404 })
    }

    // Determine partner type from automation workflow
    const effectivePartnerType = partnerType || automation.workflow
    const config = partnerTableMap[effectivePartnerType]

    let partnerData: any = null
    const conditionResults: Array<{ field: string; operator: string; expected: any; actual: any; passed: boolean }> = []

    // Fetch partner data if partnerId provided
    if (partnerId && config) {
      const { data: partner } = await supabase
        .from(config.table)
        .select('*')
        .eq('id', partnerId)
        .single()

      partnerData = partner
    }

    // Build variables (use partner data or dummy)
    const variables: Record<string, any> = partnerData ? {
      company_name: partnerData.company_name || partnerData.business_name || partnerData.dba_name || 'Test Company',
      contact_name: partnerData.contact_name || partnerData.contact_full_name || partnerData.full_name || 'Test Contact',
      contact_email: partnerData.contact_email || partnerData.email || partnerData.work_email || 'test@example.com',
      first_name: (partnerData.contact_name || partnerData.contact_full_name || partnerData.full_name || 'Test').split(' ')[0],
      stage: partnerData[config?.stageField || 'stage'] || 'unknown',
      city: partnerData.city || partnerData.company_city || '',
      state: partnerData.state || partnerData.company_state || '',
      partner_id: partnerId,
      partner_type: effectivePartnerType,
      ...partnerData,
    } : {
      company_name: 'Test Company LLC',
      contact_name: 'Test Partner',
      contact_email: 'test@example.com',
      first_name: 'Test',
      stage: 'active',
      city: 'Atlanta',
      state: 'GA',
      partner_id: 'test-partner-id',
      partner_type: effectivePartnerType,
    }

    // Evaluate conditions
    const conditions = automation.conditions || []
    let allConditionsMet = true

    for (const condition of conditions) {
      const actual = variables[condition.field]
      let passed = true

      switch (condition.operator) {
        case 'equals':
          passed = String(actual || '').toLowerCase() === String(condition.value || '').toLowerCase()
          break
        case 'not_equals':
          passed = String(actual || '').toLowerCase() !== String(condition.value || '').toLowerCase()
          break
        case 'contains':
          passed = String(actual || '').toLowerCase().includes(String(condition.value || '').toLowerCase())
          break
        case 'not_contains':
          passed = !String(actual || '').toLowerCase().includes(String(condition.value || '').toLowerCase())
          break
        case 'starts_with':
          passed = String(actual || '').toLowerCase().startsWith(String(condition.value || '').toLowerCase())
          break
        case 'in_list':
        case 'in':
          const list = String(condition.value || '').split(',').map((v: string) => v.trim().toLowerCase())
          passed = list.includes(String(actual || '').toLowerCase())
          break
        case 'not_in_list':
        case 'not_in':
          const excludeList = String(condition.value || '').split(',').map((v: string) => v.trim().toLowerCase())
          passed = !excludeList.includes(String(actual || '').toLowerCase())
          break
        case 'is_empty':
          passed = !actual || actual === '' || actual === null
          break
        case 'is_not_empty':
          passed = !!actual && actual !== ''
          break
        case 'is_true':
          passed = actual === true || actual === 'true' || actual === 1
          break
        case 'is_false':
          passed = !actual || actual === false || actual === 'false' || actual === 0
          break
        case 'greater_than':
          passed = Number(actual) > Number(condition.value)
          break
        case 'less_than':
          passed = Number(actual) < Number(condition.value)
          break
        case 'greater_or_equal':
          passed = Number(actual) >= Number(condition.value)
          break
        case 'less_or_equal':
          passed = Number(actual) <= Number(condition.value)
          break
        case 'older_than_days':
          passed = actual ? (Date.now() - new Date(actual).getTime()) > Number(condition.value) * 86400000 : false
          break
        case 'newer_than_days':
          passed = actual ? (Date.now() - new Date(actual).getTime()) < Number(condition.value) * 86400000 : false
          break
        default:
          passed = true
      }

      conditionResults.push({
        field: condition.field,
        operator: condition.operator,
        expected: condition.value,
        actual: actual ?? null,
        passed,
      })

      if (!passed) allConditionsMet = false
    }

    // Simulate actions (don't execute)
    const sortedActions = [...(automation.actions || [])].sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
    const simulatedActions = sortedActions.map((action: any) => ({
      type: action.type,
      order: action.order || 0,
      wouldExecute: allConditionsMet,
      details: {
        template_key: action.template_key || null,
        to_stage: action.to_stage || null,
        title: action.title ? action.title.replace(/\{\{(\w+)\}\}/g, (_: string, key: string) => variables[key] || `{{${key}}}`) : null,
        assignee: action.assignee || null,
        due_days: action.due_days || null,
        severity: action.severity || null,
        delay_hours: action.delay_hours || null,
        delay_minutes: action.delay_minutes || null,
        delay_days: action.delay_days || null,
        field: action.field || null,
        value: action.value || null,
        completion_trigger: action.completion_trigger || null,
      },
    }))

    // Log test run
    await supabase.from('automation_log').insert({
      automation_id: automation.id,
      automation_name: automation.name,
      automation_version: automation.current_version || 1,
      partner_id: partnerId || null,
      partner_type: effectivePartnerType,
      trigger_type: 'manual',
      trigger_data: { test_run: true, partner_provided: !!partnerId },
      actions_executed: simulatedActions,
      actions_count: simulatedActions.length,
      status: 'test',
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      duration_ms: 0,
      triggered_by: `test:${userId}`,
    })

    return NextResponse.json({
      success: true,
      automation: {
        name: automation.name,
        workflow: automation.workflow,
        trigger_type: automation.trigger_type,
      },
      partner: partnerData ? {
        name: variables.company_name || variables.contact_name,
        id: partnerId,
        stage: variables.stage,
      } : { name: 'Dummy test partner', id: null, stage: 'N/A' },
      conditions: {
        total: conditions.length,
        allMet: allConditionsMet,
        results: conditionResults,
      },
      actions: {
        total: simulatedActions.length,
        wouldExecute: allConditionsMet,
        details: simulatedActions,
      },
    })

  } catch (error: any) {
    console.error('[Automation Test] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
