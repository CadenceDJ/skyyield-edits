// lib/pipeline/stage-change.ts
// Centralized stage change handler that triggers automations

import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Map partner types to their table and stage field
const partnerTableMap: Record<string, { table: string; stageField: string }> = {
  location_partner: { table: 'location_partners', stageField: 'stage' },
  referral_partner: { table: 'referral_partners', stageField: 'pipeline_stage' },
  channel_partner: { table: 'channel_partners', stageField: 'pipeline_stage' },
  relationship_partner: { table: 'relationship_partners', stageField: 'pipeline_stage' },
  contractor: { table: 'contractors', stageField: 'pipeline_stage' },
  employee: { table: 'employees', stageField: 'pipeline_stage' },
}

export interface StageChangeParams {
  partnerId: string
  partnerType: string
  fromStage: string
  toStage: string
  changedBy?: string // user ID or 'system', 'webhook:docuseal', etc.
  variables?: Record<string, any> // additional template variables
}

/**
 * Call this whenever a partner's stage changes.
 * It triggers any automations configured for that stage transition.
 */
export async function onStageChange(params: StageChangeParams): Promise<void> {
  const { partnerId, partnerType, fromStage, toStage, changedBy, variables } = params

  if (fromStage === toStage) return // No actual change

  console.log(`[StageChange] ${partnerType} ${partnerId}: ${fromStage} → ${toStage}`)

  try {
    // Fetch partner data for variables
    const config = partnerTableMap[partnerType]
    if (!config) {
      console.warn(`[StageChange] Unknown partner type: ${partnerType}`)
      return
    }

    const { data: partner } = await supabase
      .from(config.table)
      .select('*')
      .eq('id', partnerId)
      .single()

    // Run stage_change automations
    const { runAutomations } = await import('@/lib/automations')
    const results = await runAutomations(
      {
        type: 'stage_change',
        config: { to_stage: toStage, from_stage: fromStage },
      },
      {
        partnerId,
        partnerType,
        variables: {
          company_name: partner?.company_name || partner?.business_name || partner?.dba_name || '',
          contact_name: partner?.contact_name || partner?.contact_full_name || partner?.full_name || '',
          contact_email: partner?.contact_email || partner?.email || partner?.work_email || '',
          first_name: (partner?.contact_name || partner?.contact_full_name || partner?.full_name || '').split(' ')[0],
          stage: toStage,
          previous_stage: fromStage,
          partner_id: partnerId,
          partner_type: partnerType,
          ...(partner || {}),
          ...(variables || {}),
        },
        triggeredBy: changedBy || 'stage_change',
      }
    )

    console.log(`[StageChange] Ran ${results.length} automations for ${fromStage} → ${toStage}`)

    for (const result of results) {
      if (!result.success) {
        console.error(`[StageChange] Automation "${result.automationName}" failed:`, result.error)
      }
    }
  } catch (error) {
    console.error('[StageChange] Error running automations:', error)
    // Never throw — stage changes must not fail due to automation errors
  }
}
