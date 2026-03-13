'use client'

import React, { useState, useEffect } from 'react'
import {
  Bell, Mail, MessageSquare, Smartphone, Monitor,
  Plus, Edit2, Trash2, Save, X, Loader2, Check,
  ChevronDown, ChevronRight, Search, AlertCircle,
  Clock, Zap, Webhook, Copy, ListTodo, Users,
  Building2, Handshake, Wrench, UserCircle, Briefcase,
  LayoutList, GitBranch
} from 'lucide-react'
import { NotificationFlowchartView } from '@/components/admin/notifications'

// Types
interface NotificationTemplate {
  id: string
  notification_key: string
  name: string
  description?: string
  category: string
  trigger_type?: 'manual' | 'stage_change' | 'action' | 'webhook' | 'cron'
  trigger_stage?: string
  trigger_action?: string
  // Role configuration
  role_types: string[]
  role_content: Record<string, RoleContent>
  role_tasks: Record<string, RoleTask>
  // Channel flags
  email_enabled: boolean
  sms_enabled: boolean
  push_enabled: boolean
  in_app_enabled: boolean
  // Default content
  email_subject?: string
  email_body?: string
  sms_body?: string
  // Default task
  creates_task: boolean
  task_title?: string
  task_severity?: 'low' | 'normal' | 'high' | 'critical'
  task_due_days?: number
  // Status
  is_active: boolean
  is_unified: boolean
  sort_order: number
}

interface RoleContent {
  email_subject?: string
  email_body?: string
  sms_body?: string
}

interface RoleTask {
  creates_task?: boolean
  task_title?: string
  task_assignee?: 'admin' | 'partner' | 'contractor'
  task_completed_by?: 'admin' | 'partner' | 'system'
  task_completion_action?: string
  task_completion_stage?: string
  task_severity?: 'low' | 'normal' | 'high' | 'critical'
  task_due_days?: number
}

// Constants
const ROLES = [
  { key: 'location_partner', label: 'LP', fullLabel: 'Location Partner', icon: Building2, color: 'bg-blue-500' },
  { key: 'referral_partner', label: 'RP', fullLabel: 'Referral Partner', icon: Users, color: 'bg-green-500' },
  { key: 'channel_partner', label: 'CP', fullLabel: 'Channel Partner', icon: Briefcase, color: 'bg-purple-500' },
  { key: 'relationship_partner', label: 'REL', fullLabel: 'Relationship Partner', icon: Handshake, color: 'bg-pink-500' },
  { key: 'contractor', label: 'CON', fullLabel: 'Contractor', icon: Wrench, color: 'bg-orange-500' },
  { key: 'employee', label: 'EMP', fullLabel: 'Employee', icon: UserCircle, color: 'bg-cyan-500' },
]

const CATEGORIES = [
  { value: 'onboarding', label: 'Onboarding', color: 'bg-blue-500' },
  { value: 'documents', label: 'Documents', color: 'bg-green-500' },
  { value: 'portal', label: 'Portal', color: 'bg-purple-500' },
  { value: 'payments', label: 'Payments', color: 'bg-yellow-500' },
  { value: 'scheduling', label: 'Scheduling', color: 'bg-pink-500' },
  { value: 'referrals', label: 'Referrals', color: 'bg-orange-500' },
  { value: 'alerts', label: 'Alerts', color: 'bg-red-500' },
  { value: 'scheduled', label: 'Scheduled', color: 'bg-cyan-500' },
  { value: 'system', label: 'System', color: 'bg-gray-500' },
]

const TRIGGER_TYPES = [
  { value: 'manual', label: 'Manual', icon: Zap },
  { value: 'action', label: 'Action', icon: Check },
  { value: 'stage_change', label: 'Stage Change', icon: ChevronRight },
  { value: 'webhook', label: 'Webhook', icon: Webhook },
  { value: 'cron', label: 'Scheduled', icon: Clock },
]

