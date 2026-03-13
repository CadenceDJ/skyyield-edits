'use client'

import { useState, useEffect } from 'react'
import { X, Mail, MessageSquare, Smartphone, Bell, ListTodo, AlertTriangle } from 'lucide-react'

interface Template {
  id?: string
  notification_key: string
  name: string
  description?: string
  category: string
  notification_type: string
  partner_type?: string
  email_enabled: boolean
  sms_enabled: boolean
  push_enabled: boolean
  in_app_enabled: boolean
  email_subject?: string
  email_body?: string
  email_cta_text?: string
  email_cta_url?: string
  sms_body?: string
  push_title?: string
  push_body?: string
  in_app_title?: string
  in_app_body?: string
  reminder_days?: number[]
  creates_task: boolean
  task_title?: string
  task_severity?: string
  task_due_days?: number
  task_user_dismissable?: boolean
  task_dismiss_after_hours?: number
  task_completion_type?: string
  task_completion_trigger?: string
  is_active: boolean
  is_system: boolean
  admin_recipients?: string[]
}

interface AdminUser {
  id: string
  email: string
  first_name?: string
  last_name?: string
}

interface AdminTeam {
  team_code: string
  team_name: string
}

interface Props {
  template: Template | null
  onClose: () => void
  onSave: () => void
}

const CATEGORIES = [
  { value: 'location_partner', label: 'Location Partner' },
  { value: 'referral_partner', label: 'Referral Partner' },
  { value: 'channel_partner', label: 'Channel Partner' },
  { value: 'contractor', label: 'Contractor' },
  { value: 'employee', label: 'Employee' },
  { value: 'system', label: 'System' },
]

const NOTIFICATION_TYPES = [
  { value: 'TRANS', label: 'Transactional', desc: 'Critical account notifications' },
  { value: 'OPS', label: 'Operational', desc: 'Day-to-day updates' },
  { value: 'REM', label: 'Reminder', desc: 'Follow-up reminders' },
  { value: 'MKT', label: 'Marketing', desc: 'Promotional content' },
]

const SEVERITY_OPTIONS = [
  { value: 'low', label: 'Low', desc: 'User can dismiss immediately' },
  { value: 'normal', label: 'Normal', desc: 'User can dismiss after 24 hours' },
  { value: 'high', label: 'High', desc: 'Only admin can remove' },
  { value: 'critical', label: 'Critical', desc: 'Must complete action' },
]

const COMPLETION_TYPES = [
  { value: 'action', label: 'When action is completed (webhook)' },
  { value: 'auto_expire', label: 'Auto-expire after X days' },
  { value: 'user_complete', label: 'User can mark complete' },
]

