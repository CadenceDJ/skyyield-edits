'use client'

// components/portal/PartnerPayments.tsx
// REPLACEMENT for existing broken component
// Uses /api/portal/payments endpoint which reads from trolley_payments table

import { useState, useEffect } from 'react'
import {
  DollarSign, CreditCard, Clock, CheckCircle, AlertCircle,
  RefreshCw, Calendar, FileText
} from 'lucide-react'

interface Payment {
  id: string
  payee_id: string
  amount: number | string
  currency: string
  status: string
  paid_at: string | null
  submitted_at: string | null
  trolley_payment_id: string
  metadata?: any
}

interface Summary {
  totalPaid: number
  totalPending: number
  paymentCount: number
  paidCount: number
  pendingCount: number
  lastPaymentDate: string | null
  lastPaymentAmount: number | null
}

interface PartnerPaymentsProps {
  partnerId?: string  // Keep for backwards compatibility
  partnerType: string
  trolleyRecipientId?: string  // Keep for backwards compatibility but not used
}

export default function PartnerPayments({ partnerId, partnerType, trolleyRecipientId }: PartnerPaymentsProps) {
  const [loading, setLoading] = useState(true)
  const [payments, setPayments] = useState<Payment[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [payeeIds, setPayeeIds] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<'overview' | 'payments'>('overview')

  useEffect(() => {
    loadPayments()
  }, [partnerType, partnerId])

  const loadPayments = async () => {
    setLoading(true)
    setError(null)
    try {
      // Build URL with partnerId if provided (for admin preview mode)
      const params = new URLSearchParams({ partnerType })
      if (partnerId) params.set('partnerId', partnerId)
      const res = await fetch(`/api/portal/payments?${params.toString()}`)
      const data = await res.json()

      console.log('[PartnerPayments] API Response:', data)

      if (data.success) {
        setPayments(data.payments || [])
        setSummary(data.summary || null)
        setPayeeIds(data.payeeIds || [])
      } else {
        setError(data.error || 'Failed to load payments')
      }
    } catch (err) {
      setError('Failed to connect to server')
      console.error('Error loading payments:', err)
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (amount: number | string | null | undefined) => {
    if (amount === null || amount === undefined) return '$0.00'
    const num = typeof amount === 'string' ? parseFloat(amount) : amount
    if (isNaN(num)) return '$0.00'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(num)
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '—'
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    } catch {
      return '—'
    }
  }

  const getStatusBadge = (status: string) => {
    const statusLower = status?.toLowerCase() || ''
    if (statusLower === 'paid' || statusLower === 'completed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs">
          <CheckCircle className="w-3 h-3" />
          Paid
        </span>
      )
    }
    if (statusLower === 'pending' || statusLower === 'deferred') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded text-xs">
          <Clock className="w-3 h-3" />
          Pending
        </span>
      )
    }
    if (statusLower === 'failed' || statusLower === 'error') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-500/20 text-red-400 rounded text-xs">
          <AlertCircle className="w-3 h-3" />
          Failed
        </span>
      )
    }
    return (
      <span className="px-2 py-1 bg-[#2D3B5F] text-[#94A3B8] rounded text-xs">
        {status || 'Unknown'}
      </span>
    )
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-white">Payment History</h2>
          <p className="text-[#94A3B8] text-sm">View your payment history and earnings</p>
        </div>
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-8 h-8 text-[#0EA5E9] animate-spin" />
          <span className="ml-3 text-[#94A3B8]">Loading payment data...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Payment History</h2>
          <p className="text-[#94A3B8] text-sm">View your payment history and earnings</p>
        </div>
        <button
          onClick={loadPayments}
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

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <DollarSign className="w-5 h-5 text-[#10F981]" />
              <span className="text-[#94A3B8] text-sm">Total Paid</span>
            </div>
            <div className="text-2xl font-bold text-[#10F981]">{formatCurrency(summary.totalPaid)}</div>
          </div>

          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <Clock className="w-5 h-5 text-yellow-400" />
              <span className="text-[#94A3B8] text-sm">Pending</span>
            </div>
            <div className="text-2xl font-bold text-yellow-400">{formatCurrency(summary.totalPending)}</div>
          </div>

          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <FileText className="w-5 h-5 text-[#0EA5E9]" />
              <span className="text-[#94A3B8] text-sm">Total Payments</span>
            </div>
            <div className="text-2xl font-bold text-white">{summary.paymentCount}</div>
          </div>

          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <Calendar className="w-5 h-5 text-[#0EA5E9]" />
              <span className="text-[#94A3B8] text-sm">Last Payment</span>
            </div>
            <div className="text-lg font-bold text-white">
              {summary.lastPaymentDate ? formatDate(summary.lastPaymentDate) : 'No payments yet'}
            </div>
            {summary.lastPaymentAmount && (
              <div className="text-sm text-[#10F981]">{formatCurrency(summary.lastPaymentAmount)}</div>
            )}
          </div>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            activeTab === 'overview'
              ? 'bg-[#0EA5E9] text-white'
              : 'bg-[#1A1F3A] text-[#94A3B8] hover:text-white border border-[#2D3B5F]'
          }`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            activeTab === 'payments'
              ? 'bg-[#0EA5E9] text-white'
              : 'bg-[#1A1F3A] text-[#94A3B8] hover:text-white border border-[#2D3B5F]'
          }`}
        >
          Payment History ({payments.length})
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Recent Payments Preview */}
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#2D3B5F] flex items-center justify-between">
              <h3 className="text-lg font-medium text-white">Recent Payments</h3>
              {payments.length > 3 && (
                <button
                  onClick={() => setActiveTab('payments')}
                  className="text-[#0EA5E9] text-sm hover:underline"
                >
                  View All
                </button>
              )}
            </div>
            {payments.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <DollarSign className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
                <div className="text-[#94A3B8]">No payments yet</div>
                <div className="text-[#64748B] text-sm mt-1">
                  Payments will appear here once processed through Trolley
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#2D3B5F]">
                {payments.slice(0, 3).map((payment, idx) => (
                  <div key={payment.id || idx} className="px-6 py-4 flex items-center justify-between">
                    <div>
                      <div className="text-white font-medium">{formatDate(payment.paid_at || payment.submitted_at)}</div>
                      <div className="text-[#64748B] text-sm font-mono">{payment.trolley_payment_id || payment.id}</div>
                    </div>
                    <div className="flex items-center gap-4">
                      {getStatusBadge(payment.status)}
                      <span className="text-[#10F981] font-bold">{formatCurrency(payment.amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tipalti Info */}
          {payeeIds.length > 0 && (
            <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
              <div className="flex items-start gap-3">
                <CreditCard className="w-5 h-5 text-[#0EA5E9] mt-0.5" />
                <div>
                  <p className="text-white font-medium">Payment Processing</p>
                  <p className="text-[#94A3B8] text-sm mt-1">
                    Payments are processed securely through Trolley. To update your payment method or
                    banking details, contact SkyYield support.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {payeeIds.map(id => (
                      <span key={id} className="text-xs bg-[#0A0F2C] text-[#0EA5E9] px-2 py-1 rounded font-mono">
                        {id}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Payments Tab - Full History */}
      {activeTab === 'payments' && (
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#2D3B5F]">
                <th className="text-left px-6 py-4 text-[#94A3B8] text-sm font-medium">Date</th>
                <th className="text-left px-6 py-4 text-[#94A3B8] text-sm font-medium">Reference</th>
                {payeeIds.length > 1 && (
                  <th className="text-left px-6 py-4 text-[#94A3B8] text-sm font-medium">Payee</th>
                )}
                <th className="text-right px-6 py-4 text-[#94A3B8] text-sm font-medium">Amount</th>
                <th className="text-center px-6 py-4 text-[#94A3B8] text-sm font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={payeeIds.length > 1 ? 5 : 4} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <DollarSign className="w-12 h-12 text-[#2D3B5F]" />
                      <div className="text-[#94A3B8]">No payments yet</div>
                      <div className="text-[#64748B] text-sm">
                        Payments will appear here once processed through Trolley
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                payments.map((payment, idx) => (
                  <tr
                    key={payment.id || idx}
                    className="border-t border-[#2D3B5F] hover:bg-[#0A0F2C]/50 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="text-white">{formatDate(payment.paid_at || payment.submitted_at)}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-[#0EA5E9] font-mono text-sm">
                        {payment.trolley_payment_id || payment.id}
                      </span>
                    </td>
                    {payeeIds.length > 1 && (
                      <td className="px-6 py-4">
                        <span className="text-[#94A3B8] font-mono text-xs">{payment.payee_id}</span>
                      </td>
                    )}
                    <td className="px-6 py-4 text-right">
                      <span className="text-[#10F981] font-medium">{formatCurrency(payment.amount)}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {getStatusBadge(payment.status)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
