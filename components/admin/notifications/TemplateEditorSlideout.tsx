'use client'

import { useState, useEffect } from 'react'
import {
  X, Save, Trash2, Sparkles, AlertCircle, CheckCircle,
  Settings, Mail, MessageSquare, Smartphone, Zap, GitBranch,
  ChevronDown, Info, RefreshCw
} from 'lucide-react'

interface NotificationTemplate {
  id: string
  template_id: string
  name: string
  description?: string
  category: string
  trigger_type: string
  trigger_stage?: string
  enabled: boolean
  email_enabled: boolean
  email_subject?: string
  email_body?: string
  sms_enabled?: boolean
  sms_message?: string
  push_enabled?: boolean
  push_title?: string
  push_body?: string
  creates_task: boolean
  task_title?: string
  task_description?: string
  task_severity?: string
  task_due_days?: number
  task_assignee?: string
  clears_task?: boolean
  clears_task_type?: string
  clears_task_key?: string | null
  cleared_by_key?: string | null
  advances_stage?: boolean
  target_stage?: string
  sort_order?: number
  // Schedule fields
  schedule_frequency?: string
  schedule_cron?: string
  schedule_time?: string
  schedule_day_of_week?: number
  schedule_day_of_month?: number
  schedule_timezone?: string
  // Webhook fields
  webhook_source?: string
  webhook_event?: string
  // Action fields
  trigger_action?: string
  trigger_form_id?: string
  trigger_document_template_id?: string
}

interface TemplateEditorSlideoutProps {
  template: NotificationTemplate | null
  isOpen: boolean
  onClose: () => void
  onSave: (template: NotificationTemplate) => Promise<void>
  onDelete?: (templateId: string) => Promise<void>
  category: string
  availableStages?: string[]
}

type TabId = 'general' | 'email' | 'sms' | 'push' | 'task' | 'stage'

const TABS: { id: TabId; label: string; icon: any }[] = [
  { id: 'general', label: 'General', icon: Settings },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'sms', label: 'SMS', icon: MessageSquare },
  { id: 'push', label: 'Push', icon: Smartphone },
  { id: 'task', label: 'Task', icon: Zap },
  { id: 'stage', label: 'Stage', icon: GitBranch },
]

const TRIGGER_TYPES = [
  { value: 'manual', label: 'Manual' },
  { value: 'stage_change', label: 'Stage Change' },
  { value: 'webhook', label: 'Webhook' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'action', label: 'Action' },
  { value: 'system', label: 'System' },
]

const SEVERITY_OPTIONS = [
  { value: 'low', label: 'Low', color: 'text-blue-400' },
  { value: 'medium', label: 'Medium', color: 'text-yellow-400' },
  { value: 'high', label: 'High', color: 'text-orange-400' },
  { value: 'urgent', label: 'Urgent', color: 'text-red-400' },
]

const TEMPLATE_VARIABLES = [
  { var: '{{partner_name}}', desc: 'Full name of the partner' },
  { var: '{{first_name}}', desc: 'Partner first name' },
  { var: '{{last_name}}', desc: 'Partner last name' },
  { var: '{{email}}', desc: 'Partner email address' },
  { var: '{{company_name}}', desc: 'Company/business name' },
  { var: '{{partner_type}}', desc: 'Type of partner' },
  { var: '{{current_stage}}', desc: 'Current pipeline stage' },
  { var: '{{portal_link}}', desc: 'Link to partner portal' },
  { var: '{{support_email}}', desc: 'Support email address' },
  { var: '{{date}}', desc: 'Current date' },
]

const SMS_CHAR_LIMIT = 160
const PUSH_BODY_LIMIT = 100
const PUSH_TITLE_LIMIT = 50

