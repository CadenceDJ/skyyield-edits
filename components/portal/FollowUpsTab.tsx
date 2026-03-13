'use client'

import { useState, useEffect } from 'react'
import { Users, Clock, AlertCircle, RefreshCw, CheckCircle, ArrowRight } from 'lucide-react'

interface FollowUp {
  id: string
  partner_id: string
  name: string
  company_name: string
  pipeline_stage: string
  created_at: string
  last_activity_at: string | null
  days_since_activity: number
  reason: string
  email?: string
}

interface FollowUpsTabProps {
  partnerId?: string
  partnerType?: string
  isAdmin?: boolean
}

export default function FollowUpsTab({ partnerId, partnerType, isAdmin = false }: FollowUpsTabProps) {
  const [followUps, setFollowUps] = useState<FollowUp[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchFollowUps()
  }, [partnerId, partnerType, isAdmin])

  const fetchFollowUps = async () => {
    setLoading(true)
    setError(null)
    try {
      // Build query params
      const params = new URLSearchParams()
      if (!isAdmin && partnerId) {
        params.set('referrerId', partnerId)
      }
      if (partnerType) {
        params.set('partnerType', partnerType)
      }

      const res = await fetch(`/api/admin/follow-ups?${params.toString()}`)
      const data = await res.json()

      if (data.success) {
        setFollowUps(data.followUps || [])
      } else {
        setError(data.error || 'Failed to load follow-ups')
      }
    } catch (err) {
      setError('Failed to connect to server')
      console.error('Error loading follow-ups:', err)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never'
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    } catch {
      return 'Unknown'
    }
  }

  const getStageColor = (stage: string) => {
    switch (stage) {
      case 'active': return 'bg-green-500/20 text-green-400'
      case 'trial': return 'bg-blue-500/20 text-blue-400'
      case 'pending': return 'bg-yellow-500/20 text-yellow-400'
      case 'onboarding': return 'bg-cyan-500/20 text-cyan-400'
      case 'stale': return 'bg-orange-500/20 text-orange-400'
      case 'churned': return 'bg-red-500/20 text-red-400'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const getPriorityColor = (days: number) => {
    if (days > 30) return 'text-red-400'
    if (days > 14) return 'text-orange-400'
    if (days > 7) return 'text-yellow-400'
    return 'text-gray-400'
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-white">Follow-Ups</h2>
          <p className="text-[#94A3B8] text-sm">
            {isAdmin ? 'Partners needing attention across all referrers' : 'Your referrals needing follow-up'}
          </p>
        </div>
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-8 h-8 text-[#0EA5E9] animate-spin" />
          <span className="ml-3 text-[#94A3B8]">Loading follow-ups...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Follow-Ups</h2>
          <p className="text-[#94A3B8] text-sm">
            {isAdmin ? 'Partners needing attention across all referrers' : 'Your referrals needing follow-up'}
          </p>
        </div>
        <button
          onClick={fetchFollowUps}
          className="flex items-center gap-2 px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] text-white rounded-lg hover:bg-[#2D3B5F] transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-red-400">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <Users className="w-5 h-5 text-[#0EA5E9]" />
            <span className="text-[#94A3B8] text-sm">Total</span>
          </div>
          <div className="text-2xl font-bold text-white">{followUps.length}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <AlertCircle className="w-5 h-5 text-red-400" />
            <span className="text-[#94A3B8] text-sm">Critical (30+ days)</span>
          </div>
          <div className="text-2xl font-bold text-red-400">
            {followUps.filter(f => f.days_since_activity > 30).length}
          </div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <Clock className="w-5 h-5 text-orange-400" />
            <span className="text-[#94A3B8] text-sm">Stale (14+ days)</span>
          </div>
          <div className="text-2xl font-bold text-orange-400">
            {followUps.filter(f => f.days_since_activity > 14 && f.days_since_activity <= 30).length}
          </div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <CheckCircle className="w-5 h-5 text-green-400" />
            <span className="text-[#94A3B8] text-sm">Recent ({"<"}7 days)</span>
          </div>
          <div className="text-2xl font-bold text-green-400">
            {followUps.filter(f => f.days_since_activity <= 7).length}
          </div>
        </div>
      </div>

      {/* Follow-Ups List */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0A0F2C]">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Partner</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Stage</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Last Activity</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Days Idle</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Reason</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Action</th>
            </tr>
          </thead>
          <tbody>
            {followUps.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <CheckCircle className="w-12 h-12 text-green-400" />
                    <div className="text-[#94A3B8]">No follow-ups needed!</div>
                    <div className="text-[#64748B] text-sm">
                      All your referrals are on track
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              followUps.map((followUp) => (
                <tr
                  key={followUp.id}
                  className="border-t border-[#2D3B5F] hover:bg-[#0A0F2C]/50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="text-white font-medium">{followUp.name || followUp.company_name}</div>
                    <div className="text-[#64748B] text-xs">{followUp.partner_id}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getStageColor(followUp.pipeline_stage)}`}>
                      {followUp.pipeline_stage?.replace(/_/g, ' ') || 'Unknown'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-[#94A3B8]">
                    {formatDate(followUp.last_activity_at)}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`font-bold ${getPriorityColor(followUp.days_since_activity)}`}>
                      {followUp.days_since_activity} days
                    </span>
                  </td>
                  <td className="px-6 py-4 text-[#94A3B8] text-sm">
                    {followUp.reason}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="flex items-center gap-1 px-3 py-1.5 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded hover:bg-[#0EA5E9]/30 transition-colors text-sm">
                      Contact
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
