'use client'

import { useState, useEffect } from 'react'
import {
  Plus, Edit2, Trash2, Save, X, Loader2, Check, ChevronDown, Search,
  Clock, Zap, Webhook, Mail, CheckSquare, ArrowRight, GitBranch, List,
  GripVertical, FileText, RefreshCw, CheckCircle, AlertCircle, History, Filter, Play, Copy, Calendar
} from 'lucide-react'
import AutomationLogs from './AutomationLogs'
import AutomationVersionHistory from './AutomationVersionHistory'

// ============================================================
// TYPES
// ============================================================

interface Action {
  type: string
  order: number
  template_key?: string
  title?: string
  assignee?: string
  due_days?: number
  severity?: string
  auto_complete_trigger?: string
  completion_trigger?: string
  to_stage?: string
  delay_hours?: number
  delay_minutes?: number
  delay_days?: number
  calendly_slug?: string
}

interface Automation {
  id: string
  name: string
  description: string | null
  workflow: string
  trigger_type: string
  trigger_config: Record<string, any>
  conditions: any[]
  actions: Action[]
  sort_order: number
  is_active: boolean
  run_count: number
  last_run_at: string | null
  last_error: string | null
  stats?: { total: number; success: number; failed: number }
  current_version?: number
}

// ============================================================
// CONSTANTS
// ============================================================

const WORKFLOWS = [
  { id: 'location_partner', name: 'Location Partner', color: 'bg-blue-500' },
  { id: 'referral_partner', name: 'Referral Partner', color: 'bg-green-500' },
  { id: 'channel_partner', name: 'Channel Partner', color: 'bg-purple-500' },
  { id: 'relationship_partner', name: 'Relationship Partner', color: 'bg-teal-500' },
  { id: 'contractor', name: 'Contractor', color: 'bg-orange-500' },
  { id: 'employee', name: 'Employee', color: 'bg-yellow-500' },
  { id: 'scheduled', name: 'Scheduled', color: 'bg-gray-500' },
  { id: 'system', name: 'System', color: 'bg-red-500' },
]

const TRIGGER_TYPES = [
  { value: 'manual', label: 'Manual', icon: Zap },
  { value: 'form_submitted', label: 'Form Submit', icon: FileText },
  { value: 'stage_change', label: 'Stage Change', icon: ArrowRight },
  { value: 'webhook', label: 'Webhook', icon: Webhook },
  { value: 'schedule', label: 'Schedule', icon: Clock },
]

const ACTION_TYPES = [
  { value: 'send_notification', label: 'Send Notification', icon: Mail, color: 'text-blue-400' },
  { value: 'send_calendly', label: 'Send Calendly', icon: Calendar, color: 'text-cyan-400' },
  { value: 'create_task', label: 'Create Task', icon: CheckSquare, color: 'text-green-400' },
  { value: 'complete_task', label: 'Complete Task', icon: CheckCircle, color: 'text-emerald-400' },
  { value: 'advance_stage', label: 'Advance Stage', icon: ArrowRight, color: 'text-purple-400' },
  { value: 'delay', label: 'Delay', icon: Clock, color: 'text-gray-400' },
]

const DEFAULT_TEMPLATES = [
  'INVITE_SENT', 'APPLICATION_RECEIVED', 'APPLICATION_APPROVED', 'AGREEMENT_SENT',
  'AGREEMENT_SIGNED', 'PORTAL_INVITE_SENT', 'PAYMENT_SETUP_INVITE', 'DISCOVERY_SCHEDULED',
  'INSTALL_COMPLETE', 'WELCOME', 'MONTHLY_SUMMARY', 'COMMISSION_CALCULATED', 'PAYMENT_PROCESSED',
  'RP_APPLICATION_RECEIVED', 'RP_APPLICATION_APPROVED', 'RP_AGREEMENT_SIGNED', 'RP_PORTAL_INVITE'
]

const DEFAULT_STAGES = [
  'lead', 'invited', 'applied', 'approved', 'discovery_scheduled', 'discovery_completed',
  'agreement_sent', 'agreement_signed', 'install_scheduled', 'install_complete', 'active', 'paused', 'churned'
]

const COMPLETION_TRIGGERS = [
  'APPLICATION_RECEIVED', 'STAGE_APPROVED', 'CALENDLY_BOOKED', 'DISCOVERY_COMPLETED',
  'DOCUMENT_SENT', 'DOCUMENT_SIGNED', 'INSTALL_SCHEDULED', 'INSTALL_COMPLETE',
  'PAYMENT_SETUP_COMPLETE', 'MANUAL'
]

const WEBHOOK_SOURCES = ['docuseal', 'calendly', 'trolley', 'stripe', 'clerk', 'internal']

const DEFAULT_VARIABLES: Record<string, string[]> = {
  'Common': [
    '{{first_name}}', '{{last_name}}', '{{contact_name}}', '{{email}}',
    '{{phone}}', '{{company_name}}', '{{partner_id}}'
  ],
  'Location Partner': [
    '{{venue_name}}', '{{venue_address}}', '{{venue_city}}', '{{venue_state}}',
    '{{contact_title}}', '{{dba_name}}'
  ],
  'Pipeline': [
    '{{stage}}', '{{previous_stage}}', '{{pipeline_url}}'
  ],
  'Scheduling': [
    '{{calendly_link}}', '{{call_date}}', '{{call_time}}', '{{event_name}}'
  ],
  'Documents': [
    '{{document_type}}', '{{document_url}}', '{{signing_url}}'
  ],
  'System': [
    '{{portal_url}}', '{{current_date}}', '{{assigned_to}}'
  ]
}

