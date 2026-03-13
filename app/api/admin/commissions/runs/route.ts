// app/api/admin/commissions/runs/route.ts
// Commission Runs API - List runs and trigger new calculations

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

// GET - List all commission runs with filtering
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const period = searchParams.get('period')
    const limit = parseInt(searchParams.get('limit') || '20')
    const offset = parseInt(searchParams.get('offset') || '0')

    let query = supabase
      .from('commission_runs')
      .select(`
        *,
        commission_run_items (
          id,
          partner_type,
          partner_name,
          status,
          gross_amount
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (status) {
      query = query.eq('status', status)
    }
    if (period) {
      query = query.eq('period', period)
    }

    const { data: runs, error, count } = await query

    if (error) throw error

    const enrichedRuns = runs?.map(run => {
      const items = run.commission_run_items || []
      return {
        ...run,
        summary: {
          total_items: items.length,
          pending_count: items.filter((i: any) => i.status === 'calculated').length,
          approved_count: items.filter((i: any) => i.status === 'approved' || i.status === 'paid').length,
          rejected_count: items.filter((i: any) => i.status === 'rejected').length,
          total_amount: items.reduce((sum: number, i: any) => sum + (parseFloat(i.gross_amount) || 0), 0)
        },
        commission_run_items: undefined
      }
    })

    return NextResponse.json({
      success: true,
      runs: enrichedRuns,
      total: count,
      limit,
      offset
    })

  } catch (error) {
    console.error('GET /api/admin/commissions/runs error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch commission runs'
    }, { status: 500 })
  }
}

// POST - Create a new commission run (trigger calculation)
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    const body = await request.json()
    const { period, force_recalculate = false } = body

    if (!period || !/^\d{4}-\d{2}$/.test(period)) {
      return NextResponse.json({
        success: false,
        error: 'Invalid period format. Use YYYY-MM (e.g., 2026-01)'
      }, { status: 400 })
    }

    const { data: existingRun } = await supabase
      .from('commission_runs')
      .select('id, status')
      .eq('period', period)
      .single()

    if (existingRun && !force_recalculate) {
      return NextResponse.json({
        success: false,
        error: `Commission run already exists for ${period} with status: ${existingRun.status}`,
        existing_run_id: existingRun.id
      }, { status: 409 })
    }

    if (existingRun && force_recalculate) {
      if (['processing', 'completed'].includes(existingRun.status)) {
        return NextResponse.json({
          success: false,
          error: `Cannot recalculate a run that is ${existingRun.status}`
        }, { status: 400 })
      }

      await supabase
        .from('commission_runs')
        .delete()
        .eq('id', existingRun.id)
    }

    const { data: adminUser } = await supabase
      .from('users')
      .select('full_name, email')
      .eq('clerk_id', userId)
      .single()

    const [year, month] = period.split('-').map(Number)
    const periodStart = new Date(year, month - 1, 1)
    const periodEnd = new Date(year, month, 0)

    const { data: newRun, error: runError } = await supabase
      .from('commission_runs')
      .insert({
        period,
        period_start: periodStart.toISOString().split('T')[0],
        period_end: periodEnd.toISOString().split('T')[0],
        status: 'calculating',
        created_by: userId,
        created_by_name: adminUser?.full_name || adminUser?.email || 'Admin'
      })
      .select()
      .single()

    if (runError) throw runError

    await supabase.from('commission_audit_log').insert({
      event_type: 'run_created',
      event_category: 'calculation',
      commission_run_id: newRun.id,
      description: `Commission run created for period ${period}`,
      performed_by: userId,
      performed_by_name: adminUser?.full_name || 'Admin',
      performed_by_type: 'admin'
    })

    const { data: priceData } = await supabase
      .from('coin_prices')
      .select('xnet_30d_avg, hnt_30d_avg, date')
      .order('date', { ascending: false })
      .limit(1)
      .single()

    const syxPrice = priceData?.xnet_30d_avg || 0.011
    const syhPrice = priceData?.hnt_30d_avg || 2.00

    const calculationResult = await calculatePartnerCommissions(
      newRun.id,
      period,
      periodStart,
      periodEnd,
      syxPrice,
      syhPrice
    )

    const { error: updateError } = await supabase
      .from('commission_runs')
      .update({
        status: 'pending_approval',
        total_partners: calculationResult.totalPartners,
        total_location_partners: calculationResult.locationPartnerCount,
        total_referral_partners: calculationResult.referralPartnerCount,
        total_channel_partners: calculationResult.channelPartnerCount,
        total_relationship_partners: calculationResult.relationshipPartnerCount,
        total_contractors: calculationResult.contractorCount,
        total_syx_tokens: calculationResult.totalSyxTokens,
        total_syh_tokens: calculationResult.totalSyhTokens,
        syx_price_used: syxPrice,
        syh_price_used: syhPrice,
        total_earnings_usd: calculationResult.totalEarningsUsd,
        total_gross_commission: calculationResult.totalGrossCommission,
        total_net_commission: calculationResult.totalNetCommission,
        calculation_details: calculationResult.details
      })
      .eq('id', newRun.id)

    if (updateError) throw updateError

    await supabase.from('commission_audit_log').insert({
      event_type: 'run_calculated',
      event_category: 'calculation',
      commission_run_id: newRun.id,
      description: `Calculated commissions for ${calculationResult.totalPartners} partners. Total: $${calculationResult.totalGrossCommission.toFixed(2)}`,
      performed_by: userId,
      performed_by_name: adminUser?.full_name || 'Admin',
      performed_by_type: 'system',
      new_values: {
        total_partners: calculationResult.totalPartners,
        total_commission: calculationResult.totalGrossCommission,
        syx_price: syxPrice,
        syh_price: syhPrice
      }
    })

    return NextResponse.json({
      success: true,
      run: {
        id: newRun.id,
        period,
        status: 'pending_approval',
        ...calculationResult
      }
    })

  } catch (error) {
    console.error('POST /api/admin/commissions/runs error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to create commission run'
    }, { status: 500 })
  }
}

async function calculatePartnerCommissions(
  runId: string,
  period: string,
  periodStart: Date,
  periodEnd: Date,
  syxPrice: number,
  syhPrice: number
) {
  const results = {
    totalPartners: 0,
    locationPartnerCount: 0,
    referralPartnerCount: 0,
    channelPartnerCount: 0,
    relationshipPartnerCount: 0,
    contractorCount: 0,
    totalSyxTokens: 0,
    totalSyhTokens: 0,
    totalEarningsUsd: 0,
    totalGrossCommission: 0,
    totalNetCommission: 0,
    details: {} as any
  }

  const periodStartStr = periodStart.toISOString().split('T')[0]
  const periodEndStr = periodEnd.toISOString().split('T')[0]
  const monthStr = period + '-01'

  // LOCATION PARTNERS
  const { data: locationPartners } = await supabase
    .from('location_partners')
    .select(`
      id, partner_id, company_legal_name, dba_name, contact_email,
      commission_type, commission_percentage, commission_flat_fee, commission_per_gb,
      trolley_recipient_id, payment_setup_complete
    `)
    .eq('stage', 'active')

  for (const partner of locationPartners || []) {
    const { data: xnetEarnings } = await supabase
      .from('xnet_earnings')
      .select('total_rewards, total_gb, for_poc, for_data, bonus, device_id, venue_id')
      .eq('location_partner_id', partner.id)
      .gte('date', periodStartStr)
      .lte('date', periodEndStr)

    const { data: heliumEarnings } = await supabase
      .from('helium_earnings')
      .select('total_rewards, rewards, poc, data_gb, device_id, venue_id')
      .eq('location_partner_id', partner.id)
      .eq('month', monthStr)

    const syxTokens = (xnetEarnings || []).reduce((sum, e) =>
      sum + (parseFloat(e.total_rewards) || 0), 0)
    const syhTokens = (heliumEarnings || []).reduce((sum, e) =>
      sum + (parseFloat(e.total_rewards) || parseFloat(e.rewards) || 0) + (parseFloat(e.poc) || 0), 0)

    const syxUsd = syxTokens * syxPrice
    const syhUsd = syhTokens * syhPrice
    const totalEarningsUsd = syxUsd + syhUsd

    if (totalEarningsUsd === 0) continue

    let commissionAmount = 0
    const commissionRate = (partner.commission_percentage || 30) / 100

    switch (partner.commission_type) {
      case 'flat_fee':
        commissionAmount = partner.commission_flat_fee || 0
        break
      case 'per_gb':
        const totalGb = (xnetEarnings || []).reduce((sum, e) => sum + (parseFloat(e.total_gb) || 0), 0)
          + (heliumEarnings || []).reduce((sum, e) => sum + (parseFloat(e.data_gb) || 0), 0)
        commissionAmount = totalGb * (partner.commission_per_gb || 0)
        break
      case 'percentage':
      default:
        commissionAmount = totalEarningsUsd * commissionRate
        break
    }

    const earningsBreakdown: Array<{ source: string; device_id: any; venue_id: any; venue_name?: string; tokens: number; usd_value: number }> = [
      ...(xnetEarnings || []).map(e => ({
        source: 'xnet',
        device_id: e.device_id,
        venue_id: e.venue_id,
        tokens: parseFloat(e.total_rewards) || 0,
        usd_value: (parseFloat(e.total_rewards) || 0) * syxPrice
      })),
      ...(heliumEarnings || []).map(e => ({
        source: 'helium',
        device_id: e.device_id,
        venue_id: e.venue_id,
        tokens: (parseFloat(e.total_rewards) || parseFloat(e.rewards) || 0) + (parseFloat(e.poc) || 0),
        usd_value: ((parseFloat(e.total_rewards) || parseFloat(e.rewards) || 0) + (parseFloat(e.poc) || 0)) * syhPrice
      }))
    ]

    // Enrich with venue names
    const venueIds = [...new Set(earningsBreakdown.map(e => e.venue_id).filter(Boolean))]
    if (venueIds.length > 0) {
      const { data: venueNames } = await supabase
        .from('venues')
        .select('id, venue_name')
        .in('id', venueIds)
      const venueNameMap = new Map(
        (venueNames || []).map((v: any) => [v.id, v.venue_name])
      )
      earningsBreakdown.forEach(e => {
        if (e.venue_id) e.venue_name = venueNameMap.get(e.venue_id) || e.venue_id
      })
    }

    const { count: venueCount } = await supabase
      .from('venues')
      .select('id', { count: 'exact', head: true })
      .eq('location_partner_id', partner.id)

    await supabase.from('commission_run_items').insert({
      commission_run_id: runId,
      partner_type: 'location_partner',
      partner_id: partner.id,
      partner_name: partner.dba_name || partner.company_legal_name,
      partner_company: partner.company_legal_name,
      partner_email: partner.contact_email,
      commission_rate: commissionRate,
      commission_type: partner.commission_type || 'percentage',
      syx_tokens_earned: syxTokens,
      syh_tokens_earned: syhTokens,
      syx_usd_value: syxUsd,
      syh_usd_value: syhUsd,
      total_earnings_usd: totalEarningsUsd,
      device_count: 0,
      venue_count: venueCount || 0,
      earnings_breakdown: earningsBreakdown,
      calculated_amount: commissionAmount,
      gross_amount: commissionAmount,
      net_amount: commissionAmount,
      status: 'calculated',
      qbo_cogs_account: 'Location Partner Payouts'
    })

    results.locationPartnerCount++
    results.totalPartners++
    results.totalSyxTokens += syxTokens
    results.totalSyhTokens += syhTokens
    results.totalEarningsUsd += totalEarningsUsd
    results.totalGrossCommission += commissionAmount
    results.totalNetCommission += commissionAmount
  }

  // REFERRAL PARTNERS
  const { data: referralPartners } = await supabase
    .from('referral_partners')
    .select(`
      id, partner_id, company_name, contact_name, contact_email,
      commission_type, commission_percentage, commission_per_referral,
      trolley_recipient_id, payment_setup_complete
    `)
    .eq('pipeline_stage', 'active')

  for (const partner of referralPartners || []) {
    const { data: referredPartners } = await supabase
      .from('location_partners')
      .select('id')
      .eq('referred_by_partner_id', partner.id)
      .eq('stage', 'active')

    if (!referredPartners || referredPartners.length === 0) continue

    const referredPartnerIds = referredPartners.map(p => p.id)

    const { data: xnetEarnings } = await supabase
      .from('xnet_earnings')
      .select('total_rewards, location_partner_id')
      .in('location_partner_id', referredPartnerIds)
      .gte('date', periodStartStr)
      .lte('date', periodEndStr)

    const { data: heliumEarnings } = await supabase
      .from('helium_earnings')
      .select('total_rewards, rewards, poc, location_partner_id')
      .in('location_partner_id', referredPartnerIds)
      .eq('month', monthStr)

    const syxTokens = (xnetEarnings || []).reduce((sum, e) =>
      sum + (parseFloat(e.total_rewards) || 0), 0)
    const syhTokens = (heliumEarnings || []).reduce((sum, e) =>
      sum + (parseFloat(e.total_rewards) || parseFloat(e.rewards) || 0) + (parseFloat(e.poc) || 0), 0)

    const totalEarningsUsd = (syxTokens * syxPrice) + (syhTokens * syhPrice)

    if (totalEarningsUsd === 0) continue

    const commissionRate = (partner.commission_percentage || 5) / 100
    const commissionAmount = totalEarningsUsd * commissionRate

    await supabase.from('commission_run_items').insert({
      commission_run_id: runId,
      partner_type: 'referral_partner',
      partner_id: partner.id,
      partner_name: partner.contact_name,
      partner_company: partner.company_name,
      partner_email: partner.contact_email,
      commission_rate: commissionRate,
      commission_type: 'percentage',
      syx_tokens_earned: syxTokens,
      syh_tokens_earned: syhTokens,
      syx_usd_value: syxTokens * syxPrice,
      syh_usd_value: syhTokens * syhPrice,
      total_earnings_usd: totalEarningsUsd,
      device_count: 0,
      venue_count: referredPartners.length,
      earnings_breakdown: [{
        source: 'referral_commission',
        referred_partner_count: referredPartners.length,
        total_referred_earnings: totalEarningsUsd
      }],
      calculated_amount: commissionAmount,
      gross_amount: commissionAmount,
      net_amount: commissionAmount,
      status: 'calculated',
      qbo_cogs_account: 'Referral Partner Payouts'
    })

    results.referralPartnerCount++
    results.totalPartners++
    results.totalGrossCommission += commissionAmount
    results.totalNetCommission += commissionAmount
  }

  // CHANNEL PARTNERS
  const { data: channelPartners } = await supabase
    .from('channel_partners')
    .select(`
      id, partner_id, company_name, contact_name, contact_email,
      commission_percentage, trolley_recipient_id, payment_setup_complete
    `)
    .eq('pipeline_stage', 'active')

  for (const partner of channelPartners || []) {
    const { data: referredPartners } = await supabase
      .from('location_partners')
      .select('id')
      .eq('referred_by_partner_id', partner.id)
      .eq('stage', 'active')

    if (!referredPartners || referredPartners.length === 0) continue

    const referredPartnerIds = referredPartners.map(p => p.id)

    const { data: xnetEarnings } = await supabase
      .from('xnet_earnings')
      .select('total_rewards')
      .in('location_partner_id', referredPartnerIds)
      .gte('date', periodStartStr)
      .lte('date', periodEndStr)

    const { data: heliumEarnings } = await supabase
      .from('helium_earnings')
      .select('total_rewards, rewards, poc')
      .in('location_partner_id', referredPartnerIds)
      .eq('month', monthStr)

    const syxTokens = (xnetEarnings || []).reduce((sum, e) =>
      sum + (parseFloat(e.total_rewards) || 0), 0)
    const syhTokens = (heliumEarnings || []).reduce((sum, e) =>
      sum + (parseFloat(e.total_rewards) || parseFloat(e.rewards) || 0) + (parseFloat(e.poc) || 0), 0)

    const totalEarningsUsd = (syxTokens * syxPrice) + (syhTokens * syhPrice)

    if (totalEarningsUsd === 0) continue

    const commissionRate = (partner.commission_percentage || 5) / 100
    const commissionAmount = totalEarningsUsd * commissionRate

    await supabase.from('commission_run_items').insert({
      commission_run_id: runId,
      partner_type: 'channel_partner',
      partner_id: partner.id,
      partner_name: partner.contact_name,
      partner_company: partner.company_name,
      partner_email: partner.contact_email,
      commission_rate: commissionRate,
      commission_type: 'percentage',
      syx_tokens_earned: syxTokens,
      syh_tokens_earned: syhTokens,
      syx_usd_value: syxTokens * syxPrice,
      syh_usd_value: syhTokens * syhPrice,
      total_earnings_usd: totalEarningsUsd,
      venue_count: referredPartners.length,
      calculated_amount: commissionAmount,
      gross_amount: commissionAmount,
      net_amount: commissionAmount,
      status: 'calculated',
      qbo_cogs_account: 'Referral Partner Payouts'
    })

    results.channelPartnerCount++
    results.totalPartners++
    results.totalGrossCommission += commissionAmount
    results.totalNetCommission += commissionAmount
  }

  // RELATIONSHIP PARTNERS
  const { data: relationshipPartners } = await supabase
    .from('relationship_partners')
    .select(`
      id, partner_id, company_name, contact_name, contact_email,
      commission_percentage, trolley_recipient_id, payment_setup_complete
    `)
    .eq('pipeline_stage', 'active')

  for (const partner of relationshipPartners || []) {
    const { data: referredPartners } = await supabase
      .from('location_partners')
      .select('id')
      .eq('referred_by_partner_id', partner.id)
      .eq('stage', 'active')

    if (!referredPartners || referredPartners.length === 0) continue

    const referredPartnerIds = referredPartners.map(p => p.id)

    const { data: xnetEarnings } = await supabase
      .from('xnet_earnings')
      .select('total_rewards')
      .in('location_partner_id', referredPartnerIds)
      .gte('date', periodStartStr)
      .lte('date', periodEndStr)

    const { data: heliumEarnings } = await supabase
      .from('helium_earnings')
      .select('total_rewards, rewards, poc')
      .in('location_partner_id', referredPartnerIds)
      .eq('month', monthStr)

    const syxTokens = (xnetEarnings || []).reduce((sum, e) =>
      sum + (parseFloat(e.total_rewards) || 0), 0)
    const syhTokens = (heliumEarnings || []).reduce((sum, e) =>
      sum + (parseFloat(e.total_rewards) || parseFloat(e.rewards) || 0) + (parseFloat(e.poc) || 0), 0)

    const totalEarningsUsd = (syxTokens * syxPrice) + (syhTokens * syhPrice)

    if (totalEarningsUsd === 0) continue

    const commissionRate = (partner.commission_percentage || 5) / 100
    const commissionAmount = totalEarningsUsd * commissionRate

    await supabase.from('commission_run_items').insert({
      commission_run_id: runId,
      partner_type: 'relationship_partner',
      partner_id: partner.id,
      partner_name: partner.contact_name,
      partner_company: partner.company_name,
      partner_email: partner.contact_email,
      commission_rate: commissionRate,
      commission_type: 'percentage',
      syx_tokens_earned: syxTokens,
      syh_tokens_earned: syhTokens,
      syx_usd_value: syxTokens * syxPrice,
      syh_usd_value: syhTokens * syhPrice,
      total_earnings_usd: totalEarningsUsd,
      venue_count: referredPartners.length,
      calculated_amount: commissionAmount,
      gross_amount: commissionAmount,
      net_amount: commissionAmount,
      status: 'calculated',
      qbo_cogs_account: 'Referral Partner Payouts'
    })

    results.relationshipPartnerCount++
    results.totalPartners++
    results.totalGrossCommission += commissionAmount
    results.totalNetCommission += commissionAmount
  }

  results.details = {
    calculation_date: new Date().toISOString(),
    syx_price: syxPrice,
    syh_price: syhPrice,
    period_start: periodStart.toISOString(),
    period_end: periodEnd.toISOString()
  }

  return results
}
