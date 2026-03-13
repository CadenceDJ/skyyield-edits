// components/admin/AutomationLogs.tsx
'use client'

import { useState, useEffect } from 'react'
import {
  RefreshCw, CheckCircle, XCircle, AlertTriangle, Clock,
  ChevronDown, ChevronRight, Zap, Search
} from 'lucide-react'

interface AutomationLogEntry {
  id: string
  automation_id: string
  automation_name: string
  partner_id: string
  partner_type: string
  trigger_type: string
  trigger_data: any
  actions_executed: any[]
  actions_count: number
  status: 'pending' | 'running' | 'success' | 'partial' | 'failed' | 'skipped'
  error_message: string | null
  started_at: string
  completed_at: string | null
  duration_ms: number | null
  triggered_by: string
  created_at: string
}

interface LogSummary {
  total: number
  successful: number
  failed: number
  partial: number
  avgDuration: number
}

export default function AutomationLogs() {
  const [logs, setLogs] = useState<AutomationLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<LogSummary>({ total: 0, successful: 0, failed: 0, partial: 0, avgDuration: 0 })
  const [expandedLog, setExpandedLog] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterTrigger, setFilterTrigger] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [limit, setLimit] = useState(50)
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    loadLogs()
  }, [filterStatus, filterTrigger, limit, page])

  const loadLogs = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(page * limit),
        ...(filterStatus !== 'all' && { status: filterStatus }),
        ...(filterTrigger !== 'all' && { trigger_type: filterTrigger }),
      })
      const res = await fetch(`/api/admin/automations/logs?${params}`)
      const data = await res.json()
      setLogs(data.logs || [])
      setTotal(data.total || 0)
      setSummary(data.summary || { total: 0, successful: 0, failed: 0, partial: 0, avgDuration: 0 })
    } catch (err) {
      console.error('Failed to load automation logs:', err)
    } finally {
      setLoading(false)
    }
  }

  const statusColors: Record<string, { bg: string; text: string; icon: any }> = {
    success: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', icon: CheckCircle },
    failed: { bg: 'bg-red-500/20', text: 'text-red-400', icon: XCircle },
    partial: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', icon: AlertTriangle },
    pending: { bg: 'bg-blue-500/20', text: 'text-blue-400', icon: Clock },
    running: { bg: 'bg-blue-500/20', text: 'text-blue-400', icon: RefreshCw },
    skipped: { bg: 'bg-gray-500/20', text: 'text-gray-400', icon: Clock },
  }

  const filteredLogs = logs.filter(log => {
    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return (
      log.automation_name?.toLowerCase().includes(q) ||
      log.partner_type?.toLowerCase().includes(q) ||
      log.triggered_by?.toLowerCase().includes(q)
    )
  })

  const formatDuration = (ms: number | null) => {
    if (!ms) return '-'
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(1)}s`
  }

  const formatTime = (iso: string) => {
    const d = new Date(iso)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    const diffDays = Math.floor(diffHours / 24)
    if (diffDays < 7) return `${diffDays}d ago`
    return d.toLocaleDateString()
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <p className="text-2xl font-bold text-white">{summary.total}</p>
          <p className="text-[#64748B] text-sm">Total Runs</p>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <p className="text-2xl font-bold text-emerald-400">{summary.successful}</p>
          <p className="text-[#64748B] text-sm">Successful</p>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <p className="text-2xl font-bold text-red-400">{summary.failed}</p>
          <p className="text-[#64748B] text-sm">Failed</p>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <p className="text-2xl font-bold text-yellow-400">{summary.partial}</p>
          <p className="text-[#64748B] text-sm">Partial</p>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <p className="text-2xl font-bold text-[#0EA5E9]">{formatDuration(summary.avgDuration)}</p>
          <p className="text-[#64748B] text-sm">Avg Duration</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search automations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(0) }}
          className="px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
        >
          <option value="all">All Status</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="partial">Partial</option>
          <option value="skipped">Skipped</option>
        </select>
        <select
          value={filterTrigger}
          onChange={(e) => { setFilterTrigger(e.target.value); setPage(0) }}
          className="px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
        >
          <option value="all">All Triggers</option>
          <option value="webhook">Webhook</option>
          <option value="stage_change">Stage Change</option>
          <option value="manual">Manual</option>
          <option value="schedule">Schedule</option>
          <option value="form_submitted">Form</option>
        </select>
        <button
          onClick={loadLogs}
          className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg hover:bg-[#0EA5E9]/30"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Logs Table */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[#2D3B5F]">
              <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Time</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Automation</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Trigger</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Partner Type</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Duration</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Actions</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase"></th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.map(log => {
              const statusStyle = statusColors[log.status] || statusColors.pending
              const StatusIcon = statusStyle.icon
              const isExpanded = expandedLog === log.id

              return (
                <>
                  <tr
                    key={log.id}
                    className="border-b border-[#2D3B5F]/50 hover:bg-[#2D3B5F]/20 cursor-pointer"
                    onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                  >
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">{formatTime(log.started_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-purple-400" />
                        <span className="text-sm text-white">{log.automation_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">{log.trigger_type}</td>
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">{log.partner_type?.replace('_', ' ')}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs ${statusStyle.bg} ${statusStyle.text}`}>
                        <StatusIcon className="w-3 h-3" />
                        {log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">{formatDuration(log.duration_ms)}</td>
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">{log.actions_count}</td>
                    <td className="px-4 py-3">
                      {isExpanded ? <ChevronDown className="w-4 h-4 text-[#64748B]" /> : <ChevronRight className="w-4 h-4 text-[#64748B]" />}
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr key={`${log.id}-detail`}>
                      <td colSpan={8} className="px-4 py-4 bg-[#0A0F2C]">
                        <div className="space-y-3">
                          {/* Trigger Data */}
                          <div>
                            <h4 className="text-xs font-medium text-[#64748B] uppercase mb-1">Trigger</h4>
                            <p className="text-sm text-[#94A3B8]">{log.triggered_by}</p>
                          </div>
                          {/* Actions Executed */}
                          <div>
                            <h4 className="text-xs font-medium text-[#64748B] uppercase mb-2">Actions Executed</h4>
                            <div className="space-y-1">
                              {(log.actions_executed || []).map((action: any, i: number) => (
                                <div key={i} className="flex items-center gap-2 text-sm">
                                  {action.success ? (
                                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <XCircle className="w-3.5 h-3.5 text-red-400" />
                                  )}
                                  <span className="text-[#94A3B8]">{action.type}</span>
                                  {action.error && (
                                    <span className="text-red-400 text-xs">— {action.error}</span>
                                  )}
                                  {action.data && (
                                    <span className="text-[#64748B] text-xs">
                                      {JSON.stringify(action.data).substring(0, 100)}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                          {/* Error Message */}
                          {log.error_message && (
                            <div>
                              <h4 className="text-xs font-medium text-red-400 uppercase mb-1">Error</h4>
                              <pre className="text-xs text-red-300 bg-red-500/10 p-2 rounded overflow-x-auto">
                                {log.error_message}
                              </pre>
                            </div>
                          )}
                          {/* Timestamps */}
                          <div className="flex gap-6 text-xs text-[#64748B]">
                            <span>Started: {new Date(log.started_at).toLocaleString()}</span>
                            {log.completed_at && <span>Completed: {new Date(log.completed_at).toLocaleString()}</span>}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              )
            })}
          </tbody>
        </table>

        {/* Empty State */}
        {filteredLogs.length === 0 && !loading && (
          <div className="text-center py-12 text-[#64748B]">
            <Zap className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No automation logs found</p>
            <p className="text-sm mt-1">Logs will appear here when automations are triggered</p>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="text-center py-12 text-[#64748B]">
            <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin" />
            <p>Loading logs...</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-[#64748B]">
            Showing {page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-3 py-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-[#94A3B8] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={(page + 1) * limit >= total}
              className="px-3 py-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-[#94A3B8] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
