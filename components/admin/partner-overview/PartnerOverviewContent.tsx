'use client'

import { useState, useEffect } from 'react'
import PartnerDateFilter from './PartnerDateFilter'
import PartnerQuickActions from './PartnerQuickActions'
import PartnerOverviewStats from './PartnerOverviewStats'
import PartnerTaskList from './PartnerTaskList'
import PartnerReferralsList from './PartnerReferralsList'
import PartnerEarningsChart from './PartnerEarningsChart'
import { Loader2 } from 'lucide-react'

interface PartnerOverviewContentProps {
  partnerId: string | null
  partnerType: 'location' | 'referral' | 'channel' | 'relationship' | 'contractor' | 'employee' | 'investor'
  onTabChange?: (tabId: string) => void
}

export default function PartnerOverviewContent({ partnerId, partnerType, onTabChange }: PartnerOverviewContentProps) {
  const [dateRange, setDateRange] = useState('30d')
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!partnerId) {
      setData(null)
      return
    }

    setLoading(true)
    setError(null)

    fetch(`/api/admin/partner-overview/${partnerType}/${partnerId}?dateRange=${dateRange}`)
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          setData(result)
        } else {
          setError(result.error || 'Failed to load data')
        }
      })
      .catch(err => {
        console.error('Error fetching partner overview:', err)
        setError('Failed to load partner data')
      })
      .finally(() => setLoading(false))
  }, [partnerId, partnerType, dateRange])

  if (!partnerId) {
    return (
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-8 text-center">
        <p className="text-[#64748B]">Select a partner to view their overview</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-8 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
        <span className="ml-3 text-[#64748B]">Loading partner data...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-8 text-center">
        <p className="text-red-400">{error}</p>
      </div>
    )
  }

  if (!data) return null

  const showReferralsList = ['referral', 'channel', 'relationship'].includes(partnerType)
  const showEarningsChart = partnerType === 'location'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">{data.partner?.name}</h2>
          <p className="text-[#64748B] text-sm">
            {data.partner?.partner_id} • {data.partner?.email}
            {data.partner?.pipeline_stage && (
              <span className="ml-2 px-2 py-0.5 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded text-xs">
                {data.partner.pipeline_stage.replace(/_/g, ' ')}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <PartnerDateFilter value={dateRange} onChange={setDateRange} />
          <PartnerQuickActions partnerId={partnerId} partnerType={partnerType} />
        </div>
      </div>

      {/* Stats */}
      {data.stats && data.stats.length > 0 && (
        <PartnerOverviewStats
          stats={data.stats}
          visibleTabs={data.visible_tabs || []}
          onStatClick={onTabChange}
        />
      )}

      {/* Two column layout for tasks and chart/referrals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tasks */}
        <PartnerTaskList tasks={data.tasks || []} />

        {/* Earnings Chart or Referrals List */}
        {showEarningsChart && (
          <PartnerEarningsChart data={data.earnings_history || []} />
        )}
        {showReferralsList && (
          <PartnerReferralsList
            referrals={data.referrals || []}
            onReferralClick={(ref) => console.log('View referral:', ref.id)}
            onFollowUpClick={(ref) => console.log('Follow up:', ref.id)}
          />
        )}
      </div>

      {/* Contractor-specific: Show earnings chart if available */}
      {partnerType === 'contractor' && data.earnings_history?.length > 0 && (
        <PartnerEarningsChart data={data.earnings_history} />
      )}
    </div>
  )
}
