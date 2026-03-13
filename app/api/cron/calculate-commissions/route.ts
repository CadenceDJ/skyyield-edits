import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const CRON_KEY = 'cron_calculate_commissions'

// Helper: Update cron job status in system_settings
async function updateCronStatus(status: 'success' | 'failed', error?: string) {
  const { data: existing } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', CRON_KEY)
    .single()

  const currentSetting = existing?.value || {}

  await supabase
    .from('system_settings')
    .upsert({
      key: CRON_KEY,
      value: {
        ...currentSetting,
        last_run_at: new Date().toISOString(),
        last_status: status,
        last_error: error || null
      },
      updated_at: new Date().toISOString()
    }, {
      onConflict: 'key'
    })
}

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (process.env.NODE_ENV === 'production' && process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if cron is enabled in system_settings
    const { data: cronSetting } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', CRON_KEY)
      .single()

    if (cronSetting?.value?.enabled === false) {
      return NextResponse.json({
        success: true,
        message: 'Calculate commissions cron is disabled',
        skipped: true
      })
    }

    const { data: settings } = await supabase.from('commission_settings').select('*').limit(1).single()
    if (settings && !settings.auto_calculate_enabled) {
      return NextResponse.json({ success: true, message: 'Auto-calculation disabled', skipped: true })
    }

    const now = new Date()
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const period = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`

    const { data: existing } = await supabase.from('commission_runs').select('id').eq('period', period).single()
    if (existing && settings?.skip_if_run_exists) {
      return NextResponse.json({ success: true, message: `Run exists for ${period}`, skipped: true })
    }

    const { data: run, error } = await supabase.from('commission_runs')
      .insert({ period, status: 'pending', calculation_type: 'automatic', created_by: 'system' }).select().single()
    if (error) throw error

    // Update cron status to success
    await updateCronStatus('success')

    return NextResponse.json({ success: true, runId: run.id, period })
  } catch (error: any) {
    // Update cron status to failed
    await updateCronStatus('failed', error.message)

    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
