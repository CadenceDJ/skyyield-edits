'use client'

import { useState, useEffect } from 'react'
import { Users, Building2, CheckCircle, Clock, XCircle, TrendingUp, DollarSign, Calendar, ExternalLink } from 'lucide-react'

interface ReferralsTabProps {
  partnerId?: string
  partnerType?: 'referral_partner' | 'channel_partner' | 'relationship_partner'
}

interface Referral {
  id: string
  partner_id: string
  company_legal_name: string
  dba_name: string
  contact_first_name: string
  contact_last_name: string
  contact_email: string
  city: string
  state: string
  pipeline_stage: string
  created_at: string
  venue_count?: number
  device_count?: number
  trial_status?: string
  trial_end_date?: string
}

export default function ReferralsTab({ partnerId, partnerType = 'referral_partner' }: ReferralsTabProps) {
  const [referrals, setReferrals] = useState<Referral[]>([])
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inTrial: 0,
    pending: 0,
    churned: 0,
    totalEarned: 0
  })
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'active' | 'trial' | 'pending'>('all')

  useEffect(() => {
    loadReferrals()
  }, [partnerId])

  const loadReferrals = async () => {
    try {
      const url = partnerId
        ? `/api/portal/referrals?partnerId=${partnerId}&partnerType=${partnerType}`
        : `/api/portal/referrals?partnerType=${partnerType}`
      const res = await fetch(url)
      const data = await res.json()

      if (data.success) {
        setReferrals(data.referrals || [])
        setStats(data.stats || stats)
      }
    } catch (err) {
      console.error('Failed to load referrals:', err)
    } finally {
      setLoading(false)
    }
  }

  const getStageColor = (stage: string) => {
    switch (stage) {
      case 'active': return 'bg-green-500/20 text-green-400'
      case 'trial_active': return 'bg-blue-500/20 text-blue-400'
      case 'trial_ending': return 'bg-orange-500/20 text-orange-400'
      case 'contract_decision': return 'bg-purple-500/20 text-purple-400'
      case 'inactive': return 'bg-red-500/20 text-red-400'
      default: return 'bg-yellow-500/20 text-yellow-400'
    }
  }

  const getStageIcon = (stage: string) => {
    switch (stage) {
      case 'active': return <CheckCircle className="w-4 h-4 text-green-400" />
      case 'trial_active':
      case 'trial_ending': return <Clock className="w-4 h-4 text-blue-400" />
      case 'inactive': return <XCircle className="w-4 h-4 text-red-400" />
      default: return <Clock className="w-4 h-4 text-yellow-400" />
    }
  }

  const filteredReferrals = referrals.filter(ref => {
    if (filter === 'all') return true
    if (filter === 'active') return ref.pipeline_stage === 'active'
    if (filter === 'trial') return ref.pipeline_stage?.includes('trial')
    if (filter === 'pending') return !['active', 'inactive'].includes(ref.pipeline_stage) && !ref.pipeline_stage?.includes('trial')
    return true
  })

  const statCards = [
    { label: 'Total Referrals', value: stats.total, icon: Users, color: 'text-blue-400' },
    { label: 'Active', value: stats.active, icon: CheckCircle, color: 'text-green-400' },
    { label: 'In Trial', value: stats.inTrial, icon: Clock, color: 'text-cyan-400' },
    { label: 'In Pipeline', value: stats.pending, icon: TrendingUp, color: 'text-yellow-400' },
    { label: 'Total Earned', value: `$${stats.totalEarned.toLocaleString()}`, icon: DollarSign, color: 'text-emerald-400' },
  ]

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {statCards.map((stat, idx) => (
          <div key={idx} className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <stat.icon className={`w-4 h-4 ${stat.color}`} />
              <span className="text-[#64748B] text-xs">{stat.label}</span>
            </div>
            <div className="text-xl font-bold text-white">{loading ? '...' : stat.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        {(['all', 'active', 'trial', 'pending'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filter === f
                ? 'bg-[#0EA5E9] text-white'
                : 'bg-[#1A1F3A] text-[#94A3B8] hover:bg-[#2D3B5F]'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Referrals List */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#2D3B5F]">
          <h3 className="text-lg font-semibold text-white">Your Referrals</h3>
          <p className="text-[#64748B] text-sm">Track the progress of location partners you've referred</p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B]">Loading referrals...</div>
        ) : filteredReferrals.length === 0 ? (
          <div className="p-8 text-center">
            <Building2 className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No referrals found</p>
            <p className="text-[#64748B] text-sm">Share your referral link to start earning</p>
          </div>
        ) : (
          <div className="divide-y divide-[#2D3B5F]">
            {filteredReferrals.map((ref) => (
              <div key={ref.id} className="p-4 hover:bg-[#0A0F2C]/50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-lg flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-[#0EA5E9]" />
                    </div>
                    <div>
                      <p className="text-white font-medium">
                        {ref.company_legal_name || ref.dba_name || `${ref.contact_first_name} ${ref.contact_last_name}`}
                      </p>
                      <p className="text-[#64748B] text-sm">
                        {ref.city}, {ref.state} • {ref.contact_email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {ref.venue_count !== undefined && (
                      <div className="text-right">
                        <p className="text-white text-sm">{ref.venue_count} venues</p>
                        <p className="text-[#64748B] text-xs">{ref.device_count || 0} devices</p>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {getStageIcon(ref.pipeline_stage)}
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStageColor(ref.pipeline_stage)}`}>
                        {ref.pipeline_stage?.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="text-right text-[#64748B] text-xs">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(ref.created_at).toLocaleDateString()}
                      </div>
                      {ref.trial_end_date && (
                        <div className="text-orange-400">
                          Trial ends: {new Date(ref.trial_end_date).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
