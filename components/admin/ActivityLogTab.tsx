'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Activity, Mail, DollarSign, Bell, Shield, Filter, RefreshCw,
  Search, Calendar, ChevronDown, ChevronRight, User, Building,
  Wifi, FileText, Clock, AlertCircle, CheckCircle, XCircle,
  Download, Eye, X, Zap
} from 'lucide-react'

interface ActivityLogProps {
  partnerId?: string
}

type LogSource = 'all' | 'activity' | 'email' | 'commission' | 'notification' | 'consent' | 'automation'

interface UnifiedLogEntry {
  id: string
  source: LogSource
  timestamp: string
  action: string
  category: string
  entityType: string
  entityId: string
  entityName: string
  description: string
  performedBy: string
  performedByName: string
  severity?: string
  status?: string
  metadata?: any
  oldValues?: any
  newValues?: any
}

const LOG_SOURCES = [
  { key: 'all', label: 'All Logs', icon: Activity, color: 'text-white' },
  { key: 'activity', label: 'Activity', icon: Activity, color: 'text-blue-400' },
  { key: 'automation', label: 'Automations', icon: Zap, color: 'text-purple-400' },
  { key: 'email', label: 'Emails', icon: Mail, color: 'text-indigo-400' },
  { key: 'commission', label: 'Commissions', icon: DollarSign, color: 'text-green-400' },
  { key: 'notification', label: 'Notifications', icon: Bell, color: 'text-yellow-400' },
  { key: 'consent', label: 'Consent', icon: Shield, color: 'text-red-400' },
]

const ENTITY_TYPES = [
  'all',
  'location_partner',
  'referral_partner',
  'channel_partner',
  'relationship_partner',
  'contractor',
  'employee',
  'venue',
  'device',
  'user',
  'commission_run',
  'payment',
]

const ACTION_CATEGORIES = [
  'all',
  'automation',
  'create',
  'update',
  'delete',
  'approve',
  'reject',
  'send',
  'login',
  'portal',
  'payment',
  'calculation',
  'webhook',
  'system',
]