const TRIGGER_ACTIONS = [
  'invite_sent', 'form_submitted', 'application_approved', 'application_denied',
  'document_sent', 'document_signed', 'portal_invite_sent', 'portal_account_created',
  'payment_invite_sent', 'payment_setup_complete', 'calendly_booked', 'call_completed',
  'install_completed', 'referral_submitted', 'referral_approved', 'referral_active',
  'commission_calculated', 'payment_processed', 'device_offline', 'partner_activated'
]

const PIPELINE_STAGES = [
  'lead', 'application_received', 'approved', 'denied', 'discovery_scheduled',
  'discovery_complete', 'agreement_sent', 'agreement_signed', 'install_scheduled',
  'install_complete', 'active', 'churned'
]

export default function NotificationTemplatesSettings() {
  const [templates, setTemplates] = useState<NotificationTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null)
  const [showSlideout, setShowSlideout] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'flowchart'>('list')

  useEffect(() => {
    loadTemplates()
  }, [])

  const loadTemplates = async () => {
    try {
      const res = await fetch('/api/admin/settings/notification-templates')
      const data = await res.json()
      setTemplates(data.templates || [])
    } catch (error) {
      console.error('Failed to load templates:', error)
    } finally {
      setLoading(false)
    }
  }

  const saveTemplate = async (template: NotificationTemplate) => {
    setSaving(true)
    try {
      const method = template.id ? 'PUT' : 'POST'
      const res = await fetch('/api/admin/settings/notification-templates', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template),
      })
      if (res.ok) {
        await loadTemplates()
        setShowSlideout(false)
        setEditingTemplate(null)
      }
    } catch (error) {
      console.error('Failed to save:', error)
    } finally {
      setSaving(false)
    }
  }

  const deleteTemplate = async (id: string) => {
    if (!confirm('Delete this template?')) return
    try {
      await fetch(`/api/admin/settings/notification-templates?id=${id}`, { method: 'DELETE' })
      await loadTemplates()
    } catch (error) {
      console.error('Failed to delete:', error)
    }
  }

  const toggleRole = async (template: NotificationTemplate, roleKey: string) => {
    const newRoles = template.role_types.includes(roleKey)
      ? template.role_types.filter(r => r !== roleKey)
      : [...template.role_types, roleKey]

    await saveTemplate({ ...template, role_types: newRoles })
  }

  const toggleEnabled = async (template: NotificationTemplate) => {
    await saveTemplate({ ...template, is_active: !template.is_active })
  }

  // Filter templates
  const filteredTemplates = templates.filter(t => {
    const matchesSearch = !searchQuery ||
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.notification_key.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = filterCategory === 'all' || t.category === filterCategory
    return matchesSearch && matchesCategory
  }).sort((a, b) => a.sort_order - b.sort_order)

  // Check if role has custom content or task
  const hasCustomContent = (template: NotificationTemplate, roleKey: string) => {
    return !!(template.role_content?.[roleKey]?.email_subject ||
              template.role_content?.[roleKey]?.email_body ||
              template.role_content?.[roleKey]?.sms_body)
  }

  const hasCustomTask = (template: NotificationTemplate, roleKey: string) => {
    return !!template.role_tasks?.[roleKey]?.creates_task
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm w-64"
            />
          </div>

          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map(cat => (
              <option key={cat.value} value={cat.value}>{cat.label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {/* View mode toggle */}
          <button
            onClick={() => setViewMode(viewMode === 'list' ? 'flowchart' : 'list')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all ${
              viewMode === 'flowchart'
                ? 'bg-[#0EA5E9]/10 border-[#0EA5E9]/40 text-[#0EA5E9]'
                : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:bg-[#2D3B5F]'
            }`}
          >
            {viewMode === 'flowchart' ? (
              <>
                <LayoutList className="w-4 h-4" />
                List View
              </>
            ) : (
              <>
                <GitBranch className="w-4 h-4" />
                Flowchart View
              </>
            )}
          </button>

          <button
            onClick={() => {
              setEditingTemplate({
                id: '',
                notification_key: '',
                name: '',
                category: 'system',
                role_types: [],
                role_content: {},
                role_tasks: {},
                email_enabled: true,
                sms_enabled: false,
                push_enabled: false,
                in_app_enabled: true,
                creates_task: false,
                is_active: true,
                is_unified: true,
                sort_order: 999,
              })
              setShowSlideout(true)
            }}
            className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80"
          >
            <Plus className="w-4 h-4" />
            Add Template
          </button>
        </div>
      </div>

      {/* Conditional view */}
      {viewMode === 'flowchart' ? (
        <NotificationFlowchartView />
      ) : (
        <>
          {/* Stats */}
          <div className="flex items-center gap-4 text-sm text-[#64748B]">
            <span>{filteredTemplates.length} templates</span>
            <span>|</span>
            <span>{filteredTemplates.filter(t => t.is_active).length} active</span>
            <span>|</span>
            <span>{filteredTemplates.filter(t => t.creates_task).length} create tasks</span>
          </div>

          {/* Template List */}
      <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="max-h-[calc(100vh-280px)] overflow-y-auto">
          {filteredTemplates.map((template) => (
            <div key={template.id} className="border-b border-[#2D3B5F] last:border-b-0">
              {/* Main Row */}
              <div className="flex items-center gap-4 p-4 hover:bg-[#1A1F3A]/50">
                {/* Expand Toggle */}
                <button
                  onClick={() => setExpandedId(expandedId === template.id ? null : template.id)}
                  className="text-[#64748B] hover:text-white"
                >
                  {expandedId === template.id ? (
                    <ChevronDown className="w-5 h-5" />
                  ) : (
                    <ChevronRight className="w-5 h-5" />
                  )}
                </button>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-white font-medium">{template.name}</span>
                    <code className="text-xs text-[#64748B] bg-[#0A0F2C] px-1.5 py-0.5 rounded">
                      {template.notification_key}
                    </code>
                    {template.creates_task && (
                      <span className="flex items-center gap-1 text-xs text-purple-400">
                        <ListTodo className="w-3 h-3" />
                        Task
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-xs px-2 py-0.5 rounded ${
                      CATEGORIES.find(c => c.value === template.category)?.color || 'bg-gray-500'
                    } text-white`}>
                      {template.category}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      {TRIGGER_TYPES.find(t => t.value === template.trigger_type)?.label || 'Manual'}
                      {template.trigger_action && `: ${template.trigger_action}`}
                    </span>
                  </div>
                </div>

                {/* Role Toggles */}
                <div className="flex items-center gap-1">
                  {ROLES.map(role => {
                    const isEnabled = template.role_types.includes(role.key)
                    const hasContent = hasCustomContent(template, role.key)
                    const hasTask = hasCustomTask(template, role.key)

                    return (
                      <button
                        key={role.key}
                        onClick={() => toggleRole(template, role.key)}
                        className={`relative px-2 py-1 text-xs font-medium rounded transition-all ${
                          isEnabled
                            ? `${role.color} text-white`
                            : 'bg-[#1A1F3A] text-[#64748B] hover:bg-[#2D3B5F]'
                        }`}
                        title={role.fullLabel}
                      >
                        {role.label}
                        {isEnabled && (hasContent || hasTask) && (
                          <span className="absolute -top-1 -right-1 w-2 h-2 bg-purple-500 rounded-full" />
                        )}
                      </button>
                    )
                  })}
                </div>

                {/* Channels */}
                <div className="flex items-center gap-2">
                  <Mail className={`w-4 h-4 ${template.email_enabled ? 'text-[#0EA5E9]' : 'text-[#2D3B5F]'}`} />
                  <MessageSquare className={`w-4 h-4 ${template.sms_enabled ? 'text-[#10F981]' : 'text-[#2D3B5F]'}`} />
                  <Smartphone className={`w-4 h-4 ${template.push_enabled ? 'text-purple-400' : 'text-[#2D3B5F]'}`} />
                  <Monitor className={`w-4 h-4 ${template.in_app_enabled ? 'text-amber-400' : 'text-[#2D3B5F]'}`} />
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleEnabled(template)}
                    className={`px-3 py-1 text-xs rounded-full ${
                      template.is_active
                        ? 'bg-[#10F981]/20 text-[#10F981]'
                        : 'bg-[#64748B]/20 text-[#64748B]'
                    }`}
                  >
                    {template.is_active ? 'Active' : 'Inactive'}
                  </button>
                  <button
                    onClick={() => {
                      setEditingTemplate(template)
                      setShowSlideout(true)
                    }}
                    className="p-1.5 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteTemplate(template.id)}
                    className="p-1.5 text-[#64748B] hover:text-red-400 hover:bg-red-500/10 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Expanded Content */}
              {expandedId === template.id && (
                <div className="px-4 pb-4 pt-0 ml-9 space-y-4">
                  {/* Default Content */}
                  <div className="bg-[#0A0F2C] rounded-lg p-4">
                    <h4 className="text-sm font-medium text-white mb-2">Default Content</h4>
                    <div className="space-y-2 text-sm">
                      {template.email_subject && (
                        <div>
                          <span className="text-[#64748B]">Subject:</span>
                          <span className="text-white ml-2">{template.email_subject}</span>
                        </div>
                      )}
                      {template.email_body && (
                        <div>
                          <span className="text-[#64748B]">Body:</span>
                          <pre className="text-[#94A3B8] mt-1 text-xs whitespace-pre-wrap bg-[#1A1F3A] p-2 rounded">
                            {template.email_body.substring(0, 200)}...
                          </pre>
                        </div>
                      )}
                      {template.creates_task && (
                        <div className="flex items-center gap-2 text-purple-400">
                          <ListTodo className="w-4 h-4" />
                          <span>Task: {template.task_title}</span>
                          <span className="text-[#64748B]">
                            ({template.task_severity}, {template.task_due_days} days)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Role Variations */}
                  {template.role_types.length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                      {template.role_types.map(roleKey => {
                        const role = ROLES.find(r => r.key === roleKey)
                        const content = template.role_content?.[roleKey]
                        const task = template.role_tasks?.[roleKey]

                        if (!content && !task) return null

                        return (
                          <div key={roleKey} className="bg-[#0A0F2C] rounded-lg p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <span className={`px-2 py-0.5 text-xs rounded ${role?.color} text-white`}>
                                {role?.label}
                              </span>
                              <span className="text-xs text-[#64748B]">{role?.fullLabel}</span>
                            </div>
                            {content?.email_subject && (
                              <div className="text-xs">
                                <span className="text-[#64748B]">Subject:</span>
                                <span className="text-white ml-1">{content.email_subject}</span>
                              </div>
                            )}
                            {task?.creates_task && (
                              <div className="text-xs text-purple-400 mt-1">
                                Task: {task.task_title}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      </>
      )}

      {/* Editor Slideout */}
      {showSlideout && editingTemplate && (
        <TemplateEditorSlideout
          template={editingTemplate}
          onSave={saveTemplate}
          onClose={() => {
            setShowSlideout(false)
            setEditingTemplate(null)
          }}
          saving={saving}
        />
      )}
    </div>
  )
}

// Template Editor Slideout Component
function TemplateEditorSlideout({
  template,
  onSave,
  onClose,
  saving,
}: {
  template: NotificationTemplate
  onSave: (t: NotificationTemplate) => void
  onClose: () => void
  saving: boolean
}) {
  const [formData, setFormData] = useState<NotificationTemplate>(template)
  const [activeTab, setActiveTab] = useState<'basic' | 'content' | 'task' | 'roles'>('basic')
  const [activeRoleTab, setActiveRoleTab] = useState<string | null>(null)

  const update = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const updateRoleContent = (roleKey: string, field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      role_content: {
        ...prev.role_content,
        [roleKey]: {
          ...prev.role_content?.[roleKey],
          [field]: value
        }
      }
    }))
  }

  const updateRoleTask = (roleKey: string, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      role_tasks: {
        ...prev.role_tasks,
        [roleKey]: {
          ...prev.role_tasks?.[roleKey],
          [field]: value
        }
      }
    }))
  }

  const toggleRole = (roleKey: string) => {
    const newRoles = formData.role_types.includes(roleKey)
      ? formData.role_types.filter(r => r !== roleKey)
      : [...formData.role_types, roleKey]
    update('role_types', newRoles)
  }

  const TABS = [
    { id: 'basic', label: 'Basic', icon: Bell },
    { id: 'content', label: 'Content', icon: Mail },
    { id: 'task', label: 'Task', icon: ListTodo },
    { id: 'roles', label: 'Role Variations', icon: Users },
  ]

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex justify-end">
      <div className="w-full max-w-2xl bg-[#0F1629] border-l border-[#2D3B5F] flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
          <div>
            <h3 className="text-lg font-semibold text-white">
              {template.id ? 'Edit Template' : 'New Template'}
            </h3>
            {formData.notification_key && (
              <code className="text-xs text-[#64748B]">{formData.notification_key}</code>
            )}
          </div>
          <button onClick={onClose} className="text-[#64748B] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-4 pt-4 border-b border-[#2D3B5F]">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#1A1F3A] text-white border-t border-l border-r border-[#2D3B5F]'
                  : 'text-[#64748B] hover:text-white'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Basic Tab */}
          {activeTab === 'basic' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Template Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => update('name', e.target.value)}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Notification Key</label>
                  <input
                    type="text"
                    value={formData.notification_key}
                    onChange={(e) => update('notification_key', e.target.value.toUpperCase().replace(/\s/g, '_'))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#94A3B8] mb-1">Description</label>
                <input
                  type="text"
                  value={formData.description || ''}
                  onChange={(e) => update('description', e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => update('category', e.target.value)}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat.value} value={cat.value}>{cat.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Trigger Type</label>
                  <select
                    value={formData.trigger_type || 'manual'}
                    onChange={(e) => update('trigger_type', e.target.value)}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                  >
                    {TRIGGER_TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {formData.trigger_type === 'action' && (
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Trigger Action</label>
                  <select
                    value={formData.trigger_action || ''}
                    onChange={(e) => update('trigger_action', e.target.value)}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                  >
                    <option value="">Select action...</option>
                    {TRIGGER_ACTIONS.map(action => (
                      <option key={action} value={action}>{action}</option>
                    ))}
                  </select>
                </div>
              )}

              {formData.trigger_type === 'stage_change' && (
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Trigger Stage</label>
                  <select
                    value={formData.trigger_stage || ''}
                    onChange={(e) => update('trigger_stage', e.target.value)}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                  >
                    <option value="">Select stage...</option>
                    {PIPELINE_STAGES.map(stage => (
                      <option key={stage} value={stage}>{stage}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Role Types */}
              <div>
                <label className="block text-sm text-[#94A3B8] mb-2">Applies To</label>
                <div className="flex flex-wrap gap-2">
                  {ROLES.map(role => (
                    <button
                      key={role.key}
                      onClick={() => toggleRole(role.key)}
                      className={`px-3 py-1.5 text-sm rounded-lg transition-all ${
                        formData.role_types.includes(role.key)
                          ? `${role.color} text-white`
                          : 'bg-[#1A1F3A] text-[#64748B] hover:bg-[#2D3B5F]'
                      }`}
                    >
                      {role.fullLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Channels */}
              <div>
                <label className="block text-sm text-[#94A3B8] mb-2">Channels</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.email_enabled}
                      onChange={(e) => update('email_enabled', e.target.checked)}
                      className="w-4 h-4 rounded"
                    />
                    <Mail className="w-4 h-4 text-[#0EA5E9]" />
                    <span className="text-white text-sm">Email</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.sms_enabled}
                      onChange={(e) => update('sms_enabled', e.target.checked)}
                      className="w-4 h-4 rounded"
                    />
                    <MessageSquare className="w-4 h-4 text-[#10F981]" />
                    <span className="text-white text-sm">SMS</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.in_app_enabled}
                      onChange={(e) => update('in_app_enabled', e.target.checked)}
                      className="w-4 h-4 rounded"
                    />
                    <Monitor className="w-4 h-4 text-amber-400" />
                    <span className="text-white text-sm">In-App</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Content Tab */}
          {activeTab === 'content' && (
            <div className="space-y-4">
              <div className="bg-[#0A0F2C] rounded-lg p-3 text-sm text-[#64748B]">
                This is the default content. Override for specific roles in the Role Variations tab.
              </div>

              {formData.email_enabled && (
                <>
                  <div>
                    <label className="block text-sm text-[#94A3B8] mb-1">Email Subject</label>
                    <input
                      type="text"
                      value={formData.email_subject || ''}
                      onChange={(e) => update('email_subject', e.target.value)}
                      className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-[#94A3B8] mb-1">Email Body</label>
                    <textarea
                      value={formData.email_body || ''}
                      onChange={(e) => update('email_body', e.target.value)}
                      rows={8}
                      className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white font-mono text-sm resize-none"
                    />
                  </div>
                </>
              )}

              {formData.sms_enabled && (
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">SMS Body</label>
                  <textarea
                    value={formData.sms_body || ''}
                    onChange={(e) => update('sms_body', e.target.value)}
                    rows={3}
                    maxLength={160}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white resize-none"
                  />
                  <p className="text-xs text-[#64748B] mt-1">{formData.sms_body?.length || 0}/160</p>
                </div>
              )}
            </div>
          )}

          {/* Task Tab */}
          {activeTab === 'task' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-[#0A0F2C] rounded-lg">
                <div>
                  <div className="text-white font-medium">Create Task</div>
                  <div className="text-[#64748B] text-sm">Auto-create a task when this notification fires</div>
                </div>
                <button
                  onClick={() => update('creates_task', !formData.creates_task)}
                  className={`w-12 h-6 rounded-full transition-colors ${
                    formData.creates_task ? 'bg-[#0EA5E9]' : 'bg-[#2D3B5F]'
                  }`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transform transition-transform ${
                    formData.creates_task ? 'translate-x-6' : 'translate-x-0.5'
                  }`} />
                </button>
              </div>

              {formData.creates_task && (
                <>
                  <div>
                    <label className="block text-sm text-[#94A3B8] mb-1">Task Title</label>
                    <input
                      type="text"
                      value={formData.task_title || ''}
                      onChange={(e) => update('task_title', e.target.value)}
                      className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                      placeholder="e.g., Follow up on {{partner_name}}"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-[#94A3B8] mb-1">Severity</label>
                      <select
                        value={formData.task_severity || 'normal'}
                        onChange={(e) => update('task_severity', e.target.value)}
                        className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                      >
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-[#94A3B8] mb-1">Due Days</label>
                      <input
                        type="number"
                        min="0"
                        max="90"
                        value={formData.task_due_days || 0}
                        onChange={(e) => update('task_due_days', parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Role Variations Tab */}
          {activeTab === 'roles' && (
            <div className="space-y-4">
              {formData.role_types.length === 0 ? (
                <div className="text-center py-8 text-[#64748B]">
                  <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No roles selected. Add roles in the Basic tab first.</p>
                </div>
              ) : (
                <>
                  {/* Role Tabs */}
                  <div className="flex gap-2 flex-wrap">
                    {formData.role_types.map(roleKey => {
                      const role = ROLES.find(r => r.key === roleKey)
                      const hasContent = formData.role_content?.[roleKey]
                      const hasTask = formData.role_tasks?.[roleKey]

                      return (
                        <button
                          key={roleKey}
                          onClick={() => setActiveRoleTab(activeRoleTab === roleKey ? null : roleKey)}
                          className={`relative px-3 py-1.5 text-sm rounded-lg transition-all ${
                            activeRoleTab === roleKey
                              ? `${role?.color} text-white`
                              : 'bg-[#1A1F3A] text-[#94A3B8] hover:bg-[#2D3B5F]'
                          }`}
                        >
                          {role?.fullLabel}
                          {(hasContent || hasTask) && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-purple-500 rounded-full" />
                          )}
                        </button>
                      )
                    })}
                  </div>

                  {/* Role Content Editor */}
                  {activeRoleTab && (
                    <div className="bg-[#0A0F2C] rounded-lg p-4 space-y-4">
                      <h4 className="text-white font-medium flex items-center gap-2">
                        <span className={`px-2 py-0.5 text-xs rounded ${
                          ROLES.find(r => r.key === activeRoleTab)?.color
                        } text-white`}>
                          {ROLES.find(r => r.key === activeRoleTab)?.label}
                        </span>
                        {ROLES.find(r => r.key === activeRoleTab)?.fullLabel} Override
                      </h4>

                      <p className="text-xs text-[#64748B]">
                        Leave blank to use default content. Fill in to override for this role.
                      </p>

                      {formData.email_enabled && (
                        <>
                          <div>
                            <label className="block text-sm text-[#94A3B8] mb-1">Email Subject Override</label>
                            <input
                              type="text"
                              value={formData.role_content?.[activeRoleTab]?.email_subject || ''}
                              onChange={(e) => updateRoleContent(activeRoleTab, 'email_subject', e.target.value)}
                              className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white"
                              placeholder={formData.email_subject || 'Use default'}
                            />
                          </div>
                          <div>
                            <label className="block text-sm text-[#94A3B8] mb-1">Email Body Override</label>
                            <textarea
                              value={formData.role_content?.[activeRoleTab]?.email_body || ''}
                              onChange={(e) => updateRoleContent(activeRoleTab, 'email_body', e.target.value)}
                              rows={6}
                              className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white font-mono text-sm resize-none"
                              placeholder="Use default content"
                            />
                          </div>
                        </>
                      )}

                      {/* Role Task Override */}
                      <div className="border-t border-[#2D3B5F] pt-4">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-sm text-[#94A3B8]">Task Override</span>
                          <button
                            onClick={() => updateRoleTask(activeRoleTab, 'creates_task', !formData.role_tasks?.[activeRoleTab]?.creates_task)}
                            className={`w-10 h-5 rounded-full transition-colors ${
                              formData.role_tasks?.[activeRoleTab]?.creates_task ? 'bg-purple-500' : 'bg-[#2D3B5F]'
                            }`}
                          >
                            <div className={`w-4 h-4 bg-white rounded-full transform transition-transform ${
                              formData.role_tasks?.[activeRoleTab]?.creates_task ? 'translate-x-5' : 'translate-x-0.5'
                            }`} />
                          </button>
                        </div>

                        {formData.role_tasks?.[activeRoleTab]?.creates_task && (
                          <div className="space-y-3">
                            <div>
                              <label className="block text-xs text-[#64748B] mb-1">Task Title</label>
                              <input
                                type="text"
                                value={formData.role_tasks?.[activeRoleTab]?.task_title || ''}
                                onChange={(e) => updateRoleTask(activeRoleTab, 'task_title', e.target.value)}
                                className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs text-[#64748B] mb-1">Assignee</label>
                                <select
                                  value={formData.role_tasks?.[activeRoleTab]?.task_assignee || 'admin'}
                                  onChange={(e) => updateRoleTask(activeRoleTab, 'task_assignee', e.target.value)}
                                  className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm"
                                >
                                  <option value="admin">Admin</option>
                                  <option value="partner">Partner</option>
                                  <option value="contractor">Contractor</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs text-[#64748B] mb-1">Completed By</label>
                                <select
                                  value={formData.role_tasks?.[activeRoleTab]?.task_completed_by || 'admin'}
                                  onChange={(e) => updateRoleTask(activeRoleTab, 'task_completed_by', e.target.value)}
                                  className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm"
                                >
                                  <option value="admin">Admin</option>
                                  <option value="partner">Partner</option>
                                  <option value="system">System</option>
                                </select>
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs text-[#64748B] mb-1">Auto-Complete Action</label>
                              <select
                                value={formData.role_tasks?.[activeRoleTab]?.task_completion_action || ''}
                                onChange={(e) => updateRoleTask(activeRoleTab, 'task_completion_action', e.target.value)}
                                className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm"
                              >
                                <option value="">Manual completion</option>
                                {TRIGGER_ACTIONS.map(action => (
                                  <option key={action} value={action}>{action}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-[#2D3B5F]">
          <button
            onClick={onClose}
            className="px-4 py-2 text-[#94A3B8] hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(formData)}
            disabled={saving || !formData.name}
            className="flex items-center gap-2 px-6 py-2 bg-[#10F981] text-[#0A0F2C] rounded-lg font-medium hover:bg-[#10F981]/90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Save Template'}
          </button>
        </div>
      </div>
    </div>
  )
}
