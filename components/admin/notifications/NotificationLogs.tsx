'use client'

import { useState, useEffect } from 'react'
import { Search, Filter, Mail, MessageSquare, Smartphone, Bell, CheckCircle, XCircle, Clock, ChevronLeft, ChevronRight } from 'lucide-react'

interface LogEntry {
  id: string
  notification_key: string
  recipient_email?: string
  recipient_phone?: string
  entity_type: string
  entity_id: string
  email_sent: boolean
  email_opened_at?: string
  email_clicked_at?: string
  sms_sent: boolean
  push_sent: boolean
  in_app_sent: boolean
  reminder_number?: number
  error?: string
  created_at: string
  template?: {
    name: string
  }
  user?: {
    name: string
    email: string
  }
}

export function NotificationLogs() {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({
    search: '',
    channel: '',
    status: '',
    dateFrom: '',
    dateTo: '',
  })
  const perPage = 20

  useEffect(() => {
    fetchLogs()
  }, [page, filters])

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: perPage.toString(),
        ...Object.fromEntries(Object.entries(filters).filter(([_, v]) => v))
      })

      const res = await fetch(`/api/admin/notifications/logs?${params}`)
      const data = await res.json()
      setLogs(data.logs || [])
      setTotal(data.total || 0)
    } catch (err) {
      console.error('Failed to fetch logs:', err)
    } finally {
      setLoading(false)
    }
  }

  const totalPages = Math.ceil(total / perPage)

  const getStatusIcon = (log: LogEntry) => {
    const hasError = !!log.error
    const anySent = log.email_sent || log.sms_sent || log.push_sent || log.in_app_sent

    if (hasError) return <XCircle className="w-4 h-4 text-red-400" />
    if (anySent) return <CheckCircle className="w-4 h-4 text-emerald-400" />
    return <Clock className="w-4 h-4 text-amber-400" />
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-4 p-4 bg-slate-800/50 rounded-lg">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by email, key, or name..."
            value={filters.search}
            onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
            className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400"
          />
        </div>

        <select
          value={filters.channel}
          onChange={(e) => setFilters(f => ({ ...f, channel: e.target.value }))}
          className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
        >
          <option value="">All Channels</option>
          <option value="email">Email</option>
          <option value="sms">SMS</option>
          <option value="push">Push</option>
          <option value="in_app">In-App</option>
        </select>

        <select
          value={filters.status}
          onChange={(e) => setFilters(f => ({ ...f, status: e.target.value }))}
          className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
        >
          <option value="">All Status</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
          <option value="opened">Opened</option>
          <option value="clicked">Clicked</option>
        </select>

        <input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => setFilters(f => ({ ...f, dateFrom: e.target.value }))}
          className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
        />

        <input
          type="date"
          value={filters.dateTo}
          onChange={(e) => setFilters(f => ({ ...f, dateTo: e.target.value }))}
          className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
        />

        <button
          onClick={() => setFilters({ search: '', channel: '', status: '', dateFrom: '', dateTo: '' })}
          className="px-3 py-2 text-slate-400 hover:text-white"
        >
          Clear
        </button>
      </div>

      {/* Logs Table */}
      <div className="bg-slate-800/50 rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="text-left p-4 text-sm font-medium text-slate-400">Status</th>
              <th className="text-left p-4 text-sm font-medium text-slate-400">Notification</th>
              <th className="text-left p-4 text-sm font-medium text-slate-400">Recipient</th>
              <th className="text-left p-4 text-sm font-medium text-slate-400">Channels</th>
              <th className="text-left p-4 text-sm font-medium text-slate-400">Engagement</th>
              <th className="text-left p-4 text-sm font-medium text-slate-400">Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">
                  No logs found
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="border-b border-slate-700/50 hover:bg-slate-800/50">
                  <td className="p-4">
                    {getStatusIcon(log)}
                  </td>
                  <td className="p-4">
                    <div className="font-medium text-white">{log.template?.name || log.notification_key}</div>
                    <div className="text-xs text-slate-500 font-mono">{log.notification_key}</div>
                    {log.reminder_number && (
                      <span className="text-xs text-amber-400">Reminder #{log.reminder_number}</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="text-white">{log.user?.name || 'Unknown'}</div>
                    <div className="text-sm text-slate-400">{log.recipient_email}</div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <Mail className={`w-4 h-4 ${log.email_sent ? 'text-sky-400' : 'text-slate-600'}`} />
                      <MessageSquare className={`w-4 h-4 ${log.sms_sent ? 'text-emerald-400' : 'text-slate-600'}`} />
                      <Smartphone className={`w-4 h-4 ${log.push_sent ? 'text-purple-400' : 'text-slate-600'}`} />
                      <Bell className={`w-4 h-4 ${log.in_app_sent ? 'text-amber-400' : 'text-slate-600'}`} />
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2 text-xs">
                      {log.email_opened_at && (
                        <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded">Opened</span>
                      )}
                      {log.email_clicked_at && (
                        <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded">Clicked</span>
                      )}
                      {log.error && (
                        <span className="px-2 py-0.5 bg-red-500/20 text-red-400 rounded" title={log.error}>Error</span>
                      )}
                    </div>
                  </td>
                  <td className="p-4 text-sm text-slate-400">
                    {formatDate(log.created_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-400">
            Showing {((page - 1) * perPage) + 1} to {Math.min(page * perPage, total)} of {total}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-2 text-slate-400 hover:text-white disabled:opacity-50"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="text-white">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-2 text-slate-400 hover:text-white disabled:opacity-50"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
