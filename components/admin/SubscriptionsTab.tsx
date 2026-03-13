'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  CreditCard, Users, DollarSign, Search, Filter, Calendar,
  CheckCircle, Clock, PauseCircle, XCircle, AlertTriangle,
  ChevronDown, Download, TrendingUp, X
} from 'lucide-react'

interface Subscription {
  id: string
  user_id: string
  user_email: string
  user_name: string
  stripe_customer_id: string
  stripe_subscription_id: string
  plan_type: string
  plan_name: string
  status: string
  amount: number
  currency: string
  interval: string
  calculations_used: number
  calculations_limit: number
  current_period_start: string
  current_period_end: string
  trial_end: string | null
  paused_at: string | null
  paused_until: string | null
  canceled_at: string | null
  cancel_at_period_end: boolean
  created_at: string
}

interface Stats {
  total: number
  active: number
  trialing: number
  paused: number
  canceled: number
  pastDue: number
  byPlan: Record<string, number>
  mrr: number
}

const STATUS_CONFIG: Record<string, { label: string; bgColor: string; textColor: string; icon: any }> = {
  active: { label: 'Active', bgColor: 'bg-green-500/20', textColor: 'text-green-400', icon: CheckCircle },
  trialing: { label: 'Trial', bgColor: 'bg-blue-500/20', textColor: 'text-blue-400', icon: Clock },
  paused: { label: 'Paused', bgColor: 'bg-yellow-500/20', textColor: 'text-yellow-400', icon: PauseCircle },
  canceled: { label: 'Canceled', bgColor: 'bg-gray-500/20', textColor: 'text-gray-400', icon: XCircle },
  past_due: { label: 'Past Due', bgColor: 'bg-red-500/20', textColor: 'text-red-400', icon: AlertTriangle },
  unpaid: { label: 'Unpaid', bgColor: 'bg-red-500/20', textColor: 'text-red-400', icon: AlertTriangle },
}

const PLAN_CONFIG: Record<string, { label: string; color: string }> = {
  free: { label: 'Free', color: 'text-gray-400' },
  basic: { label: 'Basic', color: 'text-blue-400' },
  pro: { label: 'Pro', color: 'text-purple-400' },
  enterprise: { label: 'Enterprise', color: 'text-amber-400' },
}

