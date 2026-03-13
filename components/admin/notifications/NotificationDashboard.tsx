'use client'

import { useState } from 'react'
import { Bell, FileText, History, BarChart3, Settings } from 'lucide-react'
import { TemplateList } from './TemplateList'
import { NotificationLogs } from './NotificationLogs'
import { NotificationStats } from './NotificationStats'

const tabs = [
  { id: 'templates', label: 'Templates', icon: FileText },
  { id: 'logs', label: 'Logs', icon: History },
  { id: 'stats', label: 'Statistics', icon: BarChart3 },
]

export function NotificationDashboard() {
  const [activeTab, setActiveTab] = useState('templates')

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-sky-500/20 rounded-lg">
            <Bell className="w-6 h-6 text-sky-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Notifications</h1>
            <p className="text-sm text-slate-400">Manage notification templates, view logs, and track delivery</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700 pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              activeTab === tab.id
                ? 'bg-sky-500/20 text-sky-400'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div>
        {activeTab === 'templates' && <TemplateList />}
        {activeTab === 'logs' && <NotificationLogs />}
        {activeTab === 'stats' && <NotificationStats />}
      </div>
    </div>
  )
}