export default function ActivityLogTab({ partnerId }: ActivityLogProps) {
  const [logs, setLogs] = useState<UnifiedLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedSource, setSelectedSource] = useState<LogSource>('all')
  const [entityTypeFilter, setEntityTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [dateRange, setDateRange] = useState({ from: '', to: '' })
  const [expandedLog, setExpandedLog] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const pageSize = 50

  const loadLogs = useCallback(async (reset = false) => {
    try {
      setLoading(true)
      const currentPage = reset ? 1 : page

      const params = new URLSearchParams({
        source: selectedSource,
        page: currentPage.toString(),
        pageSize: pageSize.toString(),
      })

      if (partnerId) params.append('partnerId', partnerId)
      if (entityTypeFilter !== 'all') params.append('entityType', entityTypeFilter)
      if (categoryFilter !== 'all') params.append('category', categoryFilter)
      if (searchTerm) params.append('search', searchTerm)
      if (dateRange.from) params.append('from', dateRange.from)
      if (dateRange.to) params.append('to', dateRange.to)

      const res = await fetch(`/api/admin/activity-log?${params}`)
      const data = await res.json()

      if (data.success) {
        if (reset) {
          setLogs(data.logs)
          setPage(1)
        } else {
          setLogs(prev => [...prev, ...data.logs])
        }
        setHasMore(data.logs.length === pageSize)
      }
    } catch (err) {
      console.error('Failed to load logs:', err)
    } finally {
      setLoading(false)
    }
  }, [selectedSource, entityTypeFilter, categoryFilter, searchTerm, dateRange, partnerId, page])

  useEffect(() => {
    loadLogs(true)
  }, [selectedSource, entityTypeFilter, categoryFilter, dateRange, partnerId])

  const handleSearch = () => {
    loadLogs(true)
  }

  const loadMore = () => {
    setPage(prev => prev + 1)
    loadLogs(false)
  }

  const getSourceIcon = (source: string) => {
    const s = LOG_SOURCES.find(l => l.key === source)
    return s?.icon || Activity
  }

  const getSourceColor = (source: string) => {
    const s = LOG_SOURCES.find(l => l.key === source)
    return s?.color || 'text-white'
  }

  const getSeverityColor = (severity?: string) => {
    switch (severity) {
      case 'error': return 'bg-red-500/20 text-red-400 border-red-500/30'
      case 'warning': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      case 'success': return 'bg-green-500/20 text-green-400 border-green-500/30'
      default: return 'bg-[#2D3B5F]/50 text-[#94A3B8] border-[#2D3B5F]'
    }
  }

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case 'success':
      case 'delivered':
      case 'approved':
        return <CheckCircle className="w-4 h-4 text-green-400" />
      case 'failed':
      case 'rejected':
      case 'error':
        return <XCircle className="w-4 h-4 text-red-400" />
      case 'pending':
      case 'sent':
        return <Clock className="w-4 h-4 text-yellow-400" />
      default:
        return <Activity className="w-4 h-4 text-[#94A3B8]" />
    }
  }

  const formatTimestamp = (ts: string) => {
    const date = new Date(ts)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const mins = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)

    if (mins < 1) return 'Just now'
    if (mins < 60) return `${mins}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 7) return `${days}d ago`
    return date.toLocaleDateString()
  }

  const exportLogs = async () => {
    const params = new URLSearchParams({
      source: selectedSource,
      format: 'csv',
      limit: '1000',
    })
    if (entityTypeFilter !== 'all') params.append('entityType', entityTypeFilter)
    if (categoryFilter !== 'all') params.append('category', categoryFilter)
    if (dateRange.from) params.append('from', dateRange.from)
    if (dateRange.to) params.append('to', dateRange.to)

    window.open(`/api/admin/activity-log/export?${params}`, '_blank')
  }

  const filteredLogs = logs.filter(log => {
    if (!searchTerm) return true
    const term = searchTerm.toLowerCase()
    return (
      log.description?.toLowerCase().includes(term) ||
      log.entityName?.toLowerCase().includes(term) ||
      log.performedByName?.toLowerCase().includes(term) ||
      log.action?.toLowerCase().includes(term)
    )
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Activity Log</h2>
          <p className="text-[#94A3B8] text-sm">Monitor all system activity and events</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportLogs}
            className="flex items-center gap-2 px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] text-[#94A3B8] rounded-lg hover:text-white"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <button
            onClick={() => loadLogs(true)}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Source Tabs */}
      <div className="flex gap-2 flex-wrap">
        {LOG_SOURCES.map(source => {
          const Icon = source.icon
          return (
            <button
              key={source.key}
              onClick={() => setSelectedSource(source.key as LogSource)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                selectedSource === source.key
                  ? 'bg-[#0EA5E9] text-white'
                  : 'bg-[#1A1F3A] text-[#94A3B8] hover:text-white border border-[#2D3B5F]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {source.label}
            </button>
          )
        })}
      </div>

      {/* Search & Filters */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
            />
          </div>

          {/* Toggle Filters */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
              showFilters
                ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-[#0EA5E9]'
                : 'bg-[#0A0F2C] border-[#2D3B5F] text-[#94A3B8] hover:text-white'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4 pt-4 border-t border-[#2D3B5F]">
            {/* Entity Type */}
            <div>
              <label className="block text-[#94A3B8] text-sm mb-2">Entity Type</label>
              <select
                value={entityTypeFilter}
                onChange={(e) => setEntityTypeFilter(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                {ENTITY_TYPES.map(type => (
                  <option key={type} value={type}>
                    {type === 'all' ? 'All Types' : type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </option>
                ))}
              </select>
            </div>

            {/* Action Category */}
            <div>
              <label className="block text-[#94A3B8] text-sm mb-2">Action Category</label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                {ACTION_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>
                    {cat === 'all' ? 'All Categories' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            {/* Date From */}
            <div>
              <label className="block text-[#94A3B8] text-sm mb-2">From Date</label>
              <input
                type="date"
                value={dateRange.from}
                onChange={(e) => setDateRange(prev => ({ ...prev, from: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>

            {/* Date To */}
            <div>
              <label className="block text-[#94A3B8] text-sm mb-2">To Date</label>
              <input
                type="date"
                value={dateRange.to}
                onChange={(e) => setDateRange(prev => ({ ...prev, to: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Log Entries */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        {loading && logs.length === 0 ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-[#0EA5E9]" />
            <p className="text-[#94A3B8]">Loading activity logs...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-12 text-center">
            <Activity className="w-12 h-12 mx-auto mb-3 text-[#64748B]" />
            <p className="text-[#94A3B8]">No activity logs found</p>
            <p className="text-[#64748B] text-sm mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="divide-y divide-[#2D3B5F]">
            {filteredLogs.map(log => {
              const SourceIcon = getSourceIcon(log.source)
              const isExpanded = expandedLog === log.id

              return (
                <div key={log.id} className="hover:bg-[#0A0F2C]/50 transition-colors">
                  <div
                    className="flex items-start gap-4 p-4 cursor-pointer"
                    onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                  >
                    {/* Source Icon */}
                    <div className={`p-2 rounded-lg bg-[#0A0F2C] ${getSourceColor(log.source)}`}>
                      <SourceIcon className="w-4 h-4" />
                    </div>

                    {/* Main Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-white font-medium">{log.action?.replace(/_/g, ' ').toUpperCase()}</span>
                        {log.severity && (
                          <span className={`px-2 py-0.5 text-xs rounded border ${getSeverityColor(log.severity)}`}>
                            {log.severity}
                          </span>
                        )}
                        {log.status && (
                          <span className="flex items-center gap-1">
                            {getStatusIcon(log.status)}
                          </span>
                        )}
                        {log.metadata?.automation_action && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-400">
                            <Zap className="w-2.5 h-2.5" />
                            via automation
                          </span>
                        )}
                      </div>
                      <p className="text-[#94A3B8] text-sm mt-1 truncate">{log.description}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-[#64748B]">
                        {log.entityType && (
                          <span className="flex items-center gap-1">
                            <Building className="w-3 h-3" />
                            {log.entityType.replace(/_/g, ' ')}
                          </span>
                        )}
                        {log.entityName && (
                          <span className="truncate max-w-[200px]">{log.entityName}</span>
                        )}
                        {log.performedByName && (
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {log.performedByName}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Timestamp & Expand */}
                    <div className="flex items-center gap-3 text-right">
                      <div>
                        <div className="text-[#94A3B8] text-sm">{formatTimestamp(log.timestamp)}</div>
                        <div className="text-[#64748B] text-xs">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                      <ChevronRight className={`w-4 h-4 text-[#64748B] transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="px-4 pb-4 pl-16 space-y-3">
                      <div className="bg-[#0A0F2C] rounded-lg p-4 space-y-3">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <div className="text-[#64748B]">Log ID</div>
                            <div className="text-[#94A3B8] font-mono text-xs">{log.id.slice(0, 8)}...</div>
                          </div>
                          <div>
                            <div className="text-[#64748B]">Source</div>
                            <div className="text-white capitalize">{log.source}</div>
                          </div>
                          <div>
                            <div className="text-[#64748B]">Category</div>
                            <div className="text-white capitalize">{log.category || 'N/A'}</div>
                          </div>
                          <div>
                            <div className="text-[#64748B]">Full Timestamp</div>
                            <div className="text-[#94A3B8]">{new Date(log.timestamp).toLocaleString()}</div>
                          </div>
                        </div>

                        {log.entityId && (
                          <div>
                            <div className="text-[#64748B] text-sm mb-1">Entity ID</div>
                            <div className="text-[#94A3B8] font-mono text-xs bg-[#1A1F3A] px-2 py-1 rounded inline-block">
                              {log.entityId}
                            </div>
                          </div>
                        )}

                        {(log.oldValues || log.newValues) && (
                          <div className="grid grid-cols-2 gap-4">
                            {log.oldValues && Object.keys(log.oldValues).length > 0 && (
                              <div>
                                <div className="text-[#64748B] text-sm mb-1">Old Values</div>
                                <pre className="text-xs text-[#94A3B8] bg-[#1A1F3A] p-2 rounded overflow-auto max-h-32">
                                  {JSON.stringify(log.oldValues, null, 2)}
                                </pre>
                              </div>
                            )}
                            {log.newValues && Object.keys(log.newValues).length > 0 && (
                              <div>
                                <div className="text-[#64748B] text-sm mb-1">New Values</div>
                                <pre className="text-xs text-[#94A3B8] bg-[#1A1F3A] p-2 rounded overflow-auto max-h-32">
                                  {JSON.stringify(log.newValues, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Automation Actions Executed */}
                        {log.category === 'automation' && log.metadata?.actions_executed && (
                          <div>
                            <div className="text-[#64748B] text-sm mb-2">Actions Executed</div>
                            <div className="space-y-1 bg-[#1A1F3A] p-3 rounded">
                              {log.metadata.actions_executed.map((action: any, i: number) => (
                                <div key={i} className="flex items-center gap-2 text-sm">
                                  {action.success ? (
                                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <XCircle className="w-3.5 h-3.5 text-red-400" />
                                  )}
                                  <span className="text-[#94A3B8]">{action.type?.replace(/_/g, ' ')}</span>
                                  {action.error && (
                                    <span className="text-red-400 text-xs">— {action.error}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                            {log.metadata.duration_ms && (
                              <div className="text-xs text-[#64748B] mt-2">
                                Duration: {log.metadata.duration_ms}ms
                              </div>
                            )}
                          </div>
                        )}

                        {log.metadata && Object.keys(log.metadata).length > 0 && log.category !== 'automation' && (
                          <div>
                            <div className="text-[#64748B] text-sm mb-1">Metadata</div>
                            <pre className="text-xs text-[#94A3B8] bg-[#1A1F3A] p-2 rounded overflow-auto max-h-32">
                              {JSON.stringify(log.metadata, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Load More */}
        {hasMore && filteredLogs.length > 0 && (
          <div className="p-4 border-t border-[#2D3B5F]">
            <button
              onClick={loadMore}
              disabled={loading}
              className="w-full py-2 text-[#0EA5E9] hover:text-white transition-colors"
            >
              {loading ? 'Loading...' : 'Load More'}
            </button>
          </div>
        )}
      </div>

      {/* Stats Footer */}
      <div className="text-center text-[#64748B] text-sm">
        Showing {filteredLogs.length} log entries
      </div>
    </div>
  )
}