const WEBHOOK_EVENTS: Record<string, string[]> = {
  docuseal: ['form.completed', 'form.started', 'form.viewed'],
  calendly: ['invitee.created', 'invitee.canceled'],
  trolley: ['recipient.active', 'payment.processed', 'payment.failed'],
  stripe: ['payment_intent.succeeded', 'invoice.paid'],
  clerk: ['user.created', 'user.updated'],
  internal: ['commission_calculated', 'stage_changed']
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function AutomationsSettings() {
  const [automations, setAutomations] = useState<Automation[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [view, setView] = useState<'list' | 'flowchart'>('flowchart')
  const [showLogs, setShowLogs] = useState(false)
  const [search, setSearch] = useState('')
  const [filterWorkflow, setFilterWorkflow] = useState('all')
  const [editingAutomation, setEditingAutomation] = useState<Automation | null>(null)

  // Test run state
  const [testingAutomation, setTestingAutomation] = useState<Automation | null>(null)
  const [testPartnerSearch, setTestPartnerSearch] = useState('')
  const [testPartners, setTestPartners] = useState<any[]>([])
  const [selectedTestPartner, setSelectedTestPartner] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<any>(null)
  const [testRunning, setTestRunning] = useState(false)
  const [availableForms, setAvailableForms] = useState<{slug: string, name: string, form_type: string}[]>([])
  const [pipelineStages, setPipelineStages] = useState<Record<string, string[]>>({})
  const [notificationTemplates, setNotificationTemplates] = useState<{key: string, name: string, category: string, variables?: string[]}[]>([])
  const [calendlyLinks, setCalendlyLinks] = useState<{slug: string, name: string, url: string}[]>([])
  const [availableVariables, setAvailableVariables] = useState<Record<string, string[]>>(DEFAULT_VARIABLES)

  // Load forms for dropdown
  useEffect(() => {
    async function loadForms() {
      try {
        const res = await fetch('/api/forms')
        if (res.ok) {
          const data = await res.json()
          setAvailableForms((data.forms || []).map((f: any) => ({
            slug: f.slug,
            name: f.name,
            form_type: f.form_type || ''
          })))
        }
      } catch (err) {
        console.error('Failed to load forms:', err)
      }
    }
    loadForms()
  }, [])

  // Load pipeline stages from DB
  useEffect(() => {
    async function loadPipelineStages() {
      try {
        const res = await fetch('/api/admin/settings/pipeline-stages')
        if (res.ok) {
          const data = await res.json()
          const grouped: Record<string, string[]> = {}
          for (const stage of (data.stages || [])) {
            const pt = stage.partner_type || 'default'
            if (!grouped[pt]) grouped[pt] = []
            grouped[pt].push(stage.slug)
          }
          setPipelineStages(grouped)
        }
      } catch (err) {
        console.error('Failed to load pipeline stages:', err)
      }
    }
    loadPipelineStages()
  }, [])

  // Load notification templates from DB
  useEffect(() => {
    async function loadTemplates() {
      try {
        const res = await fetch('/api/admin/settings/notification-templates?enabled=true')
        if (res.ok) {
          const data = await res.json()
          const templates = (data.templates || []).map((t: any) => ({
            key: t.notification_key,
            name: t.name,
            category: t.category,
            variables: t.variables || []
          }))
          setNotificationTemplates(templates)

          // Merge DB template variables into available variables
          const dbVars = new Set<string>()
          for (const t of templates) {
            for (const v of (t.variables || [])) {
              dbVars.add(v.startsWith('{{') ? v : `{{${v}}}`)
            }
          }
          if (dbVars.size > 0) {
            const defaultVarSet = new Set(Object.values(DEFAULT_VARIABLES).flat())
            const extraVars = [...dbVars].filter(v => !defaultVarSet.has(v))
            if (extraVars.length > 0) {
              setAvailableVariables(prev => ({
                ...prev,
                'From Templates': extraVars.sort()
              }))
            }
          }
        }
      } catch (err) {
        console.error('Failed to load notification templates:', err)
      }
    }
    loadTemplates()
  }, [])

  // Load Calendly links from DB
  useEffect(() => {
    async function loadCalendlyLinks() {
      try {
        const res = await fetch('/api/admin/settings/calendly-links')
        if (res.ok) {
          const data = await res.json()
          setCalendlyLinks((data.links || [])
            .filter((l: any) => l.active)
            .map((l: any) => ({
              slug: l.slug,
              name: l.name,
              url: l.url
            }))
          )
        }
      } catch (err) {
        console.error('Failed to load Calendly links:', err)
      }
    }
    loadCalendlyLinks()
  }, [])

  // Load automations on mount
  useEffect(() => {
    loadAutomations()
  }, [])

  const loadAutomations = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/automations?include_inactive=true')
      const data = await res.json()
      setAutomations(data.automations || [])
    } catch (err) {
      console.error('Failed to load automations:', err)
    } finally {
      setLoading(false)
    }
  }

  const saveAutomation = async (automation: Partial<Automation>) => {
    setSaving(true)
    try {
      const method = automation.id ? 'PUT' : 'POST'
      const res = await fetch('/api/admin/automations', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(automation)
      })
      if (res.ok) {
        await loadAutomations()
        setEditingAutomation(null)
      }
    } catch (err) {
      console.error('Failed to save automation:', err)
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (automation: Automation) => {
    await saveAutomation({ id: automation.id, is_active: !automation.is_active })
  }

  const deleteAutomation = async (id: string) => {
    if (!confirm('Delete this automation? This cannot be undone.')) return
    try {
      await fetch(`/api/admin/automations?id=${id}`, { method: 'DELETE' })
      await loadAutomations()
    } catch (err) {
      console.error('Failed to delete automation:', err)
    }
  }

  const duplicateAutomation = async (automation: Automation) => {
    try {
      const duplicate = {
        name: `${automation.name} (Copy)`,
        description: automation.description,
        workflow: automation.workflow,
        trigger_type: automation.trigger_type,
        trigger_config: automation.trigger_config,
        conditions: automation.conditions,
        actions: automation.actions,
        sort_order: automation.sort_order + 1,
        is_active: false,
      }
      const res = await fetch('/api/admin/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(duplicate)
      })
      if (res.ok) {
        const data = await res.json()
        await loadAutomations()
        if (data.automation) setEditingAutomation(data.automation)
      }
    } catch (err) {
      console.error('Failed to duplicate:', err)
    }
  }

  const createNewAutomation = () => {
    setEditingAutomation({
      id: '',
      name: '',
      description: null,
      workflow: 'location_partner',
      trigger_type: 'manual',
      trigger_config: {},
      conditions: [],
      actions: [],
      sort_order: 0,
      is_active: true,
      run_count: 0,
      last_run_at: null,
      last_error: null
    })
  }

  // Test run functions
  const runTestAutomation = async () => {
    if (!testingAutomation) return
    setTestRunning(true)
    setTestResult(null)

    try {
      const res = await fetch('/api/admin/automations/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          automationId: testingAutomation.id,
          partnerId: selectedTestPartner || null,
          partnerType: testingAutomation.workflow,
        }),
      })
      const data = await res.json()
      setTestResult(data)
    } catch (err) {
      console.error('Test run failed:', err)
      setTestResult({ error: 'Test run failed' })
    } finally {
      setTestRunning(false)
    }
  }

  const searchTestPartners = async (query: string) => {
    if (!testingAutomation || query.length < 2) {
      setTestPartners([])
      return
    }

    const partnerTableMap: Record<string, string> = {
      location_partner: 'location_partners',
      referral_partner: 'referral_partners',
      channel_partner: 'channel_partners',
      relationship_partner: 'relationship_partners',
      contractor: 'contractors',
      employee: 'employees',
    }

    const table = partnerTableMap[testingAutomation.workflow]
    if (!table) return

    try {
      const res = await fetch(`/api/admin/partners/search?table=${table}&q=${encodeURIComponent(query)}&limit=5`)
      const data = await res.json()
      setTestPartners(data.partners || [])
    } catch {
      setTestPartners([])
    }
  }

  const openTestModal = (automation: Automation) => {
    setTestingAutomation(automation)
    setTestPartnerSearch('')
    setTestPartners([])
    setSelectedTestPartner(null)
    setTestResult(null)
  }

  const closeTestModal = () => {
    setTestingAutomation(null)
    setTestResult(null)
    setSelectedTestPartner(null)
    setTestPartnerSearch('')
    setTestPartners([])
  }

  // Filter automations
  const filteredAutomations = automations.filter(a => {
    if (search && !a.name.toLowerCase().includes(search.toLowerCase())) return false
    if (filterWorkflow !== 'all' && a.workflow !== filterWorkflow) return false
    return true
  })

  // Group by workflow
  const groupedAutomations = WORKFLOWS.reduce((acc, wf) => {
    acc[wf.id] = filteredAutomations.filter(a => a.workflow === wf.id)
    return acc
  }, {} as Record<string, Automation[]>)

  // Stats
  const totalAutomations = automations.length
  const activeAutomations = automations.filter(a => a.is_active).length
  const total30dRuns = automations.reduce((sum, a) => sum + (a.stats?.total || 0), 0)
  const total30dFailures = automations.reduce((sum, a) => sum + (a.stats?.failed || 0), 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">
            {showLogs ? 'Automation Logs' : 'Automations'}
          </h2>
          <p className="text-[#94A3B8] text-sm mt-1">
            {showLogs ? 'View automation execution history' : 'Configure workflow triggers and actions'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLogs(!showLogs)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
              showLogs
                ? 'bg-purple-500/20 border-purple-500/40 text-purple-400'
                : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:bg-[#2D3B5F]'
            }`}
          >
            <History className="w-4 h-4" />
            {showLogs ? 'Back to Automations' : 'View Logs'}
          </button>
          {!showLogs && (
            <button
              onClick={createNewAutomation}
              className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Automation
            </button>
          )}
        </div>
      </div>

      {/* Content: Either Logs or Automations */}
      {showLogs ? (
        <AutomationLogs />
      ) : (
        <>
          {/* Toolbar */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
              <input
                type="text"
                placeholder="Search automations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>

            <select
              value={filterWorkflow}
              onChange={(e) => setFilterWorkflow(e.target.value)}
              className="px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
            >
              <option value="all">All Workflows</option>
              {WORKFLOWS.map(wf => (
                <option key={wf.id} value={wf.id}>{wf.name}</option>
              ))}
            </select>

            <div className="flex items-center bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg overflow-hidden">
              <button
                onClick={() => setView('flowchart')}
                className={`p-2 ${view === 'flowchart' ? 'bg-[#0EA5E9] text-white' : 'text-[#64748B] hover:text-white'}`}
              >
                <GitBranch className="w-4 h-4" />
              </button>
              <button
                onClick={() => setView('list')}
                className={`p-2 ${view === 'list' ? 'bg-[#0EA5E9] text-white' : 'text-[#64748B] hover:text-white'}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={loadAutomations}
              disabled={loading}
              className="p-2 text-[#64748B] hover:text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Main Content */}
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
            </div>
          ) : view === 'flowchart' ? (
            <FlowchartView
              groupedAutomations={groupedAutomations}
              onEdit={setEditingAutomation}
              onToggle={toggleActive}
              onTest={openTestModal}
              onDuplicate={duplicateAutomation}
            />
          ) : (
            <ListView
              groupedAutomations={groupedAutomations}
              onEdit={setEditingAutomation}
              onToggle={toggleActive}
              onDelete={deleteAutomation}
              onTest={openTestModal}
              onDuplicate={duplicateAutomation}
            />
          )}

          {/* Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Total Automations" value={totalAutomations} />
            <StatCard label="Active" value={activeAutomations} color="text-[#10F981]" />
            <StatCard label="30-Day Runs" value={total30dRuns} color="text-[#0EA5E9]" />
            <StatCard label="30-Day Failures" value={total30dFailures} color={total30dFailures > 0 ? 'text-red-400' : 'text-[#94A3B8]'} />
          </div>

          {/* Editor Modal */}
          {editingAutomation && (
            <EditorModal
              automation={editingAutomation}
              availableForms={availableForms}
              pipelineStages={pipelineStages}
              notificationTemplates={notificationTemplates}
              calendlyLinks={calendlyLinks}
              availableVariables={availableVariables}
              onSave={saveAutomation}
              onClose={() => setEditingAutomation(null)}
              onRestore={() => {
                loadAutomations()
                setEditingAutomation(null)
              }}
              saving={saving}
            />
          )}

          {/* Test Run Modal */}
          {testingAutomation && (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
              <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl w-full max-w-2xl max-h-[80vh] overflow-y-auto">
                <div className="p-6 border-b border-[#2D3B5F]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-white">Test Run: {testingAutomation.name}</h3>
                    <button onClick={closeTestModal} className="text-[#64748B] hover:text-white">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-sm text-[#64748B] mt-1">Simulate this automation without sending real notifications or making changes</p>
                </div>

                <div className="p-6 space-y-4">
                  {/* Partner Search */}
                  <div>
                    <label className="text-sm text-[#94A3B8] mb-1 block">Test with a specific partner (optional)</label>
                    <input
                      type="text"
                      placeholder="Search by name or company..."
                      value={testPartnerSearch}
                      onChange={(e) => { setTestPartnerSearch(e.target.value); searchTestPartners(e.target.value) }}
                      className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
                    />
                    {testPartners.length > 0 && (
                      <div className="mt-1 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg overflow-hidden">
                        {testPartners.map((p: any) => (
                          <button
                            key={p.id}
                            onClick={() => { setSelectedTestPartner(p.id); setTestPartnerSearch(p.company_name || p.contact_name || p.full_name); setTestPartners([]) }}
                            className="w-full text-left px-3 py-2 text-sm text-white hover:bg-[#2D3B5F]/50"
                          >
                            {p.company_name || p.contact_name || p.contact_full_name || p.full_name}
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-[#64748B] mt-1">Leave empty to use dummy test data</p>
                  </div>

                  {/* Run Button */}
                  <button
                    onClick={runTestAutomation}
                    disabled={testRunning}
                    className="w-full py-3 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/90 disabled:opacity-50 font-medium flex items-center justify-center gap-2"
                  >
                    {testRunning ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Running simulation...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        Run Test
                      </>
                    )}
                  </button>

                  {/* Results */}
                  {testResult && !testResult.error && (
                    <div className="space-y-4">
                      {/* Partner info */}
                      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-3">
                        <h4 className="text-xs font-medium text-[#64748B] uppercase mb-1">Test Partner</h4>
                        <p className="text-white text-sm">{testResult.partner?.name} (Stage: {testResult.partner?.stage})</p>
                      </div>

                      {/* Conditions */}
                      {testResult.conditions?.total > 0 && (
                        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-3">
                          <h4 className="text-xs font-medium text-[#64748B] uppercase mb-2">
                            Conditions ({testResult.conditions.allMet ? (
                              <span className="text-emerald-400">All Met</span>
                            ) : (
                              <span className="text-red-400">Not Met</span>
                            )})
                          </h4>
                          <div className="space-y-1">
                            {testResult.conditions.results.map((c: any, i: number) => (
                              <div key={i} className={`flex items-center gap-2 text-xs ${c.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                                <span>{c.passed ? '✓' : '✗'}</span>
                                <span>{c.field} {c.operator} &quot;{c.expected}&quot;</span>
                                <span className="text-[#64748B]">→ actual: &quot;{c.actual}&quot;</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-3">
                        <h4 className="text-xs font-medium text-[#64748B] uppercase mb-2">
                          Actions ({testResult.actions.wouldExecute ? (
                            <span className="text-emerald-400">Would Execute</span>
                          ) : (
                            <span className="text-red-400">Would NOT Execute</span>
                          )})
                        </h4>
                        <div className="space-y-2">
                          {testResult.actions.details.map((a: any, i: number) => (
                            <div key={i} className={`text-sm p-2 rounded ${a.wouldExecute ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
                              <span className="font-medium">{i + 1}. {a.type}</span>
                              {a.details.template_key && <span className="text-[#94A3B8] ml-2">→ {a.details.template_key}</span>}
                              {a.details.to_stage && <span className="text-[#94A3B8] ml-2">→ stage: {a.details.to_stage}</span>}
                              {a.details.title && <span className="text-[#94A3B8] ml-2">→ &quot;{a.details.title}&quot;</span>}
                              {a.details.completion_trigger && <span className="text-[#94A3B8] ml-2">→ {a.details.completion_trigger}</span>}
                              {(a.details.delay_hours || a.details.delay_minutes || a.details.delay_days) && (
                                <span className="text-yellow-400 ml-2">
                                  (delayed {a.details.delay_days ? `${a.details.delay_days}d` : a.details.delay_hours ? `${a.details.delay_hours}h` : `${a.details.delay_minutes}m`})
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {testResult?.error && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">
                      {testResult.error}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ============================================================
// STAT CARD
// ============================================================

function StatCard({ label, value, color = 'text-white' }: { label: string; value: number; color?: string }) {
  return (
    <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-4">
      <p className="text-[#64748B] text-sm">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  )
}

// ============================================================
// FLOWCHART VIEW
// ============================================================

function FlowchartView({
  groupedAutomations,
  onEdit,
  onToggle,
  onTest,
  onDuplicate
}: {
  groupedAutomations: Record<string, Automation[]>
  onEdit: (a: Automation) => void
  onToggle: (a: Automation) => void
  onTest: (a: Automation) => void
  onDuplicate: (a: Automation) => void
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {WORKFLOWS.map(wf => {
        const items = groupedAutomations[wf.id] || []
        if (items.length === 0) return null

        return (
          <div key={wf.id} className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#2D3B5F]">
              <div className={`w-3 h-3 rounded-full ${wf.color}`} />
              <span className="text-white font-medium">{wf.name}</span>
              <span className="text-[#64748B] text-sm ml-auto">{items.length}</span>
            </div>

            {/* Nodes */}
            <div className="p-4 space-y-3">
              {items.map((automation, idx) => (
                <div key={automation.id}>
                  {/* Connector line */}
                  {idx > 0 && (
                    <div className="flex justify-center -mt-1 mb-2">
                      <div className="w-0.5 h-4 bg-[#2D3B5F]" />
                    </div>
                  )}

                  {/* Node */}
                  <div
                    className={`w-full p-3 rounded-lg border transition-all text-left ${
                      automation.is_active
                        ? 'bg-[#1A1F3A] border-[#2D3B5F] hover:border-[#0EA5E9]'
                        : 'bg-[#1A1F3A]/50 border-[#2D3B5F]/50 opacity-60'
                    }`}
                  >
                    {/* Header with trigger badge and action buttons */}
                    <div className="flex items-center justify-between">
                      <TriggerBadge type={automation.trigger_type} small />
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={(e) => { e.stopPropagation(); onDuplicate(automation) }}
                          className="p-1 text-[#64748B] hover:text-purple-400 hover:bg-purple-400/10 rounded"
                          title="Duplicate"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onTest(automation) }}
                          className="p-1 text-[#64748B] hover:text-[#0EA5E9] hover:bg-[#0EA5E9]/10 rounded"
                          title="Test Run"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Name - clickable to edit */}
                    <button
                      onClick={() => onEdit(automation)}
                      className="w-full text-left"
                    >
                      <p className="text-white text-sm font-medium mt-2 truncate hover:text-[#0EA5E9]">
                        {automation.name}
                      </p>
                    </button>

                    {/* Action icons */}
                    <div className="flex items-center gap-1 mt-2">
                      {automation.actions.slice(0, 3).map((action, i) => {
                        const actionType = ACTION_TYPES.find(t => t.value === action.type)
                        if (!actionType) return null
                        const Icon = actionType.icon
                        return (
                          <div
                            key={i}
                            className={`w-5 h-5 rounded flex items-center justify-center bg-[#0F1629] ${actionType.color}`}
                          >
                            <Icon className="w-3 h-3" />
                          </div>
                        )
                      })}
                      {automation.actions.length > 3 && (
                        <span className="text-[#64748B] text-xs">+{automation.actions.length - 3}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ============================================================
// LIST VIEW
// ============================================================

function ListView({
  groupedAutomations,
  onEdit,
  onToggle,
  onDelete,
  onTest,
  onDuplicate
}: {
  groupedAutomations: Record<string, Automation[]>
  onEdit: (a: Automation) => void
  onToggle: (a: Automation) => void
  onDelete: (id: string) => void
  onTest: (a: Automation) => void
  onDuplicate: (a: Automation) => void
}) {
  return (
    <div className="space-y-6">
      {WORKFLOWS.map(wf => {
        const items = groupedAutomations[wf.id] || []
        if (items.length === 0) return null

        return (
          <div key={wf.id} className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#2D3B5F]">
              <div className={`w-3 h-3 rounded-full ${wf.color}`} />
              <span className="text-white font-medium">{wf.name}</span>
            </div>

            {/* Rows */}
            <div className="divide-y divide-[#2D3B5F]">
              {items.map(automation => (
                <div
                  key={automation.id}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-[#1A1F3A]/50"
                >
                  {/* Toggle */}
                  <button
                    onClick={() => onToggle(automation)}
                    className={`w-10 h-6 rounded-full relative transition-colors ${
                      automation.is_active ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                    }`}
                  >
                    <div
                      className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                        automation.is_active ? 'left-5' : 'left-1'
                      }`}
                    />
                  </button>

                  {/* Name & Trigger */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-medium truncate">{automation.name}</span>
                      <TriggerBadge type={automation.trigger_type} small />
                    </div>
                    {automation.last_error && (
                      <p className="text-red-400 text-xs mt-1 truncate flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {automation.last_error}
                      </p>
                    )}
                  </div>

                  {/* Actions count */}
                  <div className="text-[#64748B] text-sm">
                    {automation.actions.length} action{automation.actions.length !== 1 ? 's' : ''}
                  </div>

                  {/* Stats */}
                  {automation.stats && automation.stats.total > 0 && (
                    <div className="text-xs text-[#64748B] hidden sm:block">
                      <span className="text-[#10F981]">{automation.stats.success}</span>
                      {' / '}
                      <span className={automation.stats.failed > 0 ? 'text-red-400' : ''}>
                        {automation.stats.failed}
                      </span>
                      {' runs'}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onTest(automation)}
                      className="p-2 text-[#64748B] hover:text-[#0EA5E9] transition-colors"
                      title="Test Run"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDuplicate(automation)}
                      className="p-2 text-[#64748B] hover:text-purple-400 transition-colors"
                      title="Duplicate"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onEdit(automation)}
                      className="p-2 text-[#64748B] hover:text-white transition-colors"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDelete(automation.id)}
                      className="p-2 text-[#64748B] hover:text-red-400 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ============================================================
// TRIGGER BADGE
// ============================================================

function TriggerBadge({ type, small = false }: { type: string; small?: boolean }) {
  const trigger = TRIGGER_TYPES.find(t => t.value === type)
  if (!trigger) return null
  const Icon = trigger.icon

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 bg-[#0EA5E9]/10 text-[#0EA5E9] rounded ${small ? 'text-xs' : 'text-sm'}`}>
      <Icon className={small ? 'w-3 h-3' : 'w-4 h-4'} />
      {trigger.label}
    </span>
  )
}

// ============================================================
// CONDITIONS EDITOR
// ============================================================

const CONDITION_FIELDS = [
  { value: 'stage', label: 'Pipeline Stage', type: 'text' },
  { value: 'pipeline_stage', label: 'Pipeline Stage (alt)', type: 'text' },
  { value: 'status', label: 'Status', type: 'text' },
  { value: 'state', label: 'State (location)', type: 'text' },
  { value: 'city', label: 'City', type: 'text' },
  { value: 'company_name', label: 'Company Name', type: 'text' },
  { value: 'partner_type', label: 'Partner Type', type: 'text' },
  { value: 'payment_setup_complete', label: 'Payment Setup Complete', type: 'boolean' },
  { value: 'trolley_status', label: 'Trolley Status', type: 'text' },
  { value: 'portal_invite_sent', label: 'Portal Invite Sent', type: 'boolean' },
  { value: 'created_at', label: 'Created Date', type: 'date' },
  { value: 'updated_at', label: 'Last Updated', type: 'date' },
  { value: 'last_activity_at', label: 'Last Activity', type: 'date' },
  { value: 'stage_entered_at', label: 'Stage Entered Date', type: 'date' },
  { value: 'square_footage', label: 'Square Footage', type: 'number' },
  { value: 'foot_traffic', label: 'Foot Traffic', type: 'number' },
]

const CONDITION_OPERATORS = [
  { value: 'equals', label: 'equals', types: ['text', 'number'] },
  { value: 'not_equals', label: 'does not equal', types: ['text', 'number'] },
  { value: 'contains', label: 'contains', types: ['text'] },
  { value: 'not_contains', label: 'does not contain', types: ['text'] },
  { value: 'starts_with', label: 'starts with', types: ['text'] },
  { value: 'in_list', label: 'is one of (comma-separated)', types: ['text'] },
  { value: 'not_in_list', label: 'is not one of', types: ['text'] },
  { value: 'is_empty', label: 'is empty', types: ['text', 'number', 'date'] },
  { value: 'is_not_empty', label: 'is not empty', types: ['text', 'number', 'date'] },
  { value: 'greater_than', label: 'greater than', types: ['number'] },
  { value: 'less_than', label: 'less than', types: ['number'] },
  { value: 'greater_or_equal', label: 'greater or equal', types: ['number'] },
  { value: 'less_or_equal', label: 'less or equal', types: ['number'] },
  { value: 'older_than_days', label: 'older than X days', types: ['date'] },
  { value: 'newer_than_days', label: 'newer than X days', types: ['date'] },
  { value: 'is_true', label: 'is true', types: ['boolean'] },
  { value: 'is_false', label: 'is false', types: ['boolean'] },
]

function ConditionsEditor({
  conditions,
  onChange,
}: {
  conditions: any[]
  onChange: (conditions: any[]) => void
}) {
  const addCondition = () => {
    onChange([...conditions, { field: 'stage', operator: 'equals', value: '' }])
  }

  const updateCondition = (index: number, updates: Partial<any>) => {
    const updated = [...conditions]
    updated[index] = { ...updated[index], ...updates }
    onChange(updated)
  }

  const removeCondition = (index: number) => {
    onChange(conditions.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-white font-medium">Conditions</h3>
          <p className="text-[#64748B] text-sm">All conditions must be met for the automation to fire (AND logic)</p>
        </div>
        <button
          onClick={addCondition}
          className="flex items-center gap-1 px-3 py-1.5 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg text-sm hover:bg-[#0EA5E9]/30"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Condition
        </button>
      </div>

      {conditions.length === 0 && (
        <div className="text-center py-8 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg">
          <Filter className="w-8 h-8 mx-auto mb-2 text-[#64748B] opacity-50" />
          <p className="text-[#64748B] text-sm">No conditions — automation will always fire when triggered</p>
        </div>
      )}

      {conditions.map((condition, index) => {
        const selectedField = CONDITION_FIELDS.find(f => f.value === condition.field)
        const fieldType = selectedField?.type || 'text'
        const availableOperators = CONDITION_OPERATORS.filter(op => op.types.includes(fieldType))
        const needsValue = !['is_empty', 'is_not_empty', 'is_true', 'is_false'].includes(condition.operator)

        return (
          <div key={index} className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-[#64748B] uppercase">
                {index === 0 ? 'Where' : 'And'}
              </span>
              <button
                onClick={() => removeCondition(index)}
                className="text-[#64748B] hover:text-red-400 p-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {/* Field selector */}
              <select
                value={condition.field}
                onChange={(e) => updateCondition(index, { field: e.target.value })}
                className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
              >
                {CONDITION_FIELDS.map(field => (
                  <option key={field.value} value={field.value}>{field.label}</option>
                ))}
              </select>

              {/* Operator selector */}
              <select
                value={condition.operator}
                onChange={(e) => updateCondition(index, { operator: e.target.value })}
                className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
              >
                {availableOperators.map(op => (
                  <option key={op.value} value={op.value}>{op.label}</option>
                ))}
              </select>

              {/* Value input */}
              {needsValue && (
                <input
                  type={fieldType === 'number' ? 'number' : 'text'}
                  value={condition.value || ''}
                  onChange={(e) => updateCondition(index, { value: e.target.value })}
                  placeholder={condition.operator === 'in_list' ? 'value1, value2, value3' : 'Value'}
                  className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white text-sm placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
                />
              )}
            </div>

            {/* Helper text for certain operators */}
            {condition.operator === 'in_list' && (
              <p className="text-xs text-[#64748B] mt-2">Enter comma-separated values: active, trial_active, contract_signed</p>
            )}
            {condition.operator === 'older_than_days' && (
              <p className="text-xs text-[#64748B] mt-2">Enter number of days. Partners with this date older than X days will match.</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ============================================================
// EDITOR MODAL
// ============================================================

function EditorModal({
  automation,
  availableForms,
  pipelineStages,
  notificationTemplates,
  calendlyLinks,
  availableVariables,
  onSave,
  onClose,
  onRestore,
  saving
}: {
  automation: Automation
  availableForms: {slug: string, name: string, form_type: string}[]
  pipelineStages: Record<string, string[]>
  notificationTemplates: {key: string, name: string, category: string}[]
  calendlyLinks: {slug: string, name: string, url: string}[]
  availableVariables: Record<string, string[]>
  onSave: (a: Partial<Automation>) => void
  onClose: () => void
  onRestore: () => void
  saving: boolean
}) {
  const [tab, setTab] = useState<'trigger' | 'conditions' | 'actions' | 'history'>('trigger')
  const [form, setForm] = useState({
    ...automation,
    trigger_config: { ...automation.trigger_config },
    conditions: [...(automation.conditions || [])],
    actions: [...automation.actions]
  })

  const updateForm = (updates: Partial<typeof form>) => {
    setForm(prev => ({ ...prev, ...updates }))
  }

  const updateTriggerConfig = (key: string, value: any) => {
    setForm(prev => ({
      ...prev,
      trigger_config: { ...prev.trigger_config, [key]: value }
    }))
  }

  const addAction = (type: string) => {
    const newAction: Action = {
      type,
      order: form.actions.length + 1
    }
    setForm(prev => ({ ...prev, actions: [...prev.actions, newAction] }))
  }

  const updateAction = (index: number, updates: Partial<Action>) => {
    setForm(prev => ({
      ...prev,
      actions: prev.actions.map((a, i) => i === index ? { ...a, ...updates } : a)
    }))
  }

  const removeAction = (index: number) => {
    setForm(prev => ({
      ...prev,
      actions: prev.actions.filter((_, i) => i !== index).map((a, i) => ({ ...a, order: i + 1 }))
    }))
  }

  const handleSave = () => {
    onSave(form)
  }

  const isNew = !automation.id

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2D3B5F]">
          <h3 className="text-lg font-semibold text-white">
            {isNew ? 'New Automation' : 'Edit Automation'}
          </h3>
          <button onClick={onClose} className="text-[#64748B] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#2D3B5F]">
          <button
            onClick={() => setTab('trigger')}
            className={`px-6 py-3 text-sm font-medium transition-colors ${
              tab === 'trigger'
                ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9]'
                : 'text-[#64748B] hover:text-white'
            }`}
          >
            Trigger
          </button>
          <button
            onClick={() => setTab('conditions')}
            className={`flex items-center gap-1.5 px-6 py-3 text-sm font-medium transition-colors ${
              tab === 'conditions'
                ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9]'
                : 'text-[#64748B] hover:text-white'
            }`}
          >
            <Filter className="w-4 h-4" />
            Conditions ({form.conditions?.length || 0})
          </button>
          <button
            onClick={() => setTab('actions')}
            className={`px-6 py-3 text-sm font-medium transition-colors ${
              tab === 'actions'
                ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9]'
                : 'text-[#64748B] hover:text-white'
            }`}
          >
            Actions ({form.actions.length})
          </button>
          {!isNew && (
            <button
              onClick={() => setTab('history')}
              className={`flex items-center gap-1.5 px-6 py-3 text-sm font-medium transition-colors ${
                tab === 'history'
                  ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9]'
                  : 'text-[#64748B] hover:text-white'
              }`}
            >
              <History className="w-4 h-4" />
              History
            </button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'trigger' && (
            <TriggerTab form={form} updateForm={updateForm} updateTriggerConfig={updateTriggerConfig} availableForms={availableForms} stages={pipelineStages[form.workflow] || DEFAULT_STAGES} />
          )}
          {tab === 'conditions' && (
            <ConditionsEditor
              conditions={form.conditions || []}
              onChange={(conditions) => setForm(prev => ({ ...prev, conditions }))}
            />
          )}
          {tab === 'actions' && (
            <ActionsTab
              actions={form.actions}
              addAction={addAction}
              updateAction={updateAction}
              removeAction={removeAction}
              stages={pipelineStages[form.workflow] || DEFAULT_STAGES}
              notificationTemplates={notificationTemplates}
              calendlyLinks={calendlyLinks}
              availableVariables={availableVariables}
            />
          )}
          {tab === 'history' && automation.id && (
            <AutomationVersionHistory
              automationId={automation.id}
              currentVersion={automation.current_version || 1}
              onRestore={onRestore}
            />
          )}
          {tab === 'history' && !automation.id && (
            <div className="text-center py-8 text-[#64748B]">
              <History className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>Version history available after saving</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#2D3B5F]">
          <button
            onClick={onClose}
            className="px-4 py-2 text-[#94A3B8] hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !form.name}
            className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/90 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// TRIGGER TAB
// ============================================================

function TriggerTab({
  form,
  updateForm,
  updateTriggerConfig,
  availableForms,
  stages
}: {
  form: any
  updateForm: (updates: any) => void
  updateTriggerConfig: (key: string, value: any) => void
  availableForms: {slug: string, name: string, form_type: string}[]
  stages: string[]
}) {
  return (
    <div className="space-y-6">
      {/* Name */}
      <div>
        <label className="block text-sm font-medium text-[#94A3B8] mb-2">Name *</label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => updateForm({ name: e.target.value })}
          className="w-full px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
          placeholder="Automation name..."
        />
      </div>

      {/* Workflow */}
      <div>
        <label className="block text-sm font-medium text-[#94A3B8] mb-2">Workflow</label>
        <select
          value={form.workflow}
          onChange={(e) => updateForm({ workflow: e.target.value })}
          className="w-full px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
        >
          {WORKFLOWS.map(wf => (
            <option key={wf.id} value={wf.id}>{wf.name}</option>
          ))}
        </select>
      </div>

      {/* Trigger Type */}
      <div>
        <label className="block text-sm font-medium text-[#94A3B8] mb-2">Trigger Type</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {TRIGGER_TYPES.map(trigger => {
            const Icon = trigger.icon
            const isSelected = form.trigger_type === trigger.value
            return (
              <button
                key={trigger.value}
                onClick={() => updateForm({ trigger_type: trigger.value, trigger_config: {} })}
                className={`flex items-center gap-2 p-3 rounded-lg border transition-colors ${
                  isSelected
                    ? 'border-[#0EA5E9] bg-[#0EA5E9]/10 text-[#0EA5E9]'
                    : 'border-[#2D3B5F] bg-[#1A1F3A] text-[#94A3B8] hover:border-[#0EA5E9]/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-sm">{trigger.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Trigger Config */}
      {form.trigger_type === 'webhook' && (
        <div className="space-y-4 p-4 bg-[#1A1F3A] rounded-lg border border-[#2D3B5F]">
          <div>
            <label className="block text-sm font-medium text-[#94A3B8] mb-2">Source</label>
            <select
              value={form.trigger_config.source || ''}
              onChange={(e) => updateTriggerConfig('source', e.target.value)}
              className="w-full px-4 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
            >
              <option value="">Select source...</option>
              {WEBHOOK_SOURCES.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          {form.trigger_config.source && (
            <div>
              <label className="block text-sm font-medium text-[#94A3B8] mb-2">Event</label>
              <select
                value={form.trigger_config.event || ''}
                onChange={(e) => updateTriggerConfig('event', e.target.value)}
                className="w-full px-4 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                <option value="">Select event...</option>
                {(WEBHOOK_EVENTS[form.trigger_config.source] || []).map(e => (
                  <option key={e} value={e}>{e}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {form.trigger_type === 'stage_change' && (
        <div className="p-4 bg-[#1A1F3A] rounded-lg border border-[#2D3B5F]">
          <label className="block text-sm font-medium text-[#94A3B8] mb-2">To Stage</label>
          <select
            value={form.trigger_config.to_stage || ''}
            onChange={(e) => updateTriggerConfig('to_stage', e.target.value)}
            className="w-full px-4 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="">Select stage...</option>
            {stages.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      )}

      {form.trigger_type === 'form_submitted' && (
        <div className="p-4 bg-[#1A1F3A] rounded-lg border border-[#2D3B5F]">
          <label className="block text-sm font-medium text-[#94A3B8] mb-2">Form</label>
          <select
            value={form.trigger_config.form_id || ''}
            onChange={(e) => updateTriggerConfig('form_id', e.target.value)}
            className="w-full px-4 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="">Select form...</option>
            {availableForms.map(f => (
              <option key={f.slug} value={f.slug}>
                {f.name}{f.form_type ? ` (${f.form_type.replace(/_/g, ' ')})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {form.trigger_type === 'manual' && (
        <div className="p-4 bg-[#1A1F3A] rounded-lg border border-[#2D3B5F]">
          <label className="block text-sm font-medium text-[#94A3B8] mb-2">Action Key</label>
          <input
            type="text"
            value={form.trigger_config.action || ''}
            onChange={(e) => updateTriggerConfig('action', e.target.value)}
            className="w-full px-4 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
            placeholder="send_invite, approve, etc..."
          />
        </div>
      )}
    </div>
  )
}

// ============================================================
// ACTIONS TAB
// ============================================================

function ActionsTab({
  actions,
  addAction,
  updateAction,
  removeAction,
  stages,
  notificationTemplates,
  calendlyLinks,
  availableVariables
}: {
  actions: Action[]
  addAction: (type: string) => void
  updateAction: (index: number, updates: Partial<Action>) => void
  removeAction: (index: number) => void
  stages: string[]
  notificationTemplates: {key: string, name: string, category: string}[]
  calendlyLinks: {slug: string, name: string, url: string}[]
  availableVariables: Record<string, string[]>
}) {
  return (
    <div className="space-y-4">
      {/* Action List */}
      {actions.length === 0 ? (
        <div className="text-center py-8 text-[#64748B]">
          No actions yet. Add one below.
        </div>
      ) : (
        <div className="space-y-3">
          {actions.map((action, index) => (
            <ActionRow
              key={index}
              action={action}
              index={index}
              onUpdate={(updates) => updateAction(index, updates)}
              onRemove={() => removeAction(index)}
              stages={stages}
              notificationTemplates={notificationTemplates}
              calendlyLinks={calendlyLinks}
            />
          ))}
        </div>
      )}

      {/* Add Action Buttons */}
      <div className="border-t border-[#2D3B5F] pt-4">
        <p className="text-sm text-[#64748B] mb-3">Add Action:</p>
        <div className="flex flex-wrap gap-2">
          {ACTION_TYPES.map(actionType => {
            const Icon = actionType.icon
            return (
              <button
                key={actionType.value}
                onClick={() => addAction(actionType.value)}
                className="flex items-center gap-2 px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-[#94A3B8] hover:text-white hover:border-[#0EA5E9]/50 transition-colors"
              >
                <Icon className={`w-4 h-4 ${actionType.color}`} />
                <span className="text-sm">{actionType.label}</span>
              </button>
            )
          })}
        </div>

        {/* Available Variables Reference */}
        <details className="mt-4 p-3 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg">
          <summary className="text-sm text-[#0EA5E9] cursor-pointer font-medium flex items-center gap-2">
            <span>Available Variables</span>
            <span className="text-[#64748B] text-xs">(click to expand)</span>
          </summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {Object.entries(availableVariables).map(([category, vars]) => (
              <div key={category}>
                <p className="text-xs font-medium text-[#94A3B8] mb-1">{category}</p>
                <div className="flex flex-wrap gap-1">
                  {vars.map(v => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => navigator.clipboard.writeText(v)}
                      className="text-xs px-2 py-0.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded text-[#64748B] hover:text-white hover:border-[#0EA5E9] transition-colors cursor-pointer"
                      title={`Click to copy ${v}`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-[#64748B] mt-2">Click any variable to copy it to clipboard.</p>
        </details>
      </div>
    </div>
  )
}

// ============================================================
// ACTION ROW
// ============================================================

function ActionRow({
  action,
  index,
  onUpdate,
  onRemove,
  stages,
  notificationTemplates,
  calendlyLinks
}: {
  action: Action
  index: number
  onUpdate: (updates: Partial<Action>) => void
  onRemove: () => void
  stages: string[]
  notificationTemplates: {key: string, name: string, category: string}[]
  calendlyLinks: {slug: string, name: string, url: string}[]
}) {
  const actionType = ACTION_TYPES.find(t => t.value === action.type)
  const Icon = actionType?.icon || Zap

  return (
    <div className="flex items-start gap-3 p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
      {/* Drag Handle */}
      <div className="text-[#64748B] cursor-move pt-1">
        <GripVertical className="w-4 h-4" />
      </div>

      {/* Order Badge */}
      <div className="w-6 h-6 rounded-full bg-[#0EA5E9]/10 text-[#0EA5E9] flex items-center justify-center text-xs font-medium">
        {index + 1}
      </div>

      {/* Config */}
      <div className="flex-1 space-y-3">
        {/* Type Header */}
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 ${actionType?.color || 'text-[#64748B]'}`} />
          <span className="text-white text-sm font-medium">{actionType?.label || action.type}</span>
        </div>

        {/* Type-specific config */}
        {action.type === 'send_notification' && (
          <select
            value={action.template_key || ''}
            onChange={(e) => onUpdate({ template_key: e.target.value })}
            className="w-full px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="">Select template...</option>
            {notificationTemplates.length > 0 ? (
              Object.entries(
                notificationTemplates.reduce((acc, t) => {
                  const cat = t.category || 'general'
                  if (!acc[cat]) acc[cat] = []
                  acc[cat].push(t)
                  return acc
                }, {} as Record<string, typeof notificationTemplates>)
              ).map(([category, templates]) => (
                <optgroup key={category} label={category.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}>
                  {templates.map(t => (
                    <option key={t.key} value={t.key}>{t.name} ({t.key})</option>
                  ))}
                </optgroup>
              ))
            ) : (
              DEFAULT_TEMPLATES.map(t => (
                <option key={t} value={t}>{t}</option>
              ))
            )}
          </select>
        )}

        {action.type === 'send_calendly' && (
          <select
            value={action.calendly_slug || ''}
            onChange={(e) => onUpdate({ calendly_slug: e.target.value })}
            className="w-full px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="">Select Calendly link...</option>
            {calendlyLinks.map(l => (
              <option key={l.slug} value={l.slug}>{l.name}</option>
            ))}
          </select>
        )}

        {action.type === 'create_task' && (
          <div className="space-y-2">
            <input
              type="text"
              value={action.title || ''}
              onChange={(e) => onUpdate({ title: e.target.value })}
              className="w-full px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
              placeholder="Task title (use {{variable}})"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={action.assignee || 'admin'}
                onChange={(e) => onUpdate({ assignee: e.target.value })}
                className="px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
              >
                <option value="admin">Admin</option>
                <option value="partner">Partner</option>
              </select>
              <input
                type="number"
                value={action.due_days || ''}
                onChange={(e) => onUpdate({ due_days: parseInt(e.target.value) || undefined })}
                className="px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                placeholder="Due days"
              />
              <select
                value={action.auto_complete_trigger || ''}
                onChange={(e) => onUpdate({ auto_complete_trigger: e.target.value })}
                className="px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
              >
                <option value="">Auto-complete...</option>
                {COMPLETION_TRIGGERS.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {action.type === 'complete_task' && (
          <select
            value={action.completion_trigger || ''}
            onChange={(e) => onUpdate({ completion_trigger: e.target.value })}
            className="w-full px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="">Select trigger...</option>
            {COMPLETION_TRIGGERS.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        )}

        {action.type === 'advance_stage' && (
          <select
            value={action.to_stage || ''}
            onChange={(e) => onUpdate({ to_stage: e.target.value })}
            className="w-full px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="">Select stage...</option>
            {stages.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}

        {action.type === 'delay' && (
          <div className="flex gap-2">
            <input
              type="number"
              value={action.delay_hours || action.delay_minutes || action.delay_days || ''}
              onChange={(e) => {
                const val = parseInt(e.target.value) || undefined
                // Default to hours
                onUpdate({ delay_hours: val, delay_minutes: undefined, delay_days: undefined })
              }}
              className="flex-1 px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
              placeholder="Duration"
            />
            <select
              value={action.delay_days ? 'days' : action.delay_minutes ? 'minutes' : 'hours'}
              onChange={(e) => {
                const currentVal = action.delay_hours || action.delay_minutes || action.delay_days || 1
                if (e.target.value === 'hours') {
                  onUpdate({ delay_hours: currentVal, delay_minutes: undefined, delay_days: undefined })
                } else if (e.target.value === 'minutes') {
                  onUpdate({ delay_minutes: currentVal, delay_hours: undefined, delay_days: undefined })
                } else {
                  onUpdate({ delay_days: currentVal, delay_hours: undefined, delay_minutes: undefined })
                }
              }}
              className="px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
            >
              <option value="minutes">Minutes</option>
              <option value="hours">Hours</option>
              <option value="days">Days</option>
            </select>
          </div>
        )}
      </div>

      {/* Remove Button */}
      <button
        onClick={onRemove}
        className="p-1 text-[#64748B] hover:text-red-400 transition-colors"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  )
}
