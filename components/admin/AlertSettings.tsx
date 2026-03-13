'use client'

import { useState, useEffect } from 'react'
import {
  Bell, Mail, MessageSquare, CheckCircle, XCircle, AlertTriangle,
  Settings, Edit2, Save, X, Send, Eye, ChevronDown, ChevronRight,
  Clock, FileText, CreditCard, Wifi, Users, Zap, Plus, Trash2,
  RefreshCw
} from 'lucide-react'

interface AlertSetting {
  id: string
  alert_type: string
  display_name: string
  description: string
  category: string
  enabled: boolean
  channel: 'email' | 'sms' | 'both'
  recipients: 'admin' | 'partner' | 'both'
  admin_emails: string[]
  admin_phones: string[]
  email_subject_template: string
  email_body_template: string
  sms_template: string
  available_variables: string[]
  rate_limit_minutes: number
  last_triggered_at: string | null
}

interface AlertLog {
  id: string
  alert_type: string
  recipient_type: string
  recipient_email: string
  recipient_phone: string
  recipient_name: string
  channel: string
  status: string
  subject: string
  body: string
  error_message: string
  created_at: string
}

const CATEGORY_CONFIG: Record<string, { label: string; icon: typeof Bell; color: string }> = {
  pipeline: { label: 'Pipeline', icon: Users, color: 'text-blue-400' },
  forms: { label: 'Forms', icon: FileText, color: 'text-green-400' },
  documents: { label: 'Documents', icon: FileText, color: 'text-purple-400' },
  payments: { label: 'Payments', icon: CreditCard, color: 'text-amber-400' },
  devices: { label: 'Devices', icon: Wifi, color: 'text-cyan-400' },
  subscriptions: { label: 'Subscriptions', icon: Zap, color: 'text-pink-400' },
  custom: { label: 'Custom', icon: Settings, color: 'text-gray-400' },
}

const CHANNEL_CONFIG = {
  email: { label: 'Email', icon: Mail },
  sms: { label: 'SMS', icon: MessageSquare },
  both: { label: 'Both', icon: Bell },
}

const RECIPIENT_CONFIG = {
  admin: { label: 'Admin Only' },
  partner: { label: 'Partner Only' },
  both: { label: 'Admin & Partner' },
}