export default function SubscriptionsTab() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [stats, setStats] = useState<Stats>({
    total: 0, active: 0, trialing: 0, paused: 0, canceled: 0, pastDue: 0, byPlan: {}, mrr: 0
  })
  const [loading, setLoading] = useState(true)
  const [selectedSubscription, setSelectedSubscription] = useState<Subscription | null>(null)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [planFilter, setPlanFilter] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    loadSubscriptions()
  }, [statusFilter, planFilter])

  const loadSubscriptions = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      params.append('isAdmin', 'true')
      if (statusFilter) params.append('status', statusFilter)
      if (planFilter) params.append('planType', planFilter)

      const res = await fetch(`/api/subscriptions?${params.toString()}`)
      const data = await res.json()

      if (data.success) {
        setSubscriptions(data.subscriptions || [])
        setStats(data.stats || stats)
      }
    } catch (err) {
      console.error('Failed to load subscriptions:', err)
    } finally {
      setLoading(false)
    }
  }

  // Client-side search filter
  const filteredSubscriptions = useMemo(() => {
    if (!searchTerm) return subscriptions
    const term = searchTerm.toLowerCase()
    return subscriptions.filter(sub =>
      sub.user_email?.toLowerCase().includes(term) ||
      sub.user_name?.toLowerCase().includes(term) ||
      sub.user_id?.toLowerCase().includes(term)
    )
  }, [subscriptions, searchTerm])

  const getStatusBadge = (status: string) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.active
    const Icon = config.icon
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${config.bgColor} ${config.textColor}`}>
        <Icon className="w-3 h-3" />
        {config.label}
      </span>
    )
  }

  const getPlanBadge = (planType: string) => {
    const config = PLAN_CONFIG[planType] || PLAN_CONFIG.basic
    return (
      <span className={`text-sm font-medium ${config.color}`}>
        {config.label}
      </span>
    )
  }

  const formatCurrency = (amount: number, currency: string = 'usd') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100)
  }

  const exportToCSV = () => {
    const headers = ['User Email', 'User Name', 'Plan', 'Status', 'Amount', 'Usage', 'Created']
    const rows = filteredSubscriptions.map(sub => [
      sub.user_email || '',
      sub.user_name || '',
      sub.plan_name || sub.plan_type,
      STATUS_CONFIG[sub.status]?.label || sub.status,
      `${formatCurrency(sub.amount || 0)}/${sub.interval || 'month'}`,
      `${sub.calculations_used || 0}/${sub.calculations_limit === -1 ? 'Unlimited' : sub.calculations_limit}`,
      new Date(sub.created_at).toLocaleDateString()
    ])

    const csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `subscriptions-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const handlePause = async (subscriptionId: string, pauseDays: number) => {
    const pauseUntil = new Date()
    pauseUntil.setDate(pauseUntil.getDate() + pauseDays)

    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pause',
          subscriptionId,
          pauseUntil: pauseUntil.toISOString(),
          reason: 'Admin paused'
        })
      })

      if (res.ok) {
        loadSubscriptions()
        setSelectedSubscription(null)
      }
    } catch (err) {
      console.error('Failed to pause subscription:', err)
    }
  }

  const handleResume = async (subscriptionId: string) => {
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resume', subscriptionId })
      })

      if (res.ok) {
        loadSubscriptions()
        setSelectedSubscription(null)
      }
    } catch (err) {
      console.error('Failed to resume subscription:', err)
    }
  }

  const handleCancel = async (subscriptionId: string, immediately: boolean = false) => {
    if (!confirm(`Are you sure you want to ${immediately ? 'immediately cancel' : 'cancel at period end'} this subscription?`)) {
      return
    }

    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'cancel',
          subscriptionId,
          cancelImmediately: immediately,
          reason: 'Admin canceled'
        })
      })

      if (res.ok) {
        loadSubscriptions()
        setSelectedSubscription(null)
      }
    } catch (err) {
      console.error('Failed to cancel subscription:', err)
    }
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-blue-400" />
            <span className="text-[#64748B] text-xs">Total Subscribers</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.total}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="w-4 h-4 text-green-400" />
            <span className="text-[#64748B] text-xs">Active</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.active}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-blue-400" />
            <span className="text-[#64748B] text-xs">Trialing</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.trialing}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <PauseCircle className="w-4 h-4 text-yellow-400" />
            <span className="text-[#64748B] text-xs">Paused</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.paused}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span className="text-[#64748B] text-xs">MRR</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : formatCurrency(stats.mrr)}</div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search by email, name, or user ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg pl-10 pr-4 py-2 text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
            />
          </div>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
              showFilters ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-[#0EA5E9]' : 'border-[#2D3B5F] text-[#64748B] hover:text-white'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>

          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0EA5E9] text-white hover:bg-[#0EA5E9]/80 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>

        {showFilters && (
          <div className="mt-4 pt-4 border-t border-[#2D3B5F] grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[#64748B] text-xs mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="trialing">Trialing</option>
                <option value="paused">Paused</option>
                <option value="past_due">Past Due</option>
                <option value="canceled">Canceled</option>
              </select>
            </div>
            <div>
              <label className="block text-[#64748B] text-xs mb-1">Plan</label>
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                <option value="">All Plans</option>
                <option value="free">Free</option>
                <option value="basic">Basic</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Subscriptions Table */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#2D3B5F]">
          <h3 className="text-lg font-semibold text-white">All Subscriptions</h3>
          <p className="text-[#64748B] text-sm">Manage calculator subscriptions</p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B]">Loading subscriptions...</div>
        ) : filteredSubscriptions.length === 0 ? (
          <div className="p-8 text-center">
            <CreditCard className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No subscriptions found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-[#0A0F2C]">
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">User</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Plan</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Amount</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Usage</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Status</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Period End</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D3B5F]">
                {filteredSubscriptions.map((sub) => (
                  <tr
                    key={sub.id}
                    className="hover:bg-[#0A0F2C]/50 transition-colors cursor-pointer"
                    onClick={() => setSelectedSubscription(sub)}
                  >
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-white font-medium">{sub.user_name || sub.user_email || 'Unknown'}</p>
                        <p className="text-[#64748B] text-xs">{sub.user_email}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">{getPlanBadge(sub.plan_type)}</td>
                    <td className="px-4 py-3 text-white">
                      {sub.amount ? `${formatCurrency(sub.amount)}/${sub.interval || 'mo'}` : 'Free'}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {sub.calculations_used || 0} / {sub.calculations_limit === -1 ? '∞' : sub.calculations_limit}
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(sub.status)}</td>
                    <td className="px-4 py-3 text-[#64748B] text-sm">
                      {sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Subscription Detail Modal */}
      {selectedSubscription && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setSelectedSubscription(null)}>
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-[#2D3B5F] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">{selectedSubscription.user_name || selectedSubscription.user_email}</h3>
                <p className="text-[#64748B] text-sm">{selectedSubscription.user_email}</p>
              </div>
              <button onClick={() => setSelectedSubscription(null)} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Subscription Info */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#0EA5E9]" />
                  Subscription Details
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[#64748B]">Plan</p>
                    <p className="text-white">{selectedSubscription.plan_name || selectedSubscription.plan_type}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Status</p>
                    {getStatusBadge(selectedSubscription.status)}
                  </div>
                  <div>
                    <p className="text-[#64748B]">Amount</p>
                    <p className="text-white">
                      {selectedSubscription.amount
                        ? `${formatCurrency(selectedSubscription.amount)}/${selectedSubscription.interval || 'month'}`
                        : 'Free'
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Usage</p>
                    <p className="text-white">
                      {selectedSubscription.calculations_used || 0} / {selectedSubscription.calculations_limit === -1 ? 'Unlimited' : selectedSubscription.calculations_limit}
                    </p>
                  </div>
                </div>
              </div>

              {/* Billing Info */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0EA5E9]" />
                  Billing Period
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[#64748B]">Period Start</p>
                    <p className="text-white">
                      {selectedSubscription.current_period_start
                        ? new Date(selectedSubscription.current_period_start).toLocaleDateString()
                        : '-'
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Period End</p>
                    <p className="text-white">
                      {selectedSubscription.current_period_end
                        ? new Date(selectedSubscription.current_period_end).toLocaleDateString()
                        : '-'
                      }
                    </p>
                  </div>
                  {selectedSubscription.trial_end && (
                    <div>
                      <p className="text-[#64748B]">Trial Ends</p>
                      <p className="text-white">{new Date(selectedSubscription.trial_end).toLocaleDateString()}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-[#64748B]">Created</p>
                    <p className="text-white">{new Date(selectedSubscription.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>

              {/* Pause Info */}
              {selectedSubscription.paused_until && (
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
                  <p className="text-yellow-400 font-medium">Paused Until</p>
                  <p className="text-white">{new Date(selectedSubscription.paused_until).toLocaleDateString()}</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-[#2D3B5F] space-y-3">
              {/* Action Buttons */}
              {selectedSubscription.status === 'paused' ? (
                <button
                  onClick={() => handleResume(selectedSubscription.id)}
                  className="w-full px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-400 transition-colors"
                >
                  Resume Subscription
                </button>
              ) : selectedSubscription.status === 'active' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => handlePause(selectedSubscription.id, 7)}
                      className="px-3 py-2 bg-yellow-500/20 text-yellow-400 rounded-lg hover:bg-yellow-500/30 transition-colors text-sm"
                    >
                      Pause 1 Week
                    </button>
                    <button
                      onClick={() => handlePause(selectedSubscription.id, 30)}
                      className="px-3 py-2 bg-yellow-500/20 text-yellow-400 rounded-lg hover:bg-yellow-500/30 transition-colors text-sm"
                    >
                      Pause 1 Month
                    </button>
                    <button
                      onClick={() => handlePause(selectedSubscription.id, 90)}
                      className="px-3 py-2 bg-yellow-500/20 text-yellow-400 rounded-lg hover:bg-yellow-500/30 transition-colors text-sm"
                    >
                      Pause 3 Months
                    </button>
                  </div>
                  <button
                    onClick={() => handleCancel(selectedSubscription.id, false)}
                    className="w-full px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors"
                  >
                    Cancel at Period End
                  </button>
                </>
              )}

              <button
                onClick={() => setSelectedSubscription(null)}
                className="w-full px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