export function TemplateEditor({ template, onClose, onSave }: Props) {
  const isNew = !template
  const [formData, setFormData] = useState<Partial<Template>>({
    notification_key: '',
    name: '',
    description: '',
    category: 'location_partner',
    notification_type: 'OPS',
    email_enabled: true,
    sms_enabled: false,
    push_enabled: false,
    in_app_enabled: true,
    email_subject: '',
    email_body: '',
    email_cta_text: '',
    email_cta_url: '',
    sms_body: '',
    push_title: '',
    push_body: '',
    in_app_title: '',
    in_app_body: '',
    creates_task: false,
    task_title: '',
    task_severity: 'normal',
    task_due_days: 7,
    task_user_dismissable: false,
    task_dismiss_after_hours: 24,
    task_completion_type: 'action',
    is_active: true,
    ...template
  })
  const [saving, setSaving] = useState(false)
  const [activeChannelTab, setActiveChannelTab] = useState('email')
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([])
  const [adminTeams, setAdminTeams] = useState<AdminTeam[]>([])
  const [adminRecipients, setAdminRecipients] = useState<string[]>(
    template?.admin_recipients || ['all']
  )

  // Fetch admins and teams on mount
  useEffect(() => {
    async function fetchAdmins() {
      try {
        const res = await fetch('/api/admin/users?is_admin=true')
        const data = await res.json()
        setAdminUsers(data.users || [])
      } catch (err) {
        console.error('Failed to fetch admins:', err)
      }
    }

    async function fetchTeams() {
      try {
        const res = await fetch('/api/admin/teams')
        const data = await res.json()
        setAdminTeams(data.teams || [])
      } catch (err) {
        console.error('Failed to fetch teams:', err)
      }
    }

    fetchAdmins()
    fetchTeams()
  }, [])

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const url = isNew
        ? '/api/admin/notifications/templates'
        : `/api/admin/notifications/templates/${template?.id}`

      const res = await fetch(url, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          admin_recipients: adminRecipients
        })
      })

      if (res.ok) {
        onSave()
      } else {
        const data = await res.json()
        alert(data.error || 'Failed to save template')
      }
    } catch (err) {
      console.error('Save error:', err)
      alert('Failed to save template')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <h2 className="text-lg font-semibold text-white">
            {isNew ? 'Create Notification Template' : `Edit: ${template?.name}`}
          </h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Notification Key *
              </label>
              <input
                type="text"
                value={formData.notification_key}
                onChange={(e) => handleChange('notification_key', e.target.value.toUpperCase())}
                placeholder="LP_001"
                disabled={!isNew && template?.is_system}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="Welcome Email"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Category
              </label>
              <select
                value={formData.category}
                onChange={(e) => handleChange('category', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              >
                {CATEGORIES.map(cat => (
                  <option key={cat.value} value={cat.value}>{cat.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Type
              </label>
              <select
                value={formData.notification_type}
                onChange={(e) => handleChange('notification_type', e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              >
                {NOTIFICATION_TYPES.map(type => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Description
              </label>
              <input
                type="text"
                value={formData.description || ''}
                onChange={(e) => handleChange('description', e.target.value)}
                placeholder="Brief description of when this notification is sent"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              />
            </div>
          </div>

          {/* Admin Recipients */}
          <div className="bg-slate-800/50 rounded-lg p-4">
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Admin Recipients
            </label>
            <p className="text-xs text-slate-500 mb-3">
              When this notification targets admins, who should receive it?
            </p>

            {/* Quick options */}
            <div className="flex flex-wrap gap-2 mb-3">
              <button
                type="button"
                onClick={() => setAdminRecipients(['all'])}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  adminRecipients.includes('all')
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                All Admins
              </button>
              <button
                type="button"
                onClick={() => setAdminRecipients(['assigned'])}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  adminRecipients.includes('assigned')
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                Assigned Admin Only
              </button>
            </div>

            {/* Team selection */}
            {adminTeams.length > 0 && (
              <div className="mb-3">
                <label className="text-xs text-slate-400 block mb-2">Or select teams:</label>
                <div className="flex flex-wrap gap-2">
                  {adminTeams.map(team => (
                    <button
                      key={team.team_code}
                      type="button"
                      onClick={() => {
                        const teamKey = `team:${team.team_code}`
                        setAdminRecipients(prev =>
                          prev.includes(teamKey)
                            ? prev.filter(r => r !== teamKey)
                            : [...prev.filter(r => !r.startsWith('team:') && r !== 'all' && r !== 'assigned'), teamKey]
                        )
                      }}
                      className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                        adminRecipients.includes(`team:${team.team_code}`)
                          ? 'bg-purple-500 text-white'
                          : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                      }`}
                    >
                      {team.team_name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Specific admin selection */}
            {adminUsers.length > 0 && (
              <div>
                <label className="text-xs text-slate-400 block mb-2">Or select specific admins:</label>
                <div className="max-h-32 overflow-y-auto space-y-1 bg-slate-800 rounded-lg p-2">
                  {adminUsers.map(admin => (
                    <label key={admin.id} className="flex items-center gap-2 p-2 hover:bg-slate-700 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adminRecipients.includes(admin.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setAdminRecipients(prev => [...prev.filter(r => r !== 'all' && r !== 'assigned'), admin.id])
                          } else {
                            setAdminRecipients(prev => prev.filter(r => r !== admin.id))
                          }
                        }}
                        className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-sky-500"
                      />
                      <span className="text-sm text-slate-300">
                        {admin.first_name && admin.last_name
                          ? `${admin.first_name} ${admin.last_name}`
                          : admin.email}
                      </span>
                      {admin.first_name && <span className="text-xs text-slate-500">{admin.email}</span>}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Channel Toggles */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Channels
            </label>
            <div className="flex gap-2">
              {[
                { key: 'email_enabled', icon: Mail, label: 'Email', color: 'sky' },
                { key: 'sms_enabled', icon: MessageSquare, label: 'SMS', color: 'emerald' },
                { key: 'push_enabled', icon: Smartphone, label: 'Push', color: 'purple' },
                { key: 'in_app_enabled', icon: Bell, label: 'In-App', color: 'amber' },
              ].map(channel => (
                <button
                  key={channel.key}
                  onClick={() => handleChange(channel.key, !formData[channel.key as keyof typeof formData])}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
                    formData[channel.key as keyof typeof formData]
                      ? `bg-${channel.color}-500/20 border-${channel.color}-500 text-${channel.color}-400`
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  <channel.icon className="w-4 h-4" />
                  {channel.label}
                </button>
              ))}
            </div>
          </div>

          {/* Channel Content Tabs */}
          <div className="bg-slate-800/50 rounded-lg p-4">
            <div className="flex gap-2 mb-4">
              {['email', 'sms', 'push', 'in_app'].map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveChannelTab(tab)}
                  className={`px-3 py-1 rounded text-sm ${
                    activeChannelTab === tab
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab === 'in_app' ? 'In-App' : tab.toUpperCase()}
                </button>
              ))}
            </div>

            {activeChannelTab === 'email' && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={formData.email_subject || ''}
                  onChange={(e) => handleChange('email_subject', e.target.value)}
                  placeholder="Email Subject - use {{variable}} for dynamic content"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
                <textarea
                  value={formData.email_body || ''}
                  onChange={(e) => handleChange('email_body', e.target.value)}
                  placeholder="Email body content..."
                  rows={6}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={formData.email_cta_text || ''}
                    onChange={(e) => handleChange('email_cta_text', e.target.value)}
                    placeholder="Button Text (e.g., Sign Document)"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  />
                  <input
                    type="text"
                    value={formData.email_cta_url || ''}
                    onChange={(e) => handleChange('email_cta_url', e.target.value)}
                    placeholder="Button URL - use {{document_link}}"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  />
                </div>
              </div>
            )}

            {activeChannelTab === 'sms' && (
              <div>
                <textarea
                  value={formData.sms_body || ''}
                  onChange={(e) => handleChange('sms_body', e.target.value)}
                  placeholder="SMS content (160 chars recommended)..."
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
                <p className="text-xs text-slate-500 mt-1">
                  {(formData.sms_body || '').length}/160 characters
                </p>
              </div>
            )}

            {activeChannelTab === 'push' && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={formData.push_title || ''}
                  onChange={(e) => handleChange('push_title', e.target.value)}
                  placeholder="Push notification title"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
                <textarea
                  value={formData.push_body || ''}
                  onChange={(e) => handleChange('push_body', e.target.value)}
                  placeholder="Push notification body..."
                  rows={2}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>
            )}

            {activeChannelTab === 'in_app' && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={formData.in_app_title || ''}
                  onChange={(e) => handleChange('in_app_title', e.target.value)}
                  placeholder="In-app notification title"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
                <textarea
                  value={formData.in_app_body || ''}
                  onChange={(e) => handleChange('in_app_body', e.target.value)}
                  placeholder="In-app notification body..."
                  rows={2}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>
            )}
          </div>

          {/* Task Settings */}
          <div className="bg-slate-800/50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ListTodo className="w-5 h-5 text-amber-400" />
                <span className="font-medium text-white">Task Settings</span>
              </div>
              <button
                onClick={() => handleChange('creates_task', !formData.creates_task)}
                className={`relative w-12 h-6 rounded-full transition-colors ${
                  formData.creates_task ? 'bg-amber-500' : 'bg-slate-600'
                }`}
              >
                <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                  formData.creates_task ? 'left-7' : 'left-1'
                }`} />
              </button>
            </div>

            {formData.creates_task && (
              <div className="space-y-4 pt-2 border-t border-slate-700">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Task Title
                  </label>
                  <input
                    type="text"
                    value={formData.task_title || ''}
                    onChange={(e) => handleChange('task_title', e.target.value)}
                    placeholder="e.g., Sign Letter of Intent"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Severity
                    </label>
                    <select
                      value={formData.task_severity}
                      onChange={(e) => handleChange('task_severity', e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    >
                      {SEVERITY_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    <p className="text-xs text-slate-500 mt-1">
                      {SEVERITY_OPTIONS.find(s => s.value === formData.task_severity)?.desc}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Due In (days)
                    </label>
                    <input
                      type="number"
                      value={formData.task_due_days || ''}
                      onChange={(e) => handleChange('task_due_days', parseInt(e.target.value) || null)}
                      placeholder="7"
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    How task completes
                  </label>
                  <select
                    value={formData.task_completion_type}
                    onChange={(e) => handleChange('task_completion_type', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  >
                    {COMPLETION_TYPES.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                {/* Task Completion Trigger */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-slate-300">
                    Task Completes When
                  </label>
                  <p className="text-xs text-slate-500">
                    What action automatically marks this task as complete?
                  </p>

                  <select
                    value={formData.task_completion_trigger?.split(':')[0] || ''}
                    onChange={(e) => {
                      const type = e.target.value
                      handleChange('task_completion_trigger', type ? `${type}:` : '')
                    }}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
                  >
                    <option value="">Manual completion only</option>
                    <option value="stage_change">Stage changes to...</option>
                    <option value="webhook">Webhook event...</option>
                    <option value="notification">Another notification fires...</option>
                    <option value="action">User action...</option>
                  </select>

                  {/* Show value input based on type */}
                  {formData.task_completion_trigger?.startsWith('stage_change') && (
                    <div className="mt-2">
                      <label className="text-xs text-slate-400">Complete when stage is:</label>
                      <input
                        type="text"
                        placeholder="e.g., initial_review,rejected (comma-separated)"
                        value={formData.task_completion_trigger?.split(':')[1] || ''}
                        onChange={(e) => handleChange('task_completion_trigger', `stage_change:${e.target.value}`)}
                        className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white mt-1"
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Use comma to separate multiple stages (e.g., "approved,rejected")
                      </p>
                    </div>
                  )}

                  {formData.task_completion_trigger?.startsWith('webhook') && (
                    <div className="mt-2">
                      <label className="text-xs text-slate-400">Complete on webhook:</label>
                      <select
                        value={formData.task_completion_trigger?.split(':')[1] || ''}
                        onChange={(e) => handleChange('task_completion_trigger', `webhook:${e.target.value}`)}
                        className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white mt-1"
                      >
                        <option value="">Select webhook event</option>
                        <option value="docuseal_signed">Document signed (DocuSeal)</option>
                        <option value="docuseal_viewed">Document viewed (DocuSeal)</option>
                        <option value="calendly_scheduled">Meeting scheduled (Calendly)</option>
                        <option value="calendly_completed">Meeting completed (Calendly)</option>
                        <option value="trolley_verified">Payment method verified (Trolley)</option>
                        <option value="trolley_payment_sent">Payment sent (Trolley)</option>
                      </select>
                    </div>
                  )}

                  {formData.task_completion_trigger?.startsWith('notification') && (
                    <div className="mt-2">
                      <label className="text-xs text-slate-400">Complete when notification fires:</label>
                      <input
                        type="text"
                        placeholder="e.g., LP_003"
                        value={formData.task_completion_trigger?.split(':')[1] || ''}
                        onChange={(e) => handleChange('task_completion_trigger', `notification:${e.target.value}`)}
                        className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white mt-1"
                      />
                    </div>
                  )}

                  {formData.task_completion_trigger?.startsWith('action') && (
                    <div className="mt-2">
                      <label className="text-xs text-slate-400">Complete on user action:</label>
                      <select
                        value={formData.task_completion_trigger?.split(':')[1] || ''}
                        onChange={(e) => handleChange('task_completion_trigger', `action:${e.target.value}`)}
                        className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white mt-1"
                      >
                        <option value="">Select action</option>
                        <option value="portal_login">First portal login</option>
                        <option value="profile_complete">Profile completed</option>
                        <option value="document_upload">Document uploaded</option>
                        <option value="referral_submitted">Referral submitted</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.task_user_dismissable || false}
                      onChange={(e) => handleChange('task_user_dismissable', e.target.checked)}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-sky-500"
                    />
                    <span className="text-sm text-slate-300">User can dismiss this task</span>
                  </label>

                  {formData.task_user_dismissable && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-400">after</span>
                      <input
                        type="number"
                        value={formData.task_dismiss_after_hours || ''}
                        onChange={(e) => handleChange('task_dismiss_after_hours', parseInt(e.target.value) || 0)}
                        className="w-20 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-white text-sm"
                      />
                      <span className="text-sm text-slate-400">hours</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Active Toggle */}
          <div className="flex items-center justify-between p-4 bg-slate-800/50 rounded-lg">
            <div>
              <span className="font-medium text-white">Active</span>
              <p className="text-sm text-slate-400">Enable or disable this notification</p>
            </div>
            <button
              onClick={() => handleChange('is_active', !formData.is_active)}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                formData.is_active ? 'bg-emerald-500' : 'bg-slate-600'
              }`}
            >
              <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                formData.is_active ? 'left-7' : 'left-1'
              }`} />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-4 border-t border-slate-700">
          <button
            onClick={onClose}
            className="px-4 py-2 text-slate-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !formData.notification_key || !formData.name}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-lg transition-colors"
          >
            {saving ? 'Saving...' : isNew ? 'Create Template' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  )
}