export default function TemplateEditorSlideout({
  template,
  isOpen,
  onClose,
  onSave,
  onDelete,
  category,
  availableStages = []
}: TemplateEditorSlideoutProps) {
  const [activeTab, setActiveTab] = useState<TabId>('general')
  const [formData, setFormData] = useState<Partial<NotificationTemplate>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showVariables, setShowVariables] = useState(false)
  const [taskTemplates, setTaskTemplates] = useState<{notification_key: string, name: string}[]>([])
  const [isDirty, setIsDirty] = useState(false)

  useEffect(() => {
    if (template) {
      setFormData({ ...template })
      setErrors({})
      setIsDirty(false)
      setActiveTab('general')
      setShowDeleteConfirm(false)
    }
  }, [template])

  useEffect(() => {
    if (!isOpen) {
      setShowVariables(false)
      setShowDeleteConfirm(false)
    }
  }, [isOpen])

  useEffect(() => {
    async function fetchTaskTemplates() {
      try {
        const res = await fetch('/api/admin/notifications/templates?creates_task=true')
        if (res.ok) {
          const data = await res.json()
          setTaskTemplates(data.templates || [])
        }
      } catch (err) {
        console.error('Error fetching task templates:', err)
      }
    }
    fetchTaskTemplates()
  }, [])

  const updateField = <K extends keyof NotificationTemplate>(
    field: K,
    value: NotificationTemplate[K]
  ) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setIsDirty(true)
    if (errors[field]) {
      setErrors(prev => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!formData.name?.trim()) {
      newErrors.name = 'Template name is required'
    }

    if (!formData.template_id?.trim()) {
      newErrors.template_id = 'Template ID is required'
    } else if (!/^[A-Za-z0-9_]+$/.test(formData.template_id)) {
      newErrors.template_id = 'Template ID must be letters, numbers, and underscores only'
    }

    if (formData.email_enabled && !formData.email_subject?.trim()) {
      newErrors.email_subject = 'Email subject is required when email is enabled'
    }

    if (formData.email_enabled && !formData.email_body?.trim()) {
      newErrors.email_body = 'Email body is required when email is enabled'
    }

    if (formData.sms_enabled && !formData.sms_message?.trim()) {
      newErrors.sms_message = 'SMS message is required when SMS is enabled'
    }

    if (formData.sms_enabled && (formData.sms_message?.length || 0) > SMS_CHAR_LIMIT) {
      newErrors.sms_message = `SMS message exceeds ${SMS_CHAR_LIMIT} character limit`
    }

    if (formData.push_enabled && !formData.push_title?.trim()) {
      newErrors.push_title = 'Push title is required when push is enabled'
    }

    if (formData.push_enabled && !formData.push_body?.trim()) {
      newErrors.push_body = 'Push body is required when push is enabled'
    }

    if (formData.creates_task && !formData.task_title?.trim()) {
      newErrors.task_title = 'Task title is required when task creation is enabled'
    }

    if (formData.advances_stage && !formData.target_stage) {
      newErrors.target_stage = 'Target stage is required when stage advancement is enabled'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSave = async () => {
    if (!validate()) {
      const errorTab = Object.keys(errors)[0]
      if (errorTab) {
        if (['name', 'template_id', 'trigger_type'].includes(errorTab)) setActiveTab('general')
        else if (errorTab.startsWith('email')) setActiveTab('email')
        else if (errorTab.startsWith('sms')) setActiveTab('sms')
        else if (errorTab.startsWith('push')) setActiveTab('push')
        else if (errorTab.startsWith('task')) setActiveTab('task')
        else if (errorTab.startsWith('target') || errorTab.startsWith('advances')) setActiveTab('stage')
      }
      return
    }

    setSaving(true)
    try {
      await onSave(formData as NotificationTemplate)
      setIsDirty(false)
      onClose()
    } catch (error) {
      console.error('Failed to save template:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!template?.id || !onDelete) return

    setDeleting(true)
    try {
      await onDelete(template.id)
      onClose()
    } catch (error) {
      console.error('Failed to delete template:', error)
    } finally {
      setDeleting(false)
      setShowDeleteConfirm(false)
    }
  }

  const handleClose = () => {
    if (isDirty) {
      if (confirm('You have unsaved changes. Are you sure you want to close?')) {
        onClose()
      }
    } else {
      onClose()
    }
  }

  const insertVariable = (variable: string) => {
    const activeElement = document.activeElement as HTMLTextAreaElement | HTMLInputElement
    if (activeElement && (activeElement.tagName === 'TEXTAREA' || activeElement.tagName === 'INPUT')) {
      const start = activeElement.selectionStart || 0
      const end = activeElement.selectionEnd || 0
      const currentValue = activeElement.value
      const newValue = currentValue.substring(0, start) + variable + currentValue.substring(end)

      const fieldName = activeElement.name as keyof NotificationTemplate
      if (fieldName) {
        updateField(fieldName, newValue as any)
        setTimeout(() => {
          activeElement.focus()
          activeElement.setSelectionRange(start + variable.length, start + variable.length)
        }, 0)
      }
    }
  }

  if (!isOpen || !template) return null

  const smsLength = formData.sms_message?.length || 0
  const pushTitleLength = formData.push_title?.length || 0
  const pushBodyLength = formData.push_body?.length || 0

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-40 transition-opacity"
        onClick={handleClose}
      />

      {/* Slideout Panel */}
      <div className="fixed right-0 top-0 h-full w-full max-w-2xl bg-[#0A0F2C] border-l border-[#2D3B5F] z-50 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold text-white">Edit Template</h2>
            {isDirty && (
              <span className="text-xs px-2 py-0.5 bg-yellow-500/20 text-yellow-400 rounded">
                Unsaved
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowVariables(!showVariables)}
              className={`p-2 rounded-lg transition-colors ${
                showVariables
                  ? 'bg-[#0EA5E9]/20 text-[#0EA5E9]'
                  : 'text-[#64748B] hover:text-white hover:bg-[#1A1F3A]'
              }`}
              title="Template Variables"
            >
              <Sparkles className="w-5 h-5" />
            </button>
            <button
              onClick={handleClose}
              className="p-2 text-[#64748B] hover:text-white hover:bg-[#1A1F3A] rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Variables Panel */}
        {showVariables && (
          <div className="border-b border-[#2D3B5F] bg-[#1A1F3A]/50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-[#0EA5E9]" />
              <span className="text-sm font-medium text-white">Template Variables</span>
              <span className="text-xs text-[#64748B]">Click to insert at cursor</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {TEMPLATE_VARIABLES.map(({ var: v, desc }) => (
                <button
                  key={v}
                  onClick={() => insertVariable(v)}
                  className="px-2 py-1 bg-[#0A0F2C] border border-[#2D3B5F] rounded text-xs text-[#0EA5E9] hover:border-[#0EA5E9] hover:bg-[#0EA5E9]/10 transition-colors"
                  title={desc}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-[#2D3B5F] overflow-x-auto">
          {TABS.map(tab => {
            const Icon = tab.icon
            const hasError = Object.keys(errors).some(key => {
              if (tab.id === 'general') return ['name', 'template_id'].includes(key)
              return key.startsWith(tab.id)
            })
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9] bg-[#0EA5E9]/5'
                    : 'text-[#64748B] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
                {hasError && <AlertCircle className="w-3 h-3 text-red-400" />}
              </button>
            )
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* General Tab */}
          {activeTab === 'general' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                  Template Name *
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name || ''}
                  onChange={(e) => updateField('name', e.target.value)}
                  className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] ${
                    errors.name ? 'border-red-500' : 'border-[#2D3B5F]'
                  }`}
                  placeholder="e.g., Welcome Email"
                />
                {errors.name && (
                  <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                  Template ID *
                </label>
                <input
                  type="text"
                  name="template_id"
                  value={formData.template_id || ''}
                  onChange={(e) => updateField('template_id', e.target.value.replace(/[^A-Za-z0-9_]/g, ''))}
                  className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white font-mono text-sm focus:outline-none focus:border-[#0EA5E9] ${
                    errors.template_id ? 'border-red-500' : 'border-[#2D3B5F]'
                  }`}
                  placeholder="e.g., welcome_email"
                />
                {errors.template_id && (
                  <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.template_id}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description || ''}
                  onChange={(e) => updateField('description', e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] resize-none"
                  placeholder="Brief description of when this template is used..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                    Trigger Type
                  </label>
                  <div className="relative">
                    <select
                      value={formData.trigger_type || 'manual'}
                      onChange={(e) => updateField('trigger_type', e.target.value)}
                      className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                    >
                      {TRIGGER_TYPES.map(t => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                    Trigger Stage
                  </label>
                  <div className="relative">
                    <select
                      value={formData.trigger_stage || ''}
                      onChange={(e) => updateField('trigger_stage', e.target.value)}
                      className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                    >
                      <option value="">None</option>
                      {availableStages.map(stage => (
                        <option key={stage} value={stage}>
                          {stage.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Scheduled Trigger Fields */}
              {formData.trigger_type === 'scheduled' && (
                <div className="p-4 bg-[#1A1F3A]/50 border border-[#2D3B5F] rounded-lg space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <RefreshCw className="w-4 h-4 text-[#0EA5E9]" />
                    <span className="text-sm font-medium text-white">Schedule Configuration</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Frequency
                      </label>
                      <div className="relative">
                        <select
                          value={formData.schedule_frequency || ''}
                          onChange={(e) => updateField('schedule_frequency', e.target.value)}
                          className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                        >
                          <option value="">Select frequency...</option>
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                          <option value="custom">Custom (Cron)</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Time
                      </label>
                      <input
                        type="time"
                        value={formData.schedule_time || '09:00'}
                        onChange={(e) => updateField('schedule_time', e.target.value)}
                        className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </div>
                  </div>

                  {formData.schedule_frequency === 'weekly' && (
                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Day of Week
                      </label>
                      <div className="relative">
                        <select
                          value={formData.schedule_day_of_week ?? ''}
                          onChange={(e) => updateField('schedule_day_of_week', e.target.value ? parseInt(e.target.value) : undefined)}
                          className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                        >
                          <option value="1">Monday</option>
                          <option value="2">Tuesday</option>
                          <option value="3">Wednesday</option>
                          <option value="4">Thursday</option>
                          <option value="5">Friday</option>
                          <option value="6">Saturday</option>
                          <option value="0">Sunday</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                      </div>
                    </div>
                  )}

                  {formData.schedule_frequency === 'monthly' && (
                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Day of Month
                      </label>
                      <div className="relative">
                        <select
                          value={formData.schedule_day_of_month ?? ''}
                          onChange={(e) => updateField('schedule_day_of_month', e.target.value ? parseInt(e.target.value) : undefined)}
                          className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                        >
                          {Array.from({ length: 28 }, (_, i) => (
                            <option key={i + 1} value={i + 1}>{i + 1}</option>
                          ))}
                          <option value="29">29 (skipped in short months)</option>
                          <option value="30">30 (skipped in Feb)</option>
                          <option value="31">31 (last day)</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                      </div>
                    </div>
                  )}

                  {formData.schedule_frequency === 'custom' && (
                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Cron Expression
                      </label>
                      <input
                        type="text"
                        value={formData.schedule_cron || ''}
                        onChange={(e) => updateField('schedule_cron', e.target.value)}
                        className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white font-mono text-sm focus:outline-none focus:border-[#0EA5E9]"
                        placeholder="0 9 * * 1-5 (weekdays at 9am)"
                      />
                      <p className="mt-1 text-xs text-[#64748B]">
                        Format: minute hour day-of-month month day-of-week
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Timezone
                    </label>
                    <div className="relative">
                      <select
                        value={formData.schedule_timezone || 'America/New_York'}
                        onChange={(e) => updateField('schedule_timezone', e.target.value)}
                        className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                      >
                        <option value="America/New_York">Eastern (ET)</option>
                        <option value="America/Chicago">Central (CT)</option>
                        <option value="America/Denver">Mountain (MT)</option>
                        <option value="America/Los_Angeles">Pacific (PT)</option>
                        <option value="UTC">UTC</option>
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                    </div>
                  </div>
                </div>
              )}

              {/* Webhook Trigger Fields */}
              {formData.trigger_type === 'webhook' && (
                <div className="p-4 bg-[#1A1F3A]/50 border border-[#2D3B5F] rounded-lg space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="w-4 h-4 text-purple-400" />
                    <span className="text-sm font-medium text-white">Webhook Configuration</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Webhook Source
                      </label>
                      <div className="relative">
                        <select
                          value={formData.webhook_source || ''}
                          onChange={(e) => updateField('webhook_source', e.target.value)}
                          className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                        >
                          <option value="">Select source...</option>
                          <option value="docuseal">DocuSeal (Documents)</option>
                          <option value="calendly">Calendly (Meetings)</option>
                          <option value="stripe">Stripe (Payments)</option>
                          <option value="clerk">Clerk (Auth)</option>
                          <option value="trolley">Trolley (Payouts)</option>
                          <option value="forms">Internal Forms</option>
                          <option value="custom">Custom Webhook</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Event Type
                      </label>
                      <div className="relative">
                        <select
                          value={formData.webhook_event || ''}
                          onChange={(e) => updateField('webhook_event', e.target.value)}
                          className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                        >
                          <option value="">Select event...</option>
                          {formData.webhook_source === 'docuseal' && (
                            <>
                              <option value="form.completed">Document Signed</option>
                              <option value="form.viewed">Document Viewed</option>
                              <option value="form.started">Signing Started</option>
                            </>
                          )}
                          {formData.webhook_source === 'calendly' && (
                            <>
                              <option value="invitee.created">Meeting Scheduled</option>
                              <option value="invitee.canceled">Meeting Canceled</option>
                            </>
                          )}
                          {formData.webhook_source === 'stripe' && (
                            <>
                              <option value="checkout.session.completed">Checkout Completed</option>
                              <option value="invoice.paid">Invoice Paid</option>
                              <option value="customer.subscription.created">Subscription Created</option>
                            </>
                          )}
                          {formData.webhook_source === 'clerk' && (
                            <>
                              <option value="user.created">User Created</option>
                              <option value="user.updated">User Updated</option>
                            </>
                          )}
                          {formData.webhook_source === 'trolley' && (
                            <>
                              <option value="recipient.created">Recipient Created</option>
                              <option value="payment.processed">Payment Processed</option>
                            </>
                          )}
                          {formData.webhook_source === 'forms' && (
                            <>
                              <option value="form.submitted">Form Submitted</option>
                              <option value="form.approved">Form Approved</option>
                            </>
                          )}
                          {formData.webhook_source === 'custom' && (
                            <option value="custom">Custom Event</option>
                          )}
                          {!formData.webhook_source && (
                            <option value="" disabled>Select source first</option>
                          )}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-[#0A0F2C] rounded-lg border border-[#2D3B5F]">
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#0EA5E9] mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-[#64748B]">
                        This template will be triggered automatically when the selected webhook event is received from {formData.webhook_source || 'the source'}.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Trigger Fields */}
              {formData.trigger_type === 'action' && (
                <div className="p-4 bg-[#1A1F3A]/50 border border-[#2D3B5F] rounded-lg space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="w-4 h-4 text-green-400" />
                    <span className="text-sm font-medium text-white">Action Configuration</span>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Trigger Action
                    </label>
                    <div className="relative">
                      <select
                        value={formData.trigger_action || ''}
                        onChange={(e) => updateField('trigger_action', e.target.value)}
                        className="w-full px-4 py-2.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                      >
                        <option value="">Select action...</option>
                        <option value="application_received">Application Received</option>
                        <option value="application_approved">Application Approved</option>
                        <option value="application_denied">Application Denied</option>
                        <option value="user_added">User Added</option>
                        <option value="invite_sent">Invite Sent</option>
                        <option value="document_signed">Document Signed</option>
                        <option value="document_sent">Document Sent</option>
                        <option value="meeting_scheduled">Meeting Scheduled</option>
                        <option value="meeting_completed">Meeting Completed</option>
                        <option value="payment_received">Payment Received</option>
                        <option value="payment_setup_complete">Payment Setup Complete</option>
                        <option value="portal_access_granted">Portal Access Granted</option>
                        <option value="first_login">First Login</option>
                        <option value="onboarding_complete">Onboarding Complete</option>
                        <option value="admin_access_granted">Admin Access Granted</option>
                        <option value="device_registered">Device Registered</option>
                        <option value="earnings_posted">Earnings Posted</option>
                        <option value="commission_calculated">Commission Calculated</option>
                        <option value="payout_sent">Payout Sent</option>
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                    </div>
                  </div>

                  <div className="p-3 bg-[#0A0F2C] rounded-lg border border-[#2D3B5F]">
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#0EA5E9] mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-[#64748B]">
                        This template will be triggered when the "{formData.trigger_action?.replace(/_/g, ' ') || 'selected action'}" occurs in the system.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Stage Change Trigger Info */}
              {formData.trigger_type === 'stage_change' && !formData.trigger_stage && (
                <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-yellow-400">
                      Select a Trigger Stage above to specify when this notification fires.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
                <div>
                  <p className="text-white font-medium">Template Enabled</p>
                  <p className="text-sm text-[#64748B]">When disabled, this template won't be triggered</p>
                </div>
                <button
                  onClick={() => updateField('enabled', !formData.enabled)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    formData.enabled ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      formData.enabled ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* Email Tab */}
          {activeTab === 'email' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-lg flex items-center justify-center">
                    <Mail className="w-5 h-5 text-[#0EA5E9]" />
                  </div>
                  <div>
                    <p className="text-white font-medium">Email Notifications</p>
                    <p className="text-sm text-[#64748B]">Send email when triggered</p>
                  </div>
                </div>
                <button
                  onClick={() => updateField('email_enabled', !formData.email_enabled)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    formData.email_enabled ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      formData.email_enabled ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {formData.email_enabled && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Subject Line *
                    </label>
                    <input
                      type="text"
                      name="email_subject"
                      value={formData.email_subject || ''}
                      onChange={(e) => updateField('email_subject', e.target.value)}
                      className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] ${
                        errors.email_subject ? 'border-red-500' : 'border-[#2D3B5F]'
                      }`}
                      placeholder="e.g., Welcome to SkyYield, {{first_name}}!"
                    />
                    {errors.email_subject && (
                      <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.email_subject}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Email Body *
                    </label>
                    <textarea
                      name="email_body"
                      value={formData.email_body || ''}
                      onChange={(e) => updateField('email_body', e.target.value)}
                      rows={12}
                      className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] resize-none font-mono text-sm ${
                        errors.email_body ? 'border-red-500' : 'border-[#2D3B5F]'
                      }`}
                      placeholder="Hi {{first_name}},&#10;&#10;Welcome to SkyYield! We're excited to have you as a partner.&#10;&#10;Best regards,&#10;The SkyYield Team"
                    />
                    {errors.email_body && (
                      <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.email_body}
                      </p>
                    )}
                  </div>

                  {/* Available Variables Reference */}
                  <div className="mt-4 p-4 bg-[#0A0F2C] rounded-lg border border-[#2D3B5F]">
                    <button
                      type="button"
                      onClick={() => setShowVariables(!showVariables)}
                      className="flex items-center justify-between w-full text-left"
                    >
                      <span className="text-sm font-medium text-white">Available Variables</span>
                      <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform ${showVariables ? 'rotate-180' : ''}`} />
                    </button>

                    {showVariables && (
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="space-y-1">
                          <p className="text-[#64748B] font-medium mb-2">Partner Info</p>
                          <code className="block text-[#0EA5E9]">{'{{first_name}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{last_name}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{full_name}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{email}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{phone}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{company}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{partner_type}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{partner_id}}'}</code>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[#64748B] font-medium mb-2">Links & URLs</p>
                          <code className="block text-[#0EA5E9]">{'{{portal_url}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{login_url}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{document_url}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{calendly_link}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{payment_url}}'}</code>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[#64748B] font-medium mb-2">Dates & Numbers</p>
                          <code className="block text-[#0EA5E9]">{'{{date}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{amount}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{earnings}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{commission}}'}</code>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[#64748B] font-medium mb-2">Other</p>
                          <code className="block text-[#0EA5E9]">{'{{venue_name}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{device_name}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{referral_code}}'}</code>
                          <code className="block text-[#0EA5E9]">{'{{temp_password}}'}</code>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {!formData.email_enabled && (
                <div className="text-center py-12 text-[#64748B]">
                  <Mail className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Email notifications are disabled for this template</p>
                  <p className="text-sm mt-1">Enable above to configure email settings</p>
                </div>
              )}
            </div>
          )}

          {/* SMS Tab */}
          {activeTab === 'sms' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">SMS Notifications</p>
                    <p className="text-sm text-[#64748B]">Send SMS when triggered</p>
                  </div>
                </div>
                <button
                  onClick={() => updateField('sms_enabled', !formData.sms_enabled)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    formData.sms_enabled ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      formData.sms_enabled ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {formData.sms_enabled && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-[#94A3B8]">
                      SMS Message *
                    </label>
                    <span className={`text-xs ${smsLength > SMS_CHAR_LIMIT ? 'text-red-400' : 'text-[#64748B]'}`}>
                      {smsLength}/{SMS_CHAR_LIMIT}
                    </span>
                  </div>
                  <textarea
                    name="sms_message"
                    value={formData.sms_message || ''}
                    onChange={(e) => updateField('sms_message', e.target.value)}
                    rows={4}
                    className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] resize-none ${
                      errors.sms_message || smsLength > SMS_CHAR_LIMIT ? 'border-red-500' : 'border-[#2D3B5F]'
                    }`}
                    placeholder="Hi {{first_name}}, welcome to SkyYield!"
                  />
                  {errors.sms_message && (
                    <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.sms_message}
                    </p>
                  )}
                  <div className="mt-3 p-3 bg-[#0A0F2C] rounded-lg border border-[#2D3B5F]">
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#0EA5E9] mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-[#64748B]">
                        SMS messages over 160 characters will be split into multiple messages, which may incur additional charges.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!formData.sms_enabled && (
                <div className="text-center py-12 text-[#64748B]">
                  <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>SMS notifications are disabled for this template</p>
                  <p className="text-sm mt-1">Enable above to configure SMS settings</p>
                </div>
              )}
            </div>
          )}

          {/* Push Tab */}
          {activeTab === 'push' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center">
                    <Smartphone className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">Push Notifications</p>
                    <p className="text-sm text-[#64748B]">Send push notification when triggered</p>
                  </div>
                </div>
                <button
                  onClick={() => updateField('push_enabled', !formData.push_enabled)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    formData.push_enabled ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      formData.push_enabled ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {formData.push_enabled && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-medium text-[#94A3B8]">
                        Push Title *
                      </label>
                      <span className={`text-xs ${pushTitleLength > PUSH_TITLE_LIMIT ? 'text-red-400' : 'text-[#64748B]'}`}>
                        {pushTitleLength}/{PUSH_TITLE_LIMIT}
                      </span>
                    </div>
                    <input
                      type="text"
                      name="push_title"
                      value={formData.push_title || ''}
                      onChange={(e) => updateField('push_title', e.target.value)}
                      className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] ${
                        errors.push_title ? 'border-red-500' : 'border-[#2D3B5F]'
                      }`}
                      placeholder="Welcome to SkyYield!"
                    />
                    {errors.push_title && (
                      <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.push_title}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-medium text-[#94A3B8]">
                        Push Body *
                      </label>
                      <span className={`text-xs ${pushBodyLength > PUSH_BODY_LIMIT ? 'text-red-400' : 'text-[#64748B]'}`}>
                        {pushBodyLength}/{PUSH_BODY_LIMIT}
                      </span>
                    </div>
                    <textarea
                      name="push_body"
                      value={formData.push_body || ''}
                      onChange={(e) => updateField('push_body', e.target.value)}
                      rows={3}
                      className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] resize-none ${
                        errors.push_body ? 'border-red-500' : 'border-[#2D3B5F]'
                      }`}
                      placeholder="Tap to view your partner portal"
                    />
                    {errors.push_body && (
                      <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.push_body}
                      </p>
                    )}
                  </div>
                </>
              )}

              {!formData.push_enabled && (
                <div className="text-center py-12 text-[#64748B]">
                  <Smartphone className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Push notifications are disabled for this template</p>
                  <p className="text-sm mt-1">Enable above to configure push settings</p>
                </div>
              )}
            </div>
          )}

          {/* Task Tab */}
          {activeTab === 'task' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-500/20 rounded-lg flex items-center justify-center">
                    <Zap className="w-5 h-5 text-orange-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">Create Task</p>
                    <p className="text-sm text-[#64748B]">Create a follow-up task when triggered</p>
                  </div>
                </div>
                <button
                  onClick={() => updateField('creates_task', !formData.creates_task)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    formData.creates_task ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      formData.creates_task ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {formData.creates_task && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Task Title *
                    </label>
                    <input
                      type="text"
                      name="task_title"
                      value={formData.task_title || ''}
                      onChange={(e) => updateField('task_title', e.target.value)}
                      className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] ${
                        errors.task_title ? 'border-red-500' : 'border-[#2D3B5F]'
                      }`}
                      placeholder="e.g., Follow up with {{partner_name}}"
                    />
                    {errors.task_title && (
                      <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.task_title}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Task Description
                    </label>
                    <textarea
                      name="task_description"
                      value={formData.task_description || ''}
                      onChange={(e) => updateField('task_description', e.target.value)}
                      rows={3}
                      className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] resize-none"
                      placeholder="Additional details for the task..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Severity
                      </label>
                      <div className="relative">
                        <select
                          value={formData.task_severity || 'medium'}
                          onChange={(e) => updateField('task_severity', e.target.value)}
                          className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer"
                        >
                          {SEVERITY_OPTIONS.map(s => (
                            <option key={s.value} value={s.value}>{s.label}</option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                        Due In (Days)
                      </label>
                      <input
                        type="number"
                        value={formData.task_due_days || 3}
                        onChange={(e) => updateField('task_due_days', parseInt(e.target.value) || 0)}
                        min={0}
                        max={365}
                        className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Assign To
                    </label>
                    <input
                      type="text"
                      name="task_assignee"
                      value={formData.task_assignee || ''}
                      onChange={(e) => updateField('task_assignee', e.target.value)}
                      className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      placeholder="Email or role (e.g., admin@skyyield.com)"
                    />
                  </div>
                </>
              )}

              {/* Clears Task Section */}
              <div className="flex items-center justify-between p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">Clear Task</p>
                    <p className="text-sm text-[#64748B]">Mark related tasks as complete when triggered</p>
                  </div>
                </div>
                <button
                  onClick={() => updateField('clears_task', !formData.clears_task)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    formData.clears_task ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      formData.clears_task ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {formData.clears_task && (
                <div>
                  <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                    Task Type to Clear
                  </label>
                  <input
                    type="text"
                    name="clears_task_type"
                    value={formData.clears_task_type || ''}
                    onChange={(e) => updateField('clears_task_type', e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    placeholder="e.g., follow_up_call"
                  />
                </div>
              )}

              {/* Task Chain Configuration */}
              <div className="mt-6 pt-6 border-t border-[#2D3B5F]">
                <h4 className="text-sm font-medium text-white mb-4">Task Chain Configuration</h4>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Clears Task From
                    </label>
                    <select
                      value={formData.clears_task_key || ''}
                      onChange={(e) => updateField('clears_task_key', e.target.value || null)}
                      className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                    >
                      <option value="">None</option>
                      {taskTemplates.map(t => (
                        <option key={t.notification_key} value={t.notification_key}>
                          {t.notification_key} - {t.name}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-[#64748B]">
                      When this notification triggers, it will auto-complete tasks created by the selected template
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                      Cleared By
                    </label>
                    <select
                      value={formData.cleared_by_key || ''}
                      onChange={(e) => updateField('cleared_by_key', e.target.value || null)}
                      className="w-full px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                    >
                      <option value="">None</option>
                      {taskTemplates.map(t => (
                        <option key={t.notification_key} value={t.notification_key}>
                          {t.notification_key} - {t.name}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Tasks from this template will be cleared when the selected notification triggers
                    </p>
                  </div>
                </div>

                {(formData.clears_task_key || formData.cleared_by_key) && (
                  <div className="mt-4 p-3 bg-[#0A0F2C] rounded-lg border border-[#2D3B5F]">
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#0EA5E9] mt-0.5 flex-shrink-0" />
                      <div className="text-xs text-[#64748B]">
                        <p className="font-medium text-white mb-1">Task Chain:</p>
                        {formData.clears_task_key && (
                          <p>✓ When triggered: Clears tasks from <code className="text-[#0EA5E9]">{formData.clears_task_key}</code></p>
                        )}
                        {formData.creates_task && formData.cleared_by_key && (
                          <p>✓ Task will be cleared by: <code className="text-[#0EA5E9]">{formData.cleared_by_key}</code></p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {!formData.creates_task && !formData.clears_task && (
                <div className="text-center py-8 text-[#64748B]">
                  <Zap className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No task actions configured</p>
                  <p className="text-sm mt-1">Enable task creation or clearing above</p>
                </div>
              )}
            </div>
          )}

          {/* Stage Tab */}
          {activeTab === 'stage' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                    <GitBranch className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">Advance Stage</p>
                    <p className="text-sm text-[#64748B]">Move partner to next pipeline stage when triggered</p>
                  </div>
                </div>
                <button
                  onClick={() => updateField('advances_stage', !formData.advances_stage)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    formData.advances_stage ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      formData.advances_stage ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {formData.advances_stage && (
                <div>
                  <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                    Target Stage *
                  </label>
                  <div className="relative">
                    <select
                      value={formData.target_stage || ''}
                      onChange={(e) => updateField('target_stage', e.target.value)}
                      className={`w-full px-4 py-2.5 bg-[#1A1F3A] border rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] appearance-none cursor-pointer ${
                        errors.target_stage ? 'border-red-500' : 'border-[#2D3B5F]'
                      }`}
                    >
                      <option value="">Select target stage...</option>
                      {availableStages.map(stage => (
                        <option key={stage} value={stage}>
                          {stage.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
                  </div>
                  {errors.target_stage && (
                    <p className="mt-1 text-sm text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.target_stage}
                    </p>
                  )}

                  <div className="mt-4 p-3 bg-[#0A0F2C] rounded-lg border border-[#2D3B5F]">
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#0EA5E9] mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-[#64748B]">
                        When this template is triggered, the partner will automatically be moved to the selected stage.
                        This can trigger additional stage-based notifications.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!formData.advances_stage && (
                <div className="text-center py-12 text-[#64748B]">
                  <GitBranch className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Stage advancement is disabled</p>
                  <p className="text-sm mt-1">Enable above to configure automatic stage progression</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[#2D3B5F] p-4 bg-[#0A0F2C]">
          {showDeleteConfirm ? (
            <div className="flex items-center justify-between">
              <p className="text-red-400 text-sm">Delete this template? This cannot be undone.</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 text-[#64748B] hover:text-white transition-colors"
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {deleting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              {onDelete && (
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="px-4 py-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              )}
              <div className="flex gap-3 ml-auto">
                <button
                  onClick={handleClose}
                  className="px-4 py-2 text-[#64748B] hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving || !isDirty}
                  className="px-6 py-2 bg-[#0EA5E9] hover:bg-[#0EA5E9]/80 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