export default function AlertSettings() {
  const [settings, setSettings] = useState<AlertSetting[]>([])
  const [logs, setLogs] = useState<AlertLog[]>([])
  const [loading, setLoading] = useState(true)
  const [logSummary, setLogSummary] = useState<Record<string, { sent: number; failed: number }>>({})
  const [categories, setCategories] = useState<string[]>([])
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['pipeline', 'subscriptions']))

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<Partial<AlertSetting>>({})

  // Test modal state
  const [showTestModal, setShowTestModal] = useState(false)
  const [testAlertType, setTestAlertType] = useState('')
  const [testEmail, setTestEmail] = useState('')
  const [testPhone, setTestPhone] = useState('')
  const [testSending, setTestSending] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  // Preview modal
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [previewSetting, setPreviewSetting] = useState<AlertSetting | null>(null)

  // Logs view
  const [showLogs, setShowLogs] = useState(false)
  const [selectedLogType, setSelectedLogType] = useState<string>('')

  // Filter
  const [categoryFilter, setCategoryFilter] = useState('')

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/admin/settings/alerts')
      const data = await res.json()

      if (data.success) {
        setSettings(data.settings || [])
        setCategories(data.categories || [])
        setLogSummary(data.logSummary || {})
      }
    } catch (err) {
      console.error('Failed to load alerts:', err)
    } finally {
      setLoading(false)
    }
  }

  const loadLogs = async (alertType?: string) => {
    try {
      const params = new URLSearchParams({ logs: 'true', logLimit: '100' })
      if (alertType) params.append('alertType', alertType)

      const res = await fetch(`/api/admin/settings/alerts?${params.toString()}`)
      const data = await res.json()

      if (data.success) {
        setLogs(data.logs || [])
      }
    } catch (err) {
      console.error('Failed to load logs:', err)
    }
  }

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories)
    if (newExpanded.has(category)) {
      newExpanded.delete(category)
    } else {
      newExpanded.add(category)
    }
    setExpandedCategories(newExpanded)
  }

  const startEditing = (setting: AlertSetting) => {
    setEditingId(setting.id)
    setEditForm({
      enabled: setting.enabled,
      channel: setting.channel,
      recipients: setting.recipients,
      admin_emails: setting.admin_emails || [],
      admin_phones: setting.admin_phones || [],
      email_subject_template: setting.email_subject_template,
      email_body_template: setting.email_body_template,
      sms_template: setting.sms_template,
      rate_limit_minutes: setting.rate_limit_minutes,
    })
  }

  const cancelEditing = () => {
    setEditingId(null)
    setEditForm({})
  }

  const saveSettings = async () => {
    if (!editingId) return

    try {
      const res = await fetch('/api/admin/settings/alerts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingId, ...editForm }),
      })

      const data = await res.json()
      if (data.success) {
        setSettings(prev => prev.map(s => s.id === editingId ? { ...s, ...editForm } : s))
        setEditingId(null)
        setEditForm({})
      }
    } catch (err) {
      console.error('Failed to save:', err)
    }
  }

  const toggleEnabled = async (setting: AlertSetting) => {
    try {
      const res = await fetch('/api/admin/settings/alerts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: setting.id, enabled: !setting.enabled }),
      })

      const data = await res.json()
      if (data.success) {
        setSettings(prev => prev.map(s => s.id === setting.id ? { ...s, enabled: !s.enabled } : s))
      }
    } catch (err) {
      console.error('Failed to toggle:', err)
    }
  }

  const sendTestAlert = async () => {
    if (!testAlertType) return

    try {
      setTestSending(true)
      setTestResult(null)

      const res = await fetch('/api/admin/settings/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          alertType: testAlertType,
          testEmail: testEmail || undefined,
          testPhone: testPhone || undefined,
        }),
      })

      const data = await res.json()
      setTestResult({
        success: data.success,
        message: data.success
          ? `Test sent successfully to ${data.results?.map((r: any) => r.recipient).join(', ')}`
          : data.results?.[0]?.error || 'Failed to send test',
      })
    } catch (err) {
      setTestResult({ success: false, message: 'Failed to send test alert' })
    } finally {
      setTestSending(false)
    }
  }

  const openTestModal = (alertType: string) => {
    setTestAlertType(alertType)
    setTestEmail('')
    setTestPhone('')
    setTestResult(null)
    setShowTestModal(true)
  }

  const openPreviewModal = (setting: AlertSetting) => {
    setPreviewSetting(setting)
    setShowPreviewModal(true)
  }

  const openLogsView = (alertType?: string) => {
    setSelectedLogType(alertType || '')
    loadLogs(alertType)
    setShowLogs(true)
  }

  // Group settings by category
  const settingsByCategory = settings.reduce((acc, setting) => {
    const cat = setting.category || 'general'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(setting)
    return acc
  }, {} as Record<string, AlertSetting[]>)

  const filteredCategories = categoryFilter
    ? [categoryFilter]
    : Object.keys(settingsByCategory).sort()

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-[#0EA5E9]" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Bell className="w-6 h-6 text-[#0EA5E9]" />
            Alert Settings
          </h2>
          <p className="text-[#64748B] text-sm mt-1">
            Configure notifications for system events
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => openLogsView()}
            className="px-4 py-2 bg-[#1A1F3A] text-white rounded-lg hover:bg-[#2D3B5F] flex items-center gap-2"
          >
            <Clock className="w-4 h-4" />
            View Logs
          </button>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm"
          >
            <option value="">All Categories</option>
            {categories.map(cat => (
              <option key={cat} value={cat}>{CATEGORY_CONFIG[cat]?.label || cat}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{settings.filter(s => s.enabled).length}</p>
              <p className="text-[#64748B] text-sm">Enabled</p>
            </div>
          </div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gray-500/20 rounded-lg flex items-center justify-center">
              <XCircle className="w-5 h-5 text-gray-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{settings.filter(s => !s.enabled).length}</p>
              <p className="text-[#64748B] text-sm">Disabled</p>
            </div>
          </div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
              <Send className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">
                {Object.values(logSummary).reduce((sum, s) => sum + s.sent, 0)}
              </p>
              <p className="text-[#64748B] text-sm">Sent (24h)</p>
            </div>
          </div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">
                {Object.values(logSummary).reduce((sum, s) => sum + s.failed, 0)}
              </p>
              <p className="text-[#64748B] text-sm">Failed (24h)</p>
            </div>
          </div>
        </div>
      </div>

      {/* Alert Settings by Category */}
      <div className="space-y-4">
        {filteredCategories.map(category => {
          const categorySettings = settingsByCategory[category] || []
          const CategoryIcon = CATEGORY_CONFIG[category]?.icon || Bell
          const isExpanded = expandedCategories.has(category)

          return (
            <div key={category} className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
              <button
                onClick={() => toggleCategory(category)}
                className="w-full flex items-center justify-between p-4 hover:bg-[#0A0F2C]/50"
              >
                <div className="flex items-center gap-3">
                  <CategoryIcon className={`w-5 h-5 ${CATEGORY_CONFIG[category]?.color || 'text-gray-400'}`} />
                  <span className="font-semibold text-white">
                    {CATEGORY_CONFIG[category]?.label || category}
                  </span>
                  <span className="text-[#64748B] text-sm">
                    ({categorySettings.length} alerts)
                  </span>
                </div>
                {isExpanded ? (
                  <ChevronDown className="w-5 h-5 text-[#64748B]" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-[#64748B]" />
                )}
              </button>

              {isExpanded && (
                <div className="border-t border-[#2D3B5F]">
                  {categorySettings.map(setting => (
                    <div
                      key={setting.id}
                      className="p-4 border-b border-[#2D3B5F] last:border-b-0 hover:bg-[#0A0F2C]/30"
                    >
                      {editingId === setting.id ? (
                        // Edit Mode
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium text-white">{setting.display_name}</h4>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={saveSettings}
                                className="px-3 py-1 bg-green-500 text-white rounded-lg text-sm flex items-center gap-1"
                              >
                                <Save className="w-4 h-4" />
                                Save
                              </button>
                              <button
                                onClick={cancelEditing}
                                className="px-3 py-1 bg-gray-500 text-white rounded-lg text-sm flex items-center gap-1"
                              >
                                <X className="w-4 h-4" />
                                Cancel
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-4">
                            <div>
                              <label className="block text-[#94A3B8] text-sm mb-1">Channel</label>
                              <select
                                value={editForm.channel}
                                onChange={(e) => setEditForm({ ...editForm, channel: e.target.value as any })}
                                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                              >
                                <option value="email">Email</option>
                                <option value="sms">SMS</option>
                                <option value="both">Both</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[#94A3B8] text-sm mb-1">Recipients</label>
                              <select
                                value={editForm.recipients}
                                onChange={(e) => setEditForm({ ...editForm, recipients: e.target.value as any })}
                                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                              >
                                <option value="admin">Admin Only</option>
                                <option value="partner">Partner Only</option>
                                <option value="both">Admin & Partner</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[#94A3B8] text-sm mb-1">Rate Limit (mins)</label>
                              <input
                                type="number"
                                value={editForm.rate_limit_minutes || 0}
                                onChange={(e) => setEditForm({ ...editForm, rate_limit_minutes: parseInt(e.target.value) || 0 })}
                                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                                min="0"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[#94A3B8] text-sm mb-1">
                              Admin Emails (comma-separated)
                            </label>
                            <input
                              type="text"
                              value={(editForm.admin_emails || []).join(', ')}
                              onChange={(e) => setEditForm({
                                ...editForm,
                                admin_emails: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                              })}
                              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                              placeholder="admin@example.com, manager@example.com"
                            />
                          </div>

                          <div>
                            <label className="block text-[#94A3B8] text-sm mb-1">
                              Admin Phone Numbers (comma-separated)
                            </label>
                            <input
                              type="text"
                              value={(editForm.admin_phones || []).join(', ')}
                              onChange={(e) => setEditForm({
                                ...editForm,
                                admin_phones: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                              })}
                              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                              placeholder="+14045551234, +14045555678"
                            />
                          </div>

                          <div>
                            <label className="block text-[#94A3B8] text-sm mb-1">Email Subject Template</label>
                            <input
                              type="text"
                              value={editForm.email_subject_template || ''}
                              onChange={(e) => setEditForm({ ...editForm, email_subject_template: e.target.value })}
                              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-[#94A3B8] text-sm mb-1">Email Body Template</label>
                            <textarea
                              value={editForm.email_body_template || ''}
                              onChange={(e) => setEditForm({ ...editForm, email_body_template: e.target.value })}
                              rows={4}
                              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white resize-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[#94A3B8] text-sm mb-1">SMS Template</label>
                            <textarea
                              value={editForm.sms_template || ''}
                              onChange={(e) => setEditForm({ ...editForm, sms_template: e.target.value })}
                              rows={2}
                              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white resize-none"
                            />
                          </div>

                          <div className="p-3 bg-[#0A0F2C] rounded-lg">
                            <p className="text-[#94A3B8] text-sm mb-2">Available Variables:</p>
                            <div className="flex flex-wrap gap-2">
                              {(setting.available_variables || []).map(v => (
                                <span key={v} className="px-2 py-1 bg-[#2D3B5F] text-[#0EA5E9] rounded text-xs font-mono">
                                  {`{{${v}}}`}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        // View Mode
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => toggleEnabled(setting)}
                                className={`w-10 h-6 rounded-full transition-colors relative ${
                                  setting.enabled ? 'bg-green-500' : 'bg-gray-600'
                                }`}
                              >
                                <div
                                  className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                                    setting.enabled ? 'left-5' : 'left-1'
                                  }`}
                                />
                              </button>
                              <div>
                                <h4 className="font-medium text-white">{setting.display_name}</h4>
                                <p className="text-[#64748B] text-sm">{setting.description}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-4 mt-2 text-sm">
                              <span className="flex items-center gap-1 text-[#94A3B8]">
                              </span>
                              <span className="text-[#64748B]">|</span>
                              <span className="text-[#94A3B8]">
                                {RECIPIENT_CONFIG[setting.recipients].label}
                              </span>
                              {logSummary[setting.alert_type] && (
                                <>
                                  <span className="text-[#64748B]">|</span>
                                  <span className="text-green-400">
                                    {logSummary[setting.alert_type].sent} sent
                                  </span>
                                  {logSummary[setting.alert_type].failed > 0 && (
                                    <span className="text-red-400">
                                      {logSummary[setting.alert_type].failed} failed
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openPreviewModal(setting)}
                              className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg"
                              title="Preview Template"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openTestModal(setting.alert_type)}
                              className="p-2 text-[#64748B] hover:text-[#0EA5E9] hover:bg-[#2D3B5F] rounded-lg"
                              title="Send Test"
                            >
                              <Send className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => startEditing(setting)}
                              className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg"
                              title="Edit"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openLogsView(setting.alert_type)}
                              className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg"
                              title="View Logs"
                            >
                              <Clock className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Test Alert Modal */}
      {showTestModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Send Test Alert</h3>
              <button onClick={() => setShowTestModal(false)} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[#94A3B8] text-sm mb-1">Test Email</label>
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <label className="block text-[#94A3B8] text-sm mb-1">Test Phone (optional)</label>
                <input
                  type="tel"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                  placeholder="+14045551234"
                />
              </div>

              {testResult && (
                <div className={`p-3 rounded-lg ${testResult.success ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                  {testResult.message}
                </div>
              )}

              <button
                onClick={sendTestAlert}
                disabled={testSending || (!testEmail && !testPhone)}
                className="w-full px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {testSending ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Send Test
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {showPreviewModal && previewSetting && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Template Preview: {previewSetting.display_name}</h3>
              <button onClick={() => setShowPreviewModal(false)} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-[#94A3B8] text-sm mb-2 flex items-center gap-2">
                  <Mail className="w-4 h-4" /> Email Subject
                </h4>
                <div className="p-3 bg-[#0A0F2C] rounded-lg text-white font-mono text-sm">
                  {previewSetting.email_subject_template || '(No subject template)'}
                </div>
              </div>

              <div>
                <h4 className="text-[#94A3B8] text-sm mb-2 flex items-center gap-2">
                  <Mail className="w-4 h-4" /> Email Body
                </h4>
                <div className="p-3 bg-[#0A0F2C] rounded-lg text-white whitespace-pre-wrap text-sm">
                  {previewSetting.email_body_template || '(No body template)'}
                </div>
              </div>

              <div>
                <h4 className="text-[#94A3B8] text-sm mb-2 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" /> SMS
                </h4>
                <div className="p-3 bg-[#0A0F2C] rounded-lg text-white text-sm">
                  {previewSetting.sms_template || '(No SMS template)'}
                </div>
              </div>

              <div>
                <h4 className="text-[#94A3B8] text-sm mb-2">Available Variables</h4>
                <div className="flex flex-wrap gap-2">
                  {(previewSetting.available_variables || []).map(v => (
                    <span key={v} className="px-2 py-1 bg-[#2D3B5F] text-[#0EA5E9] rounded text-xs font-mono">
                      {`{{${v}}}`}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Logs Modal */}
      {showLogs && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6 w-full max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">
                Alert Logs {selectedLogType && `- ${selectedLogType}`}
              </h3>
              <button onClick={() => setShowLogs(false)} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-[#1A1F3A]">
                  <tr className="text-left text-[#64748B] border-b border-[#2D3B5F]">
                    <th className="pb-2 pr-4">Time</th>
                    <th className="pb-2 pr-4">Alert Type</th>
                    <th className="pb-2 pr-4">Recipient</th>
                    <th className="pb-2 pr-4">Channel</th>
                    <th className="pb-2 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <tr key={log.id} className="border-b border-[#2D3B5F]/50 hover:bg-[#0A0F2C]/30">
                      <td className="py-2 pr-4 text-[#94A3B8]">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2 pr-4 text-white">{log.alert_type}</td>
                      <td className="py-2 pr-4 text-[#94A3B8]">
                        {log.recipient_email || log.recipient_phone || '-'}
                      </td>
                      <td className="py-2 pr-4">
                        <span className={`px-2 py-0.5 rounded text-xs ${
                          log.channel === 'email' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'
                        }`}>
                          {log.channel}
                        </span>
                      </td>
                      <td className="py-2 pr-4">
                        <span className={`px-2 py-0.5 rounded text-xs ${
                          log.status === 'sent' || log.status === 'delivered'
                            ? 'bg-green-500/20 text-green-400'
                            : log.status === 'failed'
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-yellow-500/20 text-yellow-400'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#64748B]">
                        No logs found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
