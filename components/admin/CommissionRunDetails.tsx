'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  ArrowLeft, Calculator, CheckCircle2, XCircle, Clock, DollarSign,
  Edit2, Save, X, Send, Loader2, AlertCircle, TrendingUp, Users,
  Calendar, RefreshCw, Eye, ChevronDown, ChevronUp, Undo2,
  Building, HardDrive
} from 'lucide-react'

interface CommissionRunItem {
  id: string
  partner_id: string
  partner_type: string
  partner_name: string
  company_name?: string
  period: string
  gross_amount: number
  commission_rate: number
  original_rate?: number
  rate_adjusted_by?: string
  rate_adjusted_at?: string
  net_amount: number
  status: 'pending' | 'calculated' | 'adjusted' | 'approved' | 'rejected' | 'processing' | 'paid' | 'failed'
  earnings_breakdown?: Array<{
    source: string
    device_id: string | null
    venue_id: string | null
    venue_name?: string
    device_name?: string
    tokens: number
    usd_value: number
    data_gb?: number
  }>
  commission_type?: string
  has_minimum_guarantee?: boolean
  minimum_guarantee_amount?: number
  minimum_applied?: boolean
  calculation_details?: {
    xnet_earnings?: number
    helium_earnings?: number
    total_gb?: number
    token_prices?: { syx: number; syh: number }
  }
  notes?: string
  approved_by?: string
  approved_at?: string
  paid_at?: string
  trolley_payment_id?: string
}

interface CommissionRun {
  id: string
  period: string
  status: string
  total_gross: number
  total_net: number
  partner_count: number
  created_at: string
  created_by_name?: string
  calculated_at?: string
  approved_at?: string
  processed_at?: string
}

interface Props {
  runId: string
  onBack: () => void
}

