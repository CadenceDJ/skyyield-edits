'use client'

import { useState, useEffect } from 'react'
import { Mail, MessageSquare, Smartphone, Bell, TrendingUp, Clock, CheckCircle, XCircle, MousePointer } from 'lucide-react'

interface Stats {
  total_sent: number
  email: { sent: number; delivered: number; opened: number; clicked: number; bounced: number }
  sms: { sent: number; delivered: number; failed: number }
  push: { sent: number; delivered: number; failed: number }
  in_app: { sent: number; read: number }
  tasks: { created: number; completed: number; pending: number; overdue: number; avg_completion_hours: number }
  by_type: { transactional: number; operational: number; reminder: number; marketing: number }
  recent_activity: Array<{ date: string; count: number }>
}

export function NotificationStats() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState('7d')

  useEffect(() => {
    fetchStats()
  }, [period])

  const fetchStats = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/notifications/stats?period=${period}`)
      const data = await res.json()
      setStats(data)
    } catch (err) {
      console.error('Failed to fetch stats:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading || !stats) {
    return <div className="text-slate-400">Loading statistics...</div>
  }

  const emailOpenRate = stats.email.sent > 0
    ? ((stats.email.opened / stats.email.sent) * 100).toFixed(1)
    : '0'

  const emailClickRate = stats.email.opened > 0
    ? ((stats.email.clicked / stats.email.opened) * 100).toFixed(1)
    : '0'

  const taskCompletionRate = stats.tasks.created > 0
    ? ((stats.tasks.completed / stats.tasks.created) * 100).toFixed(1)
    : '0'

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex gap-2">
        {[
          { value: '24h', label: '24 Hours' },
          { value: '7d', label: '7 Days' },
          { value: '30d', label: '30 Days' },
          { value: '90d', label: '90 Days' },
        ].map(p => (
          <button
            key={p.value}
            onClick={() => setPeriod(p.value)}
            className={`px-4 py-2 rounded-lg transition-colors ${
              period === p.value
                ? 'bg-sky-500/20 text-sky-400'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-slate-800/50 rounded-lg p-4">
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <TrendingUp className="w-4 h-4" />
            <span className="text-sm">Total Sent</span>
          </div>
          <div className="text-3xl font-bold text-white">{stats.total_sent.toLocaleString()}</div>
        </div>

        <div className="bg-slate-800/50 rounded-lg p-4">
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <Mail className="w-4 h-4" />
            <span className="text-sm">Email Open Rate</span>
          </div>
          <div className="text-3xl font-bold text-sky-400">{emailOpenRate}%</div>
        </div>

        <div className="bg-slate-800/50 rounded-lg p-4">
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <MousePointer className="w-4 h-4" />
            <span className="text-sm">Click Rate</span>
          </div>
          <div className="text-3xl font-bold text-emerald-400">{emailClickRate}%</div>
        </div>

        <div className="bg-slate-800/50 rounded-lg p-4">
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <CheckCircle className="w-4 h-4" />
            <span className="text-sm">Task Completion</span>
          </div>
          <div className="text-3xl font-bold text-amber-400">{taskCompletionRate}%</div>
        </div>
      </div>

      {/* Channel Breakdown */}
      <div className="grid grid-cols-4 gap-4">
        {/* Email */}
        <div className="bg-slate-800/50 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-4">
            <Mail className="w-5 h-5 text-sky-400" />
            <span className="font-medium text-white">Email</span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Sent</span>
              <span className="text-white">{stats.email.sent.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Delivered</span>
              <span className="text-emerald-400">{stats.email.delivered.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Opened</span>
              <span className="text-sky-400">{stats.email.opened.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Clicked</span>
              <span className="text-purple-400">{stats.email.clicked.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Bounced</span>
              <span className="text-red-400">{stats.email.bounced.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* SMS */}
        <div className="bg-slate-800/50 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-4">
            <MessageSquare className="w-5 h-5 text-emerald-400" />
            <span className="font-medium text-white">SMS</span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Sent</span>
              <span className="text-white">{stats.sms.sent.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Delivered</span>
              <span className="text-emerald-400">{stats.sms.delivered.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Failed</span>
              <span className="text-red-400">{stats.sms.failed.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Push */}
        <div className="bg-slate-800/50 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-4">
            <Smartphone className="w-5 h-5 text-purple-400" />
            <span className="font-medium text-white">Push</span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Sent</span>
              <span className="text-white">{stats.push.sent.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Delivered</span>
              <span className="text-emerald-400">{stats.push.delivered.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Failed</span>
              <span className="text-red-400">{stats.push.failed.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* In-App */}
        <div className="bg-slate-800/50 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-5 h-5 text-amber-400" />
            <span className="font-medium text-white">In-App</span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Sent</span>
              <span className="text-white">{stats.in_app.sent.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Read</span>
              <span className="text-emerald-400">{stats.in_app.read.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Task Stats */}
      <div className="bg-slate-800/50 rounded-lg p-4">
        <h3 className="font-medium text-white mb-4">Task Performance</h3>
        <div className="grid grid-cols-5 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-white">{stats.tasks.created}</div>
            <div className="text-sm text-slate-400">Created</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-emerald-400">{stats.tasks.completed}</div>
            <div className="text-sm text-slate-400">Completed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-amber-400">{stats.tasks.pending}</div>
            <div className="text-sm text-slate-400">Pending</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-400">{stats.tasks.overdue}</div>
            <div className="text-sm text-slate-400">Overdue</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-sky-400">{stats.tasks.avg_completion_hours.toFixed(1)}h</div>
            <div className="text-sm text-slate-400">Avg. Completion</div>
          </div>
        </div>
      </div>

      {/* By Type */}
      <div className="bg-slate-800/50 rounded-lg p-4">
        <h3 className="font-medium text-white mb-4">By Notification Type</h3>
        <div className="grid grid-cols-4 gap-4">
          <div className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
            <span className="text-slate-400">Transactional</span>
            <span className="text-white font-medium">{stats.by_type.transactional.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
            <span className="text-slate-400">Operational</span>
            <span className="text-white font-medium">{stats.by_type.operational.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
            <span className="text-slate-400">Reminder</span>
            <span className="text-white font-medium">{stats.by_type.reminder.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
            <span className="text-slate-400">Marketing</span>
            <span className="text-white font-medium">{stats.by_type.marketing.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
