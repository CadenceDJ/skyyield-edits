// app/api/cron/commission-calculation/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const CRON_KEY = 'commission_schedule'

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
    if (process.env.NODE_ENV === 'production' && process.env.CRON_SECRET) {
      if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
    }

    const { data: settings } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'commission_schedule')
      .single()

    if (!settings?.value?.enabled) {
      return NextResponse.json({
        success: true,
        message: 'Commission schedule is disabled',
        skipped: true
      })
    }

    const now = new Date()
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const period = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, '0')}`

    const { data: existingRun } = await supabase
      .from('commission_runs')
      .select('id, status')
      .eq('period', period)
      .single()

    if (existingRun) {
      return NextResponse.json({
        success: true,
        message: `Commission run already exists for ${period}`,
        existing_run_id: existingRun.id,
        skipped: true
      })
    }

    // Trigger the main calculation endpoint
    const calcResponse = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/admin/commissions/runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ period, force_recalculate: false })
    })

    const calcResult = await calcResponse.json()

    if (settings.value.autoApprove && calcResult.success) {
      await supabase
        .from('commission_runs')
        .update({ status: 'approved', approved_at: new Date().toISOString(), approved_by_name: 'Auto-approved' })
        .eq('id', calcResult.run_id)
    }

    await updateCronStatus('success')

    return NextResponse.json({
      success: true,
      message: `Commission run created for ${period}`,
      run_id: calcResult.run_id,
      autoApproved: settings.value.autoApprove
    })

  } catch (error: any) {
    console.error('Cron commission-calculation error:', error)
    await updateCronStatus('failed', error.message)
    return NextResponse.json({
      success: false,
      error: error.message || 'Commission calculation failed'
    }, { status: 500 })
  }
}
