import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function GET(request: NextRequest, { params }: { params: Promise<{ type: string; partnerId: string }> }) {
  try {
    const { type, partnerId } = await params
    const { searchParams } = new URL(request.url)
    const dateRange = searchParams.get('dateRange') || '30d'

    const now = new Date()
    let startDate = new Date()
    switch (dateRange) {
      case '7d': startDate.setDate(now.getDate() - 7); break
      case '30d': startDate.setDate(now.getDate() - 30); break
      case '90d': startDate.setDate(now.getDate() - 90); break
      case 'ytd': startDate = new Date(now.getFullYear(), 0, 1); break
      case 'all': startDate = new Date('2020-01-01'); break
    }

    let response: any = { partner: null, stats: [], tasks: [], referrals: [], earnings_history: [], visible_tabs: [] }

    if (type === 'location') {
      const { data: partner } = await supabase.from('location_partners').select('*').eq('id', partnerId).single()
      if (!partner) return NextResponse.json({ success: false, error: 'Partner not found' }, { status: 404 })

      const { count: venueCount } = await supabase.from('venues').select('*', { count: 'exact', head: true }).eq('location_partner_id', partnerId)
      const { data: venues } = await supabase.from('venues').select('id').eq('location_partner_id', partnerId)
      const venueIds = venues?.map(v => v.id) || []
      const { count: deviceCount } = await supabase.from('devices').select('*', { count: 'exact', head: true }).in('venue_id', venueIds.length > 0 ? venueIds : ['none'])
      const { count: activeDeviceCount } = await supabase.from('devices').select('*', { count: 'exact', head: true }).in('venue_id', venueIds.length > 0 ? venueIds : ['none']).eq('status', 'active')

      // XNET earnings - use correct column names (total_rewards, total_gb, date)
      const { data: syxEarnings } = await supabase
        .from('xnet_earnings')
        .select('total_rewards, total_gb, date')
        .eq('location_partner_id', partnerId)
        .gte('date', startDate.toISOString().split('T')[0])

      // Helium earnings - use correct column names (total_rewards, data_gb, month)
      const { data: syhEarnings } = await supabase
        .from('helium_earnings')
        .select('total_rewards, data_gb, month')
        .eq('location_partner_id', partnerId)
        .gte('month', startDate.toISOString().split('T')[0])

      // Get latest prices for USD conversion (use 30d avg like analytics API)
      const { data: priceData } = await supabase
        .from('coin_prices')
        .select('hnt_current, hnt_30d_avg, xnet_current, xnet_30d_avg')
        .order('date', { ascending: false })
        .limit(1)
        .single()

      const hntPrice = priceData?.hnt_30d_avg || priceData?.hnt_current || 2.00
      const xnetPrice = priceData?.xnet_30d_avg || priceData?.xnet_current || 0.011

      // XNET: calculate USD from total_rewards * XNET price
      const totalSyx = syxEarnings?.reduce((sum, e) => sum + ((e.total_rewards || 0) * xnetPrice), 0) || 0
      const totalXnetTokens = syxEarnings?.reduce((sum, e) => sum + (e.total_rewards || 0), 0) || 0
      // Helium: calculate USD from total_rewards * HNT price
      const totalSyh = syhEarnings?.reduce((sum, e) => sum + ((e.total_rewards || 0) * hntPrice), 0) || 0
      const totalHeliumHnt = syhEarnings?.reduce((sum, e) => sum + (e.total_rewards || 0), 0) || 0
      // Data totals
      const totalXnetDataGb = syxEarnings?.reduce((sum, e) => sum + (e.total_gb || 0), 0) || 0
      const totalHeliumDataGb = syhEarnings?.reduce((sum, e) => sum + (e.data_gb || 0), 0) || 0

      const earningsMap = new Map<string, any>()
      syxEarnings?.forEach(e => {
        // XNET: convert rewards to USD
        const usdValue = (e.total_rewards || 0) * xnetPrice
        const ex = earningsMap.get(e.date) || { date: e.date, total: 0, syx: 0, syh: 0, data_gb: 0, xnet_rewards: 0 }
        ex.syx += usdValue
        ex.total += usdValue
        ex.xnet_rewards = (ex.xnet_rewards || 0) + (e.total_rewards || 0)
        ex.data_gb += e.total_gb || 0
        earningsMap.set(e.date, ex)
      })
      syhEarnings?.forEach(e => {
        // Helium uses 'month' as date key, convert rewards to USD
        const dateKey = e.month
        const usdValue = (e.total_rewards || 0) * hntPrice
        const ex = earningsMap.get(dateKey) || { date: dateKey, total: 0, syx: 0, syh: 0, data_gb: 0, hnt_rewards: 0 }
        ex.syh += usdValue
        ex.total += usdValue
        ex.hnt_rewards = (ex.hnt_rewards || 0) + (e.total_rewards || 0)
        ex.data_gb += e.data_gb || 0
        earningsMap.set(dateKey, ex)
      })

      const tasks: any[] = []
      const { data: docs } = await supabase.from('documents').select('*').eq('location_partner_id', partnerId).neq('status', 'completed')
      docs?.forEach(doc => tasks.push({ id: doc.id, type: 'sign_doc', title: `Sign ${doc.document_type || 'Document'}`, description: doc.name || 'Requires signature', priority: 'high', status: 'pending' }))
      if (partner.trolley_status !== 'active') tasks.push({ id: 'trolley', type: 'setup_payment', title: 'Complete Payment Setup', description: 'Set up Trolley to receive payments', priority: 'high', status: 'pending' })

      response = {
        partner: { id: partner.id, partner_id: partner.partner_id, name: partner.company_legal_name || partner.dba_name || `${partner.contact_first_name} ${partner.contact_last_name}`, email: partner.contact_email, pipeline_stage: partner.pipeline_stage },
        stats: [
          { id: 'venues', label: 'Active Venues', value: venueCount || 0, icon: 'Building2', color: 'bg-blue-500/20 text-blue-400', tabId: 'venues' },
          { id: 'devices', label: 'Total Devices', value: deviceCount || 0, icon: 'Cpu', color: 'bg-purple-500/20 text-purple-400', tabId: 'devices' },
          { id: 'active_devices', label: 'Active Devices', value: activeDeviceCount || 0, icon: 'Cpu', color: 'bg-green-500/20 text-green-400', tabId: 'devices' },
          { id: 'earnings', label: 'Total Earnings', value: `$${(totalSyx + totalSyh).toFixed(2)}`, icon: 'DollarSign', color: 'bg-emerald-500/20 text-emerald-400', tabId: 'payments' },
          { id: 'data', label: 'Data Offloaded', value: `${(totalXnetDataGb + totalHeliumDataGb).toFixed(1)} GB`, icon: 'Database', color: 'bg-cyan-500/20 text-cyan-400' },
        ],
        tasks,
        earnings_history: Array.from(earningsMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
        visible_tabs: ['venues', 'devices', 'payments', 'documents', 'settings']
      }
    } else if (['referral', 'channel', 'relationship'].includes(type)) {
      const table = type === 'referral' ? 'referral_partners' : type === 'channel' ? 'channel_partners' : 'relationship_partners'
      const { data: partner } = await supabase.from(table).select('*').eq('id', partnerId).single()
      if (!partner) return NextResponse.json({ success: false, error: 'Partner not found' }, { status: 404 })

      // Get commission rate for this partner type
      const commissionRate = type === 'referral'
        ? (partner.commission_percentage || 10) / 100
        : type === 'channel'
        ? (partner.commission_percentage || 10) / 100
        : (partner.revenue_share_percentage || 15) / 100

      // Get prices for USD conversion
      const { data: priceData } = await supabase
        .from('coin_prices')
        .select('hnt_30d_avg, hnt_current, xnet_30d_avg, xnet_current')
        .order('date', { ascending: false })
        .limit(1)
        .single()

      const hntPrice = priceData?.hnt_30d_avg || priceData?.hnt_current || 2.00
      const xnetPrice = priceData?.xnet_30d_avg || priceData?.xnet_current || 0.011

      // Get all location partners referred by this partner (use correct column name)
      const { data: referrals } = await supabase
        .from('location_partners')
        .select('id, partner_id, company_legal_name, dba_name, pipeline_stage, created_at, last_activity_at')
        .eq('referred_by_partner_id', partnerId)

      // Calculate earnings and commissions for each referral
      const enrichedReferrals = await Promise.all((referrals || []).map(async (ref) => {
        const { count: venueCount } = await supabase.from('venues').select('*', { count: 'exact', head: true }).eq('location_partner_id', ref.id)
        const { data: venues } = await supabase.from('venues').select('id').eq('location_partner_id', ref.id)
        const venueIds = venues?.map(v => v.id) || []
        const { count: deviceCount } = await supabase.from('devices').select('*', { count: 'exact', head: true }).in('venue_id', venueIds.length > 0 ? venueIds : ['none'])

        // Get this referral's earnings
        const { data: xnetEarnings } = await supabase
          .from('xnet_earnings')
          .select('total_rewards')
          .eq('location_partner_id', ref.id)
          .gte('date', startDate.toISOString().split('T')[0])

        const { data: heliumEarnings } = await supabase
          .from('helium_earnings')
          .select('total_rewards')
          .eq('location_partner_id', ref.id)
          .gte('month', startDate.toISOString().split('T')[0])

        const xnetUsd = (xnetEarnings || []).reduce((sum, e) => sum + ((e.total_rewards || 0) * xnetPrice), 0)
        const heliumUsd = (heliumEarnings || []).reduce((sum, e) => sum + ((e.total_rewards || 0) * hntPrice), 0)
        const referralTotalEarnings = xnetUsd + heliumUsd
        const referralCommission = referralTotalEarnings * commissionRate

        const lastActivity = ref.last_activity_at ? new Date(ref.last_activity_at) : new Date(ref.created_at)
        const daysSince = Math.floor((Date.now() - lastActivity.getTime()) / (1000 * 60 * 60 * 24))

        return {
          id: ref.id,
          partner_id: ref.partner_id,
          name: ref.company_legal_name || ref.dba_name || 'Unknown',
          pipeline_stage: ref.pipeline_stage,
          venue_count: venueCount || 0,
          device_count: deviceCount || 0,
          total_earnings: referralTotalEarnings,
          your_commission: referralCommission,
          needs_followup: ref.pipeline_stage !== 'active' && daysSince > 7
        }
      }))

      const activeCount = enrichedReferrals.filter(r => r.pipeline_stage === 'active').length
      const totalCommission = enrichedReferrals.reduce((sum, r) => sum + r.your_commission, 0)
      const totalReferralEarnings = enrichedReferrals.reduce((sum, r) => sum + r.total_earnings, 0)

      const tasks: any[] = []
      enrichedReferrals.filter(r => r.needs_followup).forEach(ref => tasks.push({ id: `followup-${ref.id}`, type: 'follow_up', title: `Follow up with ${ref.name}`, description: `Stuck at "${ref.pipeline_stage.replace(/_/g, ' ')}"`, priority: 'medium', status: 'pending', relatedPartnerName: ref.name }))

      response = {
        partner: { id: partner.id, partner_id: partner.partner_id, name: partner.company_name || partner.contact_name, email: partner.contact_email, pipeline_stage: partner.pipeline_stage || 'active', commission_rate: commissionRate * 100 },
        stats: [
          { id: 'referrals', label: 'Total Referrals', value: enrichedReferrals.length, icon: 'Users', color: 'bg-blue-500/20 text-blue-400', tabId: 'referrals' },
          { id: 'active', label: 'Active', value: activeCount, icon: 'TrendingUp', color: 'bg-green-500/20 text-green-400' },
          { id: 'referral_earnings', label: 'Referral Earnings', value: `$${totalReferralEarnings.toFixed(2)}`, icon: 'TrendingUp', color: 'bg-purple-500/20 text-purple-400' },
          { id: 'commission', label: 'Your Commission', value: `$${totalCommission.toFixed(2)}`, icon: 'DollarSign', color: 'bg-emerald-500/20 text-emerald-400', tabId: 'earnings' },
        ],
        tasks,
        referrals: enrichedReferrals,
        earnings_history: [],
        visible_tabs: ['referrals', 'earnings', 'documents', 'settings']
      }
    } else if (type === 'contractor') {
      const { data: contractor } = await supabase.from('contractors').select('*').eq('id', partnerId).single()
      if (!contractor) return NextResponse.json({ success: false, error: 'Contractor not found' }, { status: 404 })
      const tasks: any[] = []
      if (contractor.trolley_status !== 'active') tasks.push({ id: 'trolley', type: 'setup_payment', title: 'Complete Payment Setup', description: 'Set up Trolley', priority: 'high', status: 'pending' })
      response = {
        partner: { id: contractor.id, partner_id: contractor.contractor_id, name: contractor.legal_name || contractor.dba_name || 'Unknown', email: contractor.contact_email, pipeline_stage: contractor.pipeline_stage || 'active' },
        stats: [
          { id: 'upcoming', label: 'Upcoming Jobs', value: 0, icon: 'Briefcase', color: 'bg-blue-500/20 text-blue-400', tabId: 'jobs' },
          { id: 'completed', label: 'Completed', value: contractor.total_jobs_completed || 0, icon: 'Star', color: 'bg-green-500/20 text-green-400' },
          { id: 'rating', label: 'Avg Rating', value: contractor.average_rating?.toFixed(1) || 'N/A', icon: 'Star', color: 'bg-yellow-500/20 text-yellow-400' },
          { id: 'earnings', label: 'Total Earnings', value: '$0', icon: 'DollarSign', color: 'bg-emerald-500/20 text-emerald-400', tabId: 'payments' },
        ],
        tasks,
        earnings_history: [],
        visible_tabs: ['jobs', 'payments', 'settings']
      }
    } else if (type === 'employee') {
      const { data: employee } = await supabase.from('employees').select('*').eq('id', partnerId).single()
      if (!employee) return NextResponse.json({ success: false, error: 'Employee not found' }, { status: 404 })
      response = {
        partner: { id: employee.id, partner_id: employee.employee_id, name: employee.full_name, email: employee.email, pipeline_stage: employee.status },
        stats: [
          { id: 'tasks', label: 'Pending Tasks', value: 0, icon: 'Briefcase', color: 'bg-blue-500/20 text-blue-400' },
          { id: 'completed', label: 'Completed', value: 0, icon: 'Star', color: 'bg-green-500/20 text-green-400' },
        ],
        tasks: [],
        earnings_history: [],
        visible_tabs: ['tasks', 'settings']
      }
    }

    return NextResponse.json({ success: true, ...response })
  } catch (error) {
    console.error('Partner overview error:', error)
    return NextResponse.json({ success: false, error: 'Failed to fetch overview' }, { status: 500 })
  }
}