export default function CommissionRunDetails({ runId, onBack }: Props) {
  const [run, setRun] = useState<CommissionRun | null>(null)
  const [items, setItems] = useState<CommissionRunItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingItem, setEditingItem] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<{ rate?: number; notes?: string }>({})
  const [expandedItem, setExpandedItem] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')
  const [viewMode, setViewMode] = useState<'partner' | 'location' | 'device'>('partner')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      // Fetch run details
      const runRes = await fetch(`/api/admin/commissions/runs/${runId}`)
      const runData = await runRes.json()

      // Fetch run items
      const itemsRes = await fetch(`/api/admin/commissions/runs/${runId}/items`)
      const itemsData = await itemsRes.json()
      const fetchedItems = itemsData.success ? (itemsData.items || []) : []

      if (runData.success) {
        // Calculate totals from items since run may not have them
        const totalGross = fetchedItems.reduce((sum: number, i: any) => sum + (parseFloat(i.gross_amount) || 0), 0)
        const totalNet = fetchedItems.reduce((sum: number, i: any) => sum + (parseFloat(i.net_amount) || 0), 0)
        setRun({
          ...runData.run,
          total_gross: totalGross,
          total_net: totalNet,
          partner_count: fetchedItems.length
        })
      }

      setItems(fetchedItems)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [runId])

  useEffect(() => { load() }, [load])

  const handleApprove = async (itemId: string) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/items/${itemId}/approve`, {
        method: 'POST'
      })
      const data = await res.json()
      if (data.success) {
        setItems(items.map(i => i.id === itemId ? { ...i, status: 'approved' } : i))
        setMessage({ type: 'success', text: 'Item approved' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to approve' })
    } finally {
      setSaving(false)
    }
  }

  const handleReject = async (itemId: string) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/items/${itemId}/reject`, {
        method: 'POST'
      })
      const data = await res.json()
      if (data.success) {
        setItems(items.map(i => i.id === itemId ? { ...i, status: 'rejected' } : i))
        setMessage({ type: 'success', text: 'Item rejected' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to reject' })
    } finally {
      setSaving(false)
    }
  }

  const handleUnapprove = async (itemId: string) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/items/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'calculated' })
      })
      const data = await res.json()
      if (data.success) {
        setItems(items.map(i => i.id === itemId ? { ...i, status: 'calculated' } : i))
        setMessage({ type: 'success', text: 'Item returned to pending' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to unapprove' })
    } finally {
      setSaving(false)
    }
  }

  const handleSaveEdit = async (itemId: string) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/items/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      })
      const data = await res.json()
      if (data.success) {
        setItems(items.map(i => i.id === itemId ? { ...i, ...data.item } : i))
        setEditingItem(null)
        setEditForm({})
        setMessage({ type: 'success', text: 'Changes saved' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to save' })
    } finally {
      setSaving(false)
    }
  }

  const handleApproveAll = async () => {
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/approve`, {
        method: 'POST'
      })
      const data = await res.json()
      if (data.success) {
        load()
        setMessage({ type: 'success', text: `Approved ${data.count} items` })
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to approve all' })
    } finally {
      setSaving(false)
    }
  }

  const handleProcessPayouts = async () => {
    if (!confirm('Process all approved commissions via Trolley? This will initiate actual payments.')) return
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/process-payouts`, {
        method: 'POST'
      })
      const data = await res.json()
      if (data.success) {
        load()
        setMessage({ type: 'success', text: `Processing ${data.processed} payouts via Trolley` })
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to process' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to process payouts' })
    } finally {
      setSaving(false)
    }
  }

  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
  const fmtPeriod = (p: string) => {
    const [y, m] = p.split('-')
    return new Date(parseInt(y), parseInt(m) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }

  const filteredItems = items.filter(i => {
    if (filter === 'all') return true
    if (filter === 'pending') return !['approved', 'rejected', 'processing', 'paid'].includes(i.status)
    return i.status === filter
  })
  const pendingCount = items.filter(i => !['approved', 'rejected', 'processing', 'paid'].includes(i.status)).length
  const approvedCount = items.filter(i => i.status === 'approved').length

  // Aggregate earnings by venue for "By Location" view
  const locationData = useMemo(() => {
    if (viewMode !== 'location') return []
    const venueMap = new Map<string, {
      venue_id: string; venue_name: string
      total_tokens: number; total_usd: number; total_commission: number
      partners: Set<string>
    }>()
    for (const item of items) {
      if (!item.earnings_breakdown) continue
      for (const eb of item.earnings_breakdown) {
        const key = eb.venue_id || 'unassigned'
        const existing = venueMap.get(key) || {
          venue_id: key, venue_name: eb.venue_name || key,
          total_tokens: 0, total_usd: 0, total_commission: 0,
          partners: new Set<string>()
        }
        existing.total_tokens += eb.tokens
        existing.total_usd += eb.usd_value
        existing.partners.add(item.partner_name)
        venueMap.set(key, existing)
      }
      const itemTotal = item.earnings_breakdown.reduce((s, e) => s + e.usd_value, 0)
      if (itemTotal > 0) {
        for (const eb of item.earnings_breakdown) {
          const key = eb.venue_id || 'unassigned'
          const existing = venueMap.get(key)!
          existing.total_commission += (eb.usd_value / itemTotal) * item.net_amount
        }
      }
    }
    return Array.from(venueMap.values()).sort((a, b) => b.total_usd - a.total_usd)
  }, [items, viewMode])

  // Aggregate earnings by device for "By Device" view
  const deviceData = useMemo(() => {
    if (viewMode !== 'device') return []
    const deviceMap = new Map<string, {
      device_id: string; source: string; venue_name: string
      total_tokens: number; total_usd: number; total_commission: number
    }>()
    for (const item of items) {
      if (!item.earnings_breakdown) continue
      for (const eb of item.earnings_breakdown) {
        const key = `${eb.device_id || 'unknown'}-${eb.source}`
        const existing = deviceMap.get(key) || {
          device_id: eb.device_id || 'unknown', source: eb.source,
          venue_name: eb.venue_name || eb.venue_id || '—',
          total_tokens: 0, total_usd: 0, total_commission: 0
        }
        existing.total_tokens += eb.tokens
        existing.total_usd += eb.usd_value
        deviceMap.set(key, existing)
      }
      const itemTotal = item.earnings_breakdown.reduce((s, e) => s + e.usd_value, 0)
      if (itemTotal > 0) {
        for (const eb of item.earnings_breakdown) {
          const key = `${eb.device_id || 'unknown'}-${eb.source}`
          const existing = deviceMap.get(key)!
          existing.total_commission += (eb.usd_value / itemTotal) * item.net_amount
        }
      }
    }
    return Array.from(deviceMap.values()).sort((a, b) => b.total_usd - a.total_usd)
  }, [items, viewMode])

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-[#1A1F3A]">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
              <Calculator className="w-6 h-6 text-[#0EA5E9]" />
              {run ? fmtPeriod(run.period) : 'Commission Run'}
            </h2>
            <p className="text-[#64748B] text-sm">Review and approve individual calculations</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={load} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] text-white rounded-lg hover:bg-[#2D3B5F]">
            <RefreshCw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} /> Refresh
          </button>
          {pendingCount > 0 && (
            <button onClick={handleApproveAll} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-[#10F981]/10 border border-[#10F981]/30 text-[#10F981] rounded-lg hover:bg-[#10F981]/20">
              <CheckCircle2 className="w-4 h-4" /> Approve All ({pendingCount})
            </button>
          )}
          {approvedCount > 0 && run?.status !== 'processing' && run?.status !== 'completed' && (
            <button onClick={handleProcessPayouts} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80">
              <Send className="w-4 h-4" /> Process Payouts ({approvedCount})
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className={`flex items-center gap-2 p-3 rounded-lg ${message.type === 'success' ? 'bg-[#10F981]/10 text-[#10F981]' : 'bg-red-500/10 text-red-400'}`}>
          {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          {message.text}
          <button onClick={() => setMessage(null)} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Summary Cards */}
      {run && (
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><Users className="w-4 h-4" /> Partners</div>
            <div className="text-2xl font-bold text-white">{run.partner_count}</div>
          </div>
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><TrendingUp className="w-4 h-4" /> Gross Earnings</div>
            <div className="text-2xl font-bold text-white">{fmt(run.total_gross)}</div>
          </div>
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><DollarSign className="w-4 h-4" /> Total Commissions</div>
            <div className="text-2xl font-bold text-[#10F981]">{fmt(run.total_net)}</div>
          </div>
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><Clock className="w-4 h-4" /> Status</div>
            <div className={`text-lg font-bold ${run.status === 'completed' ? 'text-[#10F981]' : run.status === 'processing' ? 'text-blue-400' : 'text-[#F59E0B]'}`}>
              {run.status.charAt(0).toUpperCase() + run.status.slice(1)}
            </div>
          </div>
        </div>
      )}

      {/* View Mode Toggle */}
      <div className="flex gap-2">
        {([
          { id: 'partner' as const, label: 'By Partner', icon: Users },
          { id: 'location' as const, label: 'By Location', icon: Building },
          { id: 'device' as const, label: 'By Device', icon: HardDrive },
        ]).map(view => (
          <button
            key={view.id}
            onClick={() => setViewMode(view.id)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
              viewMode === view.id
                ? 'bg-[#0EA5E9] text-white'
                : 'bg-[#1A1F3A] text-[#94A3B8] hover:text-white'
            }`}
          >
            <view.icon className="w-4 h-4" />
            {view.label}
          </button>
        ))}
      </div>

      {/* Filter Tabs (partner view only) */}
      {viewMode === 'partner' && <div className="flex gap-2 border-b border-[#2D3B5F]">
        {[
          { id: 'all', label: 'All', count: items.length },
          { id: 'pending', label: 'Pending', count: pendingCount },
          { id: 'approved', label: 'Approved', count: approvedCount },
          { id: 'rejected', label: 'Rejected', count: items.filter(i => i.status === 'rejected').length }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id as any)}
            className={`px-4 py-3 ${filter === tab.id ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9]' : 'text-[#94A3B8]'}`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>}

      {/* Location View */}
      {viewMode === 'location' && (
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[#64748B] text-xs border-b border-[#2D3B5F]">
                <th className="text-left p-3">Venue</th>
                <th className="text-left p-3">Partner(s)</th>
                <th className="text-right p-3">Gross Earnings</th>
                <th className="text-right p-3">Partner Commission</th>
                <th className="text-right p-3">SkyYield Net</th>
                <th className="text-right p-3">Margin</th>
              </tr>
            </thead>
            <tbody>
              {locationData.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-[#64748B]">No breakdown data available</td></tr>
              ) : locationData.map(loc => {
                const skyNet = loc.total_usd - loc.total_commission
                const margin = loc.total_usd > 0 ? (skyNet / loc.total_usd * 100) : 0
                return (
                  <tr key={loc.venue_id} className="border-b border-[#2D3B5F]/50 hover:bg-[#0A0F2C]/50">
                    <td className="p-3 text-white font-medium">{loc.venue_name}</td>
                    <td className="p-3 text-[#94A3B8]">{Array.from(loc.partners).join(', ')}</td>
                    <td className="p-3 text-right text-white">{fmt(loc.total_usd)}</td>
                    <td className="p-3 text-right text-[#F59E0B]">{fmt(loc.total_commission)}</td>
                    <td className="p-3 text-right text-[#10F981]">{fmt(skyNet)}</td>
                    <td className={`p-3 text-right font-medium ${margin >= 50 ? 'text-[#10F981]' : margin >= 25 ? 'text-[#F59E0B]' : 'text-red-400'}`}>
                      {margin.toFixed(1)}%
                    </td>
                  </tr>
                )
              })}
              {locationData.length > 0 && (
                <tr className="font-medium border-t border-[#2D3B5F]">
                  <td className="p-3 text-white" colSpan={2}>Totals</td>
                  <td className="p-3 text-right text-white">{fmt(locationData.reduce((s, l) => s + l.total_usd, 0))}</td>
                  <td className="p-3 text-right text-[#F59E0B]">{fmt(locationData.reduce((s, l) => s + l.total_commission, 0))}</td>
                  <td className="p-3 text-right text-[#10F981]">{fmt(locationData.reduce((s, l) => s + l.total_usd - l.total_commission, 0))}</td>
                  <td className="p-3 text-right text-white">
                    {(() => { const g = locationData.reduce((s, l) => s + l.total_usd, 0); const n = locationData.reduce((s, l) => s + l.total_usd - l.total_commission, 0); return g > 0 ? (n / g * 100).toFixed(1) + '%' : '—' })()}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Device View */}
      {viewMode === 'device' && (
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[#64748B] text-xs border-b border-[#2D3B5F]">
                <th className="text-left p-3">Device ID</th>
                <th className="text-left p-3">Source</th>
                <th className="text-left p-3">Venue</th>
                <th className="text-right p-3">Tokens</th>
                <th className="text-right p-3">Gross USD</th>
                <th className="text-right p-3">Commission</th>
                <th className="text-right p-3">SkyYield Net</th>
                <th className="text-right p-3">Margin</th>
              </tr>
            </thead>
            <tbody>
              {deviceData.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-8 text-[#64748B]">No breakdown data available</td></tr>
              ) : deviceData.map((dev, i) => {
                const skyNet = dev.total_usd - dev.total_commission
                const margin = dev.total_usd > 0 ? (skyNet / dev.total_usd * 100) : 0
                return (
                  <tr key={i} className="border-b border-[#2D3B5F]/50 hover:bg-[#0A0F2C]/50">
                    <td className="p-3 text-white font-mono text-xs">{dev.device_id.slice(0, 12)}...</td>
                    <td className="p-3">
                      <span className={`px-1.5 py-0.5 rounded text-xs ${
                        dev.source === 'xnet' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'
                      }`}>{dev.source.toUpperCase()}</span>
                    </td>
                    <td className="p-3 text-[#94A3B8]">{dev.venue_name}</td>
                    <td className="p-3 text-right text-white">{dev.total_tokens.toFixed(4)}</td>
                    <td className="p-3 text-right text-white">{fmt(dev.total_usd)}</td>
                    <td className="p-3 text-right text-[#F59E0B]">{fmt(dev.total_commission)}</td>
                    <td className="p-3 text-right text-[#10F981]">{fmt(skyNet)}</td>
                    <td className={`p-3 text-right font-medium ${margin >= 50 ? 'text-[#10F981]' : margin >= 25 ? 'text-[#F59E0B]' : 'text-red-400'}`}>
                      {margin.toFixed(1)}%
                    </td>
                  </tr>
                )
              })}
              {deviceData.length > 0 && (
                <tr className="font-medium border-t border-[#2D3B5F]">
                  <td className="p-3 text-white" colSpan={4}>Totals</td>
                  <td className="p-3 text-right text-white">{fmt(deviceData.reduce((s, d) => s + d.total_usd, 0))}</td>
                  <td className="p-3 text-right text-[#F59E0B]">{fmt(deviceData.reduce((s, d) => s + d.total_commission, 0))}</td>
                  <td className="p-3 text-right text-[#10F981]">{fmt(deviceData.reduce((s, d) => s + d.total_usd - d.total_commission, 0))}</td>
                  <td className="p-3 text-right text-white">
                    {(() => { const g = deviceData.reduce((s, d) => s + d.total_usd, 0); const n = deviceData.reduce((s, d) => s + d.total_usd - d.total_commission, 0); return g > 0 ? (n / g * 100).toFixed(1) + '%' : '—' })()}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Items List (Partner view) */}
      {viewMode === 'partner' && <div className="space-y-3">
        {filteredItems.length === 0 ? (
          <div className="text-center py-12 text-[#64748B]">No items found</div>
        ) : filteredItems.map(item => (
          <div key={item.id} className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
            {/* Main Row */}
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-4">
                <button onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)} className="p-1 text-[#94A3B8] hover:text-white">
                  {expandedItem === item.id ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </button>
                <div>
                  <div className="text-white font-medium">{item.partner_name}</div>
                  <div className="text-[#64748B] text-sm">{item.company_name} • {item.partner_type.replace('_', ' ')}</div>
                </div>
              </div>

              <div className="flex items-center gap-6">
                {/* Gross */}
                <div className="text-right">
                  <div className="text-[#64748B] text-xs">Gross</div>
                  <div className="text-white">{fmt(item.gross_amount)}</div>
                </div>

                {/* Rate */}
                <div className="text-right">
                  <div className="text-[#64748B] text-xs">Rate</div>
                  {editingItem === item.id ? (
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={editForm.rate ?? item.commission_rate}
                      onChange={e => setEditForm({ ...editForm, rate: parseFloat(e.target.value) })}
                      className="w-16 px-2 py-1 bg-[#0A0F2C] border border-[#2D3B5F] rounded text-white text-sm"
                    />
                  ) : (
                    <div className="text-[#0EA5E9]">
                      {item.commission_rate}%
                      {item.original_rate != null && item.original_rate !== item.commission_rate && (
                        <span className="text-[#F59E0B] text-xs ml-1" title={`Originally ${item.original_rate}%`}>
                          (was {item.original_rate}%)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Net */}
                <div className="text-right">
                  <div className="text-[#64748B] text-xs">Commission</div>
                  <div className="text-[#10F981] font-medium">{fmt(item.net_amount)}</div>
                </div>

                {/* Status Badge */}
                <span className={`px-2 py-1 rounded text-xs ${
                  item.status === 'paid' ? 'bg-green-500/20 text-green-400' :
                  item.status === 'approved' ? 'bg-blue-500/20 text-blue-400' :
                  item.status === 'processing' ? 'bg-purple-500/20 text-purple-400' :
                  item.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                  'bg-yellow-500/20 text-yellow-400'
                }`}>
                  {item.status}
                </span>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  {editingItem === item.id ? (
                    <>
                      <button onClick={() => handleSaveEdit(item.id)} disabled={saving} className="p-2 text-[#10F981] bg-[#10F981]/10 rounded hover:bg-[#10F981]/20">
                        <Save className="w-4 h-4" />
                      </button>
                      <button onClick={() => { setEditingItem(null); setEditForm({}) }} className="p-2 text-[#94A3B8] hover:text-white">
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      {!['paid', 'processing'].includes(item.status) && (
                        <>
                          <button onClick={() => { setEditingItem(item.id); setEditForm({ rate: item.commission_rate, notes: item.notes }) }} className="p-2 text-[#0EA5E9] bg-[#0EA5E9]/10 rounded hover:bg-[#0EA5E9]/20" title="Edit">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {item.status !== 'approved' && (
                            <button onClick={() => handleApprove(item.id)} disabled={saving} className="p-2 text-[#10F981] bg-[#10F981]/10 rounded hover:bg-[#10F981]/20" title="Approve">
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {item.status !== 'rejected' && item.status !== 'approved' && (
                            <button onClick={() => handleReject(item.id)} disabled={saving} className="p-2 text-red-400 bg-red-400/10 rounded hover:bg-red-400/20" title="Reject">
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                          {(item.status === 'approved' || item.status === 'rejected') && (
                            <button onClick={() => handleUnapprove(item.id)} disabled={saving} className="p-2 text-[#F59E0B] bg-[#F59E0B]/10 rounded hover:bg-[#F59E0B]/20" title="Undo approval/rejection">
                              <Undo2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Expanded Details */}
            {expandedItem === item.id && (
              <div className="border-t border-[#2D3B5F] p-4 bg-[#0A0F2C] space-y-4">
                {/* Commission Formula */}
                <div className="p-3 bg-[#1A1F3A] rounded-lg">
                  <div className="text-[#64748B] text-xs mb-1">Commission Formula</div>
                  <div className="text-[#0EA5E9] font-mono text-sm">
                    {item.commission_type === 'flat_fee'
                      ? `Flat fee: ${fmt(item.net_amount)}/month`
                      : item.commission_type === 'per_gb'
                      ? `${item.calculation_details?.total_gb?.toFixed(2) || '0'} GB × ${fmt(item.commission_rate)}/GB = ${fmt(item.net_amount)}`
                      : `${fmt(item.gross_amount)} gross × ${(item.commission_rate * 100).toFixed(1)}% = ${fmt(item.net_amount)}`}
                  </div>
                  {item.minimum_applied && (
                    <div className="text-amber-400 text-xs mt-1">
                      Minimum guarantee of {fmt(item.minimum_guarantee_amount || 0)} applied (calculated was {fmt(item.gross_amount)})
                    </div>
                  )}
                </div>

                {/* Per-Device/Venue Breakdown Table */}
                {item.earnings_breakdown && item.earnings_breakdown.length > 0 && (
                  <div>
                    <h4 className="text-white font-medium mb-2">Earnings by Device</h4>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-[#64748B] text-xs border-b border-[#2D3B5F]">
                          <th className="text-left py-2">Source</th>
                          <th className="text-left py-2">Venue</th>
                          <th className="text-right py-2">Tokens</th>
                          <th className="text-right py-2">USD Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {item.earnings_breakdown.map((eb, i) => (
                          <tr key={i} className="border-b border-[#2D3B5F]/50">
                            <td className="py-2">
                              <span className={`px-1.5 py-0.5 rounded text-xs ${
                                eb.source === 'xnet' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'
                              }`}>{eb.source.toUpperCase()}</span>
                            </td>
                            <td className="py-2 text-[#94A3B8]">{eb.venue_name || eb.venue_id || '—'}</td>
                            <td className="py-2 text-right text-white">{eb.tokens.toFixed(4)}</td>
                            <td className="py-2 text-right text-[#10F981]">{fmt(eb.usd_value)}</td>
                          </tr>
                        ))}
                        <tr className="font-medium">
                          <td colSpan={3} className="py-2 text-white">Total</td>
                          <td className="py-2 text-right text-[#10F981]">
                            {fmt(item.earnings_breakdown.reduce((sum, eb) => sum + eb.usd_value, 0))}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Flat summary fallback if no breakdown */}
                {(!item.earnings_breakdown || item.earnings_breakdown.length === 0) && item.calculation_details && (
                  <div>
                    <h4 className="text-white font-medium mb-2">Earnings Summary</h4>
                    <div className="space-y-1 text-sm">
                      {item.calculation_details.xnet_earnings !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">XNET Earnings:</span>
                          <span className="text-white">{fmt(item.calculation_details.xnet_earnings)}</span>
                        </div>
                      )}
                      {item.calculation_details.helium_earnings !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Helium Earnings:</span>
                          <span className="text-white">{fmt(item.calculation_details.helium_earnings)}</span>
                        </div>
                      )}
                      {item.calculation_details.total_gb !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Total GB:</span>
                          <span className="text-white">{item.calculation_details.total_gb.toFixed(2)} GB</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  {/* Notes */}
                  <div>
                    <h4 className="text-white font-medium mb-2">Notes</h4>
                    {editingItem === item.id ? (
                      <textarea
                        value={editForm.notes ?? item.notes ?? ''}
                        onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                        className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm h-20"
                        placeholder="Add notes..."
                      />
                    ) : (
                      <p className="text-[#94A3B8] text-sm">{item.notes || 'No notes'}</p>
                    )}
                  </div>

                  {/* Payment Info */}
                  <div>
                    <h4 className="text-white font-medium mb-2">Payment Info</h4>
                    <div className="space-y-1 text-sm">
                      {item.approved_by && (
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Approved by:</span>
                          <span className="text-white">{item.approved_by}</span>
                        </div>
                      )}
                      {item.approved_at && (
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Approved at:</span>
                          <span className="text-white">{new Date(item.approved_at).toLocaleDateString()}</span>
                        </div>
                      )}
                      {item.trolley_payment_id && (
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Trolley ID:</span>
                          <span className="text-[#0EA5E9] font-mono text-xs">{item.trolley_payment_id}</span>
                        </div>
                      )}
                      {item.paid_at && (
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Paid at:</span>
                          <span className="text-[#10F981]">{new Date(item.paid_at).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>}
    </div>
  )
}
