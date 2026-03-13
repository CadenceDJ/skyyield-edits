'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import {
  GitBranch, ChevronDown, ChevronRight, Mail, MessageSquare, Bell, Smartphone,
  CheckCircle2, XCircle, Clock, Zap, ArrowDown, GripVertical, AlertTriangle,
  Filter, Search, ZoomIn, ZoomOut, Maximize2, LayoutGrid
} from 'lucide-react'

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

interface NotificationTemplate {
  id: string
  notification_key: string
  name: string
  category: string
  notification_type: string
  trigger_type: string | null
  trigger_stage: string | null
  trigger_action: string | null
  pipeline_stage: string | null
  blackout_hours: number | null
  email_enabled: boolean
  sms_enabled: boolean
  push_enabled: boolean
  in_app_enabled: boolean
  recipients: string | null
  admin_recipients: string[] | null
  email_subject: string | null
  email_body: string | null
  sms_body: string | null
  reminder_days: number[] | null
  creates_task: boolean
  task_title: string | null
  task_severity: string | null
  task_due_days: number | null
  task_completion_type: string | null
  task_completion_action: string | null
  task_completion_stage: string | null
  is_active: boolean
  display_order: number
}

interface FlowStage {
  key: string
  label: string
  phase: string
  templates: NotificationTemplate[]
}

interface PartnerFlow {
  key: string
  label: string
  category: string
  color: string
  stages: FlowStage[]
  templateCount: number
}

// ═══════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════

const PARTNER_TYPES: { key: string; label: string; category: string; color: string }[] = [
  { key: 'LP', label: 'Location Partners', category: 'location_partner', color: '#0EA5E9' },
  { key: 'RP', label: 'Referral Partners', category: 'referral_partner', color: '#A78BFA' },
  { key: 'CP', label: 'Channel Partners', category: 'channel_partner', color: '#34D399' },
  { key: 'CON', label: 'Contractors', category: 'contractor', color: '#FB923C' },
  { key: 'REL', label: 'Relationship Partners', category: 'relationship_partner', color: '#F472B6' },
  { key: 'EMP', label: 'Employees', category: 'employee', color: '#FBBF24' },
  { key: 'PAY', label: 'Payments', category: 'payment', color: '#2DD4BF' },
  { key: 'MKT', label: 'Marketing', category: 'marketing', color: '#818CF8' },
  { key: 'SYS', label: 'System', category: 'system', color: '#94A3B8' },
  { key: 'ONB', label: 'Onboarding', category: 'onboarding', color: '#F87171' },
]

const DEFAULT_LP_STAGES = [
  { key: 'invite', label: 'Invite Sent', phase: 'Invite & Application' },
  { key: 'application_received', label: 'Application Received', phase: 'Invite & Application' },
  { key: 'applied', label: 'Applied / Under Review', phase: 'Invite & Application' },
  { key: 'discovery_scheduled', label: 'Discovery Scheduled', phase: 'Discovery' },
  { key: 'discovery_completed', label: 'Discovery Completed', phase: 'Discovery' },
  { key: 'venue_assessment', label: 'Venue Assessment', phase: 'Venue & LOI' },
  { key: 'loi_sent', label: 'LOI Sent', phase: 'Venue & LOI' },
  { key: 'loi_signed', label: 'LOI Signed', phase: 'Venue & LOI' },
  { key: 'install_scheduled', label: 'Install Scheduled', phase: 'Installation' },
  { key: 'install_completed', label: 'Install Completed', phase: 'Installation' },
  { key: 'trial_started', label: 'Trial Started', phase: 'Trial Period' },
  { key: 'trial_ending', label: 'Trial Ending', phase: 'Trial Period' },
  { key: 'contract_sent', label: 'Contract Sent', phase: 'Contract' },
  { key: 'contract_signed', label: 'Contract Signed', phase: 'Contract' },
  { key: 'active', label: 'Active', phase: 'Active & Monitoring' },
  { key: 'churn_risk', label: 'Churn Risk', phase: 'Active & Monitoring' },
  { key: 'inactive', label: 'Inactive / Denied', phase: 'Inactive' },
]

const DEFAULT_RP_STAGES = [
  { key: 'invite', label: 'Invite Sent', phase: 'Onboarding' },
  { key: 'application_received', label: 'Application Received', phase: 'Onboarding' },
  { key: 'approved', label: 'Approved', phase: 'Onboarding' },
  { key: 'training', label: 'Training', phase: 'Training' },
  { key: 'active', label: 'Active', phase: 'Active' },
  { key: 'referral_submitted', label: 'Referral Submitted', phase: 'Activity' },
  { key: 'commission_earned', label: 'Commission Earned', phase: 'Activity' },
  { key: 'inactive', label: 'Inactive', phase: 'Inactive' },
]

const DEFAULT_GENERIC_STAGES = [
  { key: 'invite', label: 'Invite Sent', phase: 'Onboarding' },
  { key: 'application_received', label: 'Application Received', phase: 'Onboarding' },
  { key: 'approved', label: 'Approved', phase: 'Setup' },
  { key: 'active', label: 'Active', phase: 'Active' },
  { key: 'inactive', label: 'Inactive', phase: 'Inactive' },
]

// Derive phase from stage slug
function getPhaseForSlug(slug: string): string {
  const s = slug.toLowerCase()
  if (/^(lead|invited|invite|application|applied|initial_review)/.test(s)) return 'Application'
  if (/^(discovery|discovery_scheduled|discovery_complete)/.test(s)) return 'Discovery'
  if (/^(venue|loi|agreement|negotiat)/.test(s)) return 'Agreement'
  if (/^(install)/.test(s)) return 'Installation'
  if (/^(trial)/.test(s)) return 'Trial'
  if (/^(contract)/.test(s)) return 'Contract'
  if (/^(active|churn|churned|paused)/.test(s)) return 'Active & Monitoring'
  if (/^(inactive|denied|rejected)/.test(s)) return 'Inactive'
  if (/^(training)/.test(s)) return 'Training'
  if (/^(referral|commission)/.test(s)) return 'Activity'
  if (/^(approved)/.test(s)) return 'Setup'
  return 'Other'
}

type StageDefinition = { key: string; label: string; phase: string }

const TRIGGER_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  manual: { bg: 'rgba(167,139,250,0.15)', text: '#A78BFA', label: 'Manual' },
  stage_change: { bg: 'rgba(52,211,153,0.15)', text: '#34D399', label: 'Stage Change' },
  webhook: { bg: 'rgba(34,211,238,0.15)', text: '#22D3EE', label: 'Webhook' },
  scheduled: { bg: 'rgba(251,191,36,0.15)', text: '#FBBF24', label: 'Scheduled' },
  action: { bg: 'rgba(251,146,60,0.15)', text: '#FB923C', label: 'Action' },
  system: { bg: 'rgba(148,163,184,0.15)', text: '#94A3B8', label: 'System' },
}

// ═══════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════

function getTemplateStageKey(t: NotificationTemplate): string {
  if (t.pipeline_stage) return t.pipeline_stage
  if (t.trigger_stage) return t.trigger_stage
  const key = t.notification_key?.toUpperCase() || ''
  if (key.includes('INVITE')) return 'invite'
  if (key.includes('APPLICATION') || key.includes('APPLIED')) return 'application_received'
  if (key.includes('DISCOVERY') || key.includes('SCHEDULE')) return 'discovery_scheduled'
  if (key.includes('VENUE') || key.includes('LOI')) return 'loi_sent'
  if (key.includes('INSTALL')) return 'install_scheduled'
  if (key.includes('TRIAL')) return 'trial_started'
  if (key.includes('CONTRACT')) return 'contract_sent'
  if (key.includes('ACTIVE') || key.includes('DEVICE') || key.includes('EARNING')) return 'active'
  if (key.includes('CHURN') || key.includes('OFFLINE')) return 'churn_risk'
  if (key.includes('DENIED') || key.includes('REJECT')) return 'inactive'
  if (key.includes('REFERRAL')) return 'referral_submitted'
  if (key.includes('COMMISSION') || key.includes('PAYMENT')) return 'commission_earned'
  if (key.includes('TRAINING')) return 'training'
  if (key.includes('APPROVED')) return 'approved'
  return 'active'
}

function getStagesForCategory(
  category: string,
  dbStages?: Record<string, StageDefinition[]>
): StageDefinition[] {
  // Use DB stages if available for this category
  if (dbStages && dbStages[category] && dbStages[category].length > 0) {
    return dbStages[category]
  }
  // Fall back to defaults
  if (category === 'location_partner') return DEFAULT_LP_STAGES
  if (category === 'referral_partner') return DEFAULT_RP_STAGES
  return DEFAULT_GENERIC_STAGES
}

function organizeTemplatesIntoFlow(
  templates: NotificationTemplate[],
  dbStages?: Record<string, StageDefinition[]>
): PartnerFlow[] {
  const flows: PartnerFlow[] = []

  for (const pt of PARTNER_TYPES) {
    const catTemplates = templates.filter(t => t.category === pt.category)
    if (catTemplates.length === 0) continue

    const stageDefinitions = getStagesForCategory(pt.category, dbStages)
    const stages: FlowStage[] = []

    for (const stageDef of stageDefinitions) {
      const stageTemplates = catTemplates.filter(t => getTemplateStageKey(t) === stageDef.key)
      if (stageTemplates.length > 0) {
        stages.push({
          key: stageDef.key,
          label: stageDef.label,
          phase: stageDef.phase,
          templates: stageTemplates.sort((a, b) => (a.display_order || 0) - (b.display_order || 0)),
        })
      }
    }

    const assignedKeys = new Set(stages.flatMap(s => s.templates.map(t => t.notification_key)))
    const unassigned = catTemplates.filter(t => !assignedKeys.has(t.notification_key))
    if (unassigned.length > 0) {
      stages.push({
        key: 'unassigned',
        label: 'Other / Unassigned',
        phase: 'Other',
        templates: unassigned,
      })
    }

    flows.push({
      key: pt.key,
      label: pt.label,
      category: pt.category,
      color: pt.color,
      stages,
      templateCount: catTemplates.length,
    })
  }

  return flows
}

// ═══════════════════════════════════════════════════════════════
// TEMPLATE CARD COMPONENT
// ═══════════════════════════════════════════════════════════════

function TemplateCard({
  template,
  isDragging,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onClick,
  isExpanded,
}: {
  template: NotificationTemplate
  isDragging: boolean
  onDragStart: (e: React.DragEvent) => void
  onDragEnd: (e: React.DragEvent) => void
  onDragOver: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
  onClick: () => void
  isExpanded: boolean
}) {
  const trigger = TRIGGER_COLORS[template.trigger_type || 'system'] || TRIGGER_COLORS.system
  const channels: { icon: typeof Mail; label: string; active: boolean }[] = [
    { icon: Mail, label: 'Email', active: template.email_enabled },
    { icon: MessageSquare, label: 'SMS', active: template.sms_enabled },
    { icon: Bell, label: 'Push', active: template.push_enabled },
    { icon: Smartphone, label: 'In-App', active: template.in_app_enabled },
  ]

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`group relative rounded-lg border transition-all duration-200 cursor-pointer ${isDragging ? 'opacity-40 scale-95' : 'opacity-100'} ${template.creates_task ? 'border-pink-500/40 bg-pink-500/5 hover:border-pink-500/60' : template.is_active ? 'border-[#2D3B5F] bg-[#111827] hover:border-[#0EA5E9]/40' : 'border-[#1a2030] bg-[#0d1117] hover:border-[#2D3B5F]'}`}
      onClick={onClick}
    >
      <div className="absolute left-0 top-0 bottom-0 w-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing">
        <GripVertical className="w-3.5 h-3.5 text-[#475569]" />
      </div>

      <div className="pl-6 pr-3 py-2.5">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[10px] font-bold text-[#64748B] shrink-0">
              {template.notification_key}
            </span>
            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider ${template.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
              {template.is_active ? 'ON' : 'OFF'}
            </span>
          </div>
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0" style={{ background: trigger.bg, color: trigger.text }}>
            {trigger.label}
          </span>
        </div>

        <p className={`text-xs font-medium leading-tight mb-1.5 ${template.is_active ? 'text-white' : 'text-[#64748B]'}`}>
          {template.name}
        </p>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {channels.filter(c => c.active).map(c => {
              const Icon = c.icon
              return (
                <span key={c.label} className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-[#1E293B] text-[8px] text-[#94A3B8]" title={c.label}>
                  <Icon className="w-2.5 h-2.5" />
                </span>
              )
            })}
          </div>

          <div className="flex items-center gap-1">
            {template.creates_task && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold bg-pink-500/20 text-pink-400">+TASK</span>
            )}
            {template.task_completion_action && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold bg-red-500/20 text-red-400">−TASK</span>
            )}
            {template.trigger_type === 'stage_change' && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold bg-emerald-500/20 text-emerald-400">↗ STAGE</span>
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="mt-3 pt-3 border-t border-[#1E293B] space-y-2 text-[11px]">
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              <div><span className="text-[#475569]">Trigger:</span> <span className="text-[#94A3B8]">{template.trigger_type || '—'}</span></div>
              <div><span className="text-[#475569]">Stage:</span> <span className="text-[#94A3B8]">{template.trigger_stage || template.pipeline_stage || '—'}</span></div>
              <div><span className="text-[#475569]">Action:</span> <span className="text-[#94A3B8]">{template.trigger_action || '—'}</span></div>
              <div><span className="text-[#475569]">Recipients:</span> <span className="text-[#94A3B8]">{template.recipients || '—'}</span></div>
              <div><span className="text-[#475569]">Blackout:</span> <span className="text-[#94A3B8]">{template.blackout_hours ? `${template.blackout_hours}h` : '—'}</span></div>
              <div><span className="text-[#475569]">Reminders:</span> <span className="text-[#94A3B8]">{template.reminder_days?.join(', ') || '—'}</span></div>
            </div>

            {template.email_enabled && template.email_subject && (
              <div><span className="text-[#475569]">Subject:</span> <span className="text-[#CBD5E1] italic">{template.email_subject}</span></div>
            )}

            {template.creates_task && (
              <div className="p-2 rounded bg-pink-500/10 border border-pink-500/20">
                <div className="flex items-center gap-1 mb-1">
                  <CheckCircle2 className="w-3 h-3 text-pink-400" />
                  <span className="text-pink-400 font-semibold text-[10px] uppercase tracking-wider">Task Config</span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  <div><span className="text-pink-300/60">Title:</span> <span className="text-pink-200">{template.task_title || '—'}</span></div>
                  <div><span className="text-pink-300/60">Severity:</span> <span className="text-pink-200">{template.task_severity || '—'}</span></div>
                  <div><span className="text-pink-300/60">Due:</span> <span className="text-pink-200">{template.task_due_days ? `${template.task_due_days} days` : '—'}</span></div>
                  <div><span className="text-pink-300/60">Complete:</span> <span className="text-pink-200">{template.task_completion_type || '—'}</span></div>
                  {template.task_completion_action && (
                    <div className="col-span-2"><span className="text-pink-300/60">Action:</span> <span className="text-pink-200">{template.task_completion_action}</span></div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// STAGE COLUMN COMPONENT
// ═══════════════════════════════════════════════════════════════

function StageColumn({
  stage,
  partnerColor,
  expandedTemplate,
  setExpandedTemplate,
  onReorder,
}: {
  stage: FlowStage
  partnerColor: string
  expandedTemplate: string | null
  setExpandedTemplate: (key: string | null) => void
  onReorder: (stageKey: string, fromIdx: number, toIdx: number) => void
}) {
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)

  const handleDragStart = (idx: number) => (e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(idx))
    setDragIdx(idx)
  }

  const handleDragEnd = () => {
    setDragIdx(null)
    setDragOverIdx(null)
  }

  const handleDragOver = (idx: number) => (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverIdx(idx)
  }

  const handleDrop = (toIdx: number) => (e: React.DragEvent) => {
    e.preventDefault()
    const fromIdx = parseInt(e.dataTransfer.getData('text/plain'))
    if (!isNaN(fromIdx) && fromIdx !== toIdx) {
      onReorder(stage.key, fromIdx, toIdx)
    }
    setDragIdx(null)
    setDragOverIdx(null)
  }

  const taskCount = stage.templates.filter(t => t.creates_task).length
  const activeCount = stage.templates.filter(t => t.is_active).length

  return (
    <div className="relative">
      <div className="sticky top-0 z-10 px-3 py-2 rounded-t-lg border-b-2 backdrop-blur-sm" style={{ background: `linear-gradient(135deg, ${partnerColor}10, ${partnerColor}05)`, borderBottomColor: partnerColor + '40' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ background: partnerColor }} />
            <span className="text-xs font-bold text-white uppercase tracking-wider">{stage.label}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#1E293B] text-[#94A3B8] font-mono">{activeCount}/{stage.templates.length}</span>
            {taskCount > 0 && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-400 font-mono">{taskCount} task{taskCount > 1 ? 's' : ''}</span>
            )}
          </div>
        </div>
        <span className="text-[9px] text-[#475569] font-medium">{stage.phase}</span>
      </div>

      <div className="space-y-1.5 p-2">
        {stage.templates.map((template, idx) => (
          <div key={template.notification_key} className="relative">
            {dragOverIdx === idx && dragIdx !== null && dragIdx !== idx && (
              <div className="absolute -top-1 left-0 right-0 h-0.5 bg-[#0EA5E9] rounded-full z-20" />
            )}
            <TemplateCard
              template={template}
              isDragging={dragIdx === idx}
              onDragStart={handleDragStart(idx)}
              onDragEnd={handleDragEnd}
              onDragOver={handleDragOver(idx)}
              onDrop={handleDrop(idx)}
              onClick={() => setExpandedTemplate(expandedTemplate === template.notification_key ? null : template.notification_key)}
              isExpanded={expandedTemplate === template.notification_key}
            />
          </div>
        ))}
      </div>

      <div className="flex justify-center py-1">
        <ArrowDown className="w-4 h-4 text-[#2D3B5F]" />
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════

interface NotificationFlowchartViewProps {
  templates?: NotificationTemplate[]
  onReorder?: (templateId: string, newOrder: number) => void
  filterCategory?: string
  onFilterCategoryChange?: (category: string) => void
}

export default function NotificationFlowchartView({
  templates: propTemplates,
  onReorder,
  filterCategory,
  onFilterCategoryChange
}: NotificationFlowchartViewProps) {
  const [templates, setTemplates] = useState<NotificationTemplate[]>(propTemplates || [])
  const [loading, setLoading] = useState(!propTemplates)
  const [error, setError] = useState<string | null>(null)
  const [activePartner, setActivePartner] = useState<string>(filterCategory === 'all' ? 'all' : 'LP')
  const [expandedTemplate, setExpandedTemplate] = useState<string | null>(null)
  const [dbStages, setDbStages] = useState<Record<string, StageDefinition[]>>({})

  // Load pipeline stages from DB
  useEffect(() => {
    async function loadPipelineStages() {
      try {
        const res = await fetch('/api/admin/settings/pipeline-stages')
        if (res.ok) {
          const data = await res.json()
          const grouped: Record<string, StageDefinition[]> = {}
          for (const stage of (data.stages || [])) {
            const pt = stage.partner_type || 'default'
            if (!grouped[pt]) grouped[pt] = []
            grouped[pt].push({
              key: stage.slug,
              label: stage.name || stage.slug.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
              phase: getPhaseForSlug(stage.slug),
            })
          }
          setDbStages(grouped)
        }
      } catch (err) {
        console.error('Failed to load pipeline stages:', err)
      }
    }
    loadPipelineStages()
  }, [])

  // Sync activePartner with filterCategory from parent
  useEffect(() => {
    if (filterCategory) {
      if (filterCategory === 'all') {
        setActivePartner('all')
      } else {
        // Find the partner type key that matches this category
        const matchingPartner = PARTNER_TYPES.find(p => p.category === filterCategory)
        if (matchingPartner) {
          setActivePartner(matchingPartner.key)
        }
      }
    }
  }, [filterCategory])
  const [searchQuery, setSearchQuery] = useState('')
  const [filterEnabled, setFilterEnabled] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [filterTasks, setFilterTasks] = useState(false)
  const [zoom, setZoom] = useState(100)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (propTemplates) {
      setTemplates(propTemplates)
      setLoading(false)
      return
    }

    const fetchTemplates = async () => {
      try {
        setLoading(true)
        let res = await fetch('/api/admin/notifications/templates')
        if (!res.ok) {
          res = await fetch('/api/admin/settings/notification-templates')
        }
        if (!res.ok) throw new Error('Failed to fetch templates')
        const data = await res.json()
        setTemplates(data.templates || data.data || data || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load templates')
      } finally {
        setLoading(false)
      }
    }

    fetchTemplates()
  }, [propTemplates])

  const flows = organizeTemplatesIntoFlow(templates, dbStages)
  const activeFlow = activePartner === 'all' ? null : flows.find(f => f.key === activePartner)

  // Helper to filter templates based on search/enabled/tasks filters
  const filterTemplates = (templateList: NotificationTemplate[]) => {
    return templateList.filter(t => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        if (!t.notification_key.toLowerCase().includes(q) && !t.name.toLowerCase().includes(q) && !(t.email_subject || '').toLowerCase().includes(q)) {
          return false
        }
      }
      if (filterEnabled === 'enabled' && !t.is_active) return false
      if (filterEnabled === 'disabled' && t.is_active) return false
      if (filterTasks && !t.creates_task) return false
      return true
    })
  }

  // When "all" is selected, show all flows; otherwise show single flow
  const filteredFlows: PartnerFlow[] = activePartner === 'all'
    ? flows.map(flow => ({
        ...flow,
        stages: flow.stages
          .map(stage => ({
            ...stage,
            templates: filterTemplates(stage.templates),
          }))
          .filter(stage => stage.templates.length > 0),
      })).filter(flow => flow.stages.length > 0)
    : activeFlow
      ? [{
          ...activeFlow,
          stages: activeFlow.stages
            .map(stage => ({
              ...stage,
              templates: filterTemplates(stage.templates),
            }))
            .filter(stage => stage.templates.length > 0),
        }]
      : []

  // For backward compatibility - first filtered flow
  const filteredFlow = filteredFlows[0]

  const handleReorder = useCallback((stageKey: string, fromIdx: number, toIdx: number) => {
    setTemplates(prev => {
      const updated = [...prev]
      const activeCategory = PARTNER_TYPES.find(p => p.key === activePartner)?.category
      if (!activeCategory) return prev

      const stageTemplates = updated
        .filter(t => t.category === activeCategory && getTemplateStageKey(t) === stageKey)
        .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))

      if (fromIdx < 0 || fromIdx >= stageTemplates.length || toIdx < 0 || toIdx >= stageTemplates.length) {
        return prev
      }

      const [moved] = stageTemplates.splice(fromIdx, 1)
      stageTemplates.splice(toIdx, 0, moved)

      stageTemplates.forEach((t, i) => {
        const idx = updated.findIndex(u => u.notification_key === t.notification_key)
        if (idx >= 0) {
          updated[idx] = { ...updated[idx], display_order: i }
        }
      })

      if (onReorder && moved) {
        onReorder(moved.id, toIdx)
      }

      return updated
    })
  }, [activePartner, onReorder])

  const stats = activePartner === 'all' ? {
    total: templates.length,
    enabled: templates.filter(t => t.is_active).length,
    tasks: templates.filter(t => t.creates_task).length,
    stages: flows.reduce((acc, f) => acc + f.stages.length, 0),
  } : activeFlow ? {
    total: activeFlow.templateCount,
    enabled: activeFlow.stages.flatMap(s => s.templates).filter(t => t.is_active).length,
    tasks: activeFlow.stages.flatMap(s => s.templates).filter(t => t.creates_task).length,
    stages: activeFlow.stages.length,
  } : { total: 0, enabled: 0, tasks: 0, stages: 0 }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-[#0EA5E9] border-t-transparent rounded-full animate-spin" />
          <span className="text-[#94A3B8] text-sm">Loading notification templates...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-red-400">
          <AlertTriangle className="w-5 h-5" />
          <span className="text-sm">{error}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-thin">
        {/* All option */}
        <button
          onClick={() => {
            setActivePartner('all')
            setExpandedTemplate(null)
            onFilterCategoryChange?.('all')
          }}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${activePartner === 'all' ? 'text-white shadow-lg bg-[#0EA5E9]/20 border-b-2 border-[#0EA5E9]' : 'text-[#64748B] hover:text-[#94A3B8] bg-transparent hover:bg-[#111827]'}`}
          style={activePartner === 'all' ? { color: '#0EA5E9' } : {}}
        >
          <span>All</span>
          <span className="px-1.5 py-0.5 rounded bg-[#1E293B] text-[#94A3B8] text-[10px] font-mono">{templates.length}</span>
        </button>
        {flows.map(flow => (
          <button
            key={flow.key}
            onClick={() => {
              setActivePartner(flow.key)
              setExpandedTemplate(null)
              onFilterCategoryChange?.(flow.category)
            }}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${activePartner === flow.key ? 'text-white shadow-lg' : 'text-[#64748B] hover:text-[#94A3B8] bg-transparent hover:bg-[#111827]'}`}
            style={activePartner === flow.key ? { background: flow.color + '20', borderBottom: `2px solid ${flow.color}`, color: flow.color } : {}}
          >
            <span>{flow.label}</span>
            <span className="px-1.5 py-0.5 rounded bg-[#1E293B] text-[#94A3B8] text-[10px] font-mono">{flow.templateCount}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-4 px-3 py-2 rounded-lg bg-[#111827] border border-[#1E293B]">
        <div className="flex items-center gap-4 text-[11px]">
          <span className="text-[#64748B]"><span className="font-bold text-white">{stats.total}</span> templates</span>
          <span className="text-[#64748B]"><span className="font-bold text-emerald-400">{stats.enabled}</span> enabled</span>
          <span className="text-[#64748B]"><span className="font-bold text-pink-400">{stats.tasks}</span> create tasks</span>
          <span className="text-[#64748B]"><span className="font-bold text-[#0EA5E9]">{stats.stages}</span> stages</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-[#475569]" />
            <input type="text" placeholder="Search..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-6 pr-2 py-1 w-36 text-[11px] bg-[#0A0F2C] border border-[#2D3B5F] rounded text-white placeholder-[#475569] focus:border-[#0EA5E9] focus:outline-none" />
          </div>

          <select value={filterEnabled} onChange={e => setFilterEnabled(e.target.value as 'all' | 'enabled' | 'disabled')} className="px-2 py-1 text-[11px] bg-[#0A0F2C] border border-[#2D3B5F] rounded text-[#94A3B8] focus:border-[#0EA5E9] focus:outline-none">
            <option value="all">All</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>

          <button onClick={() => setFilterTasks(!filterTasks)} className={`px-2 py-1 text-[11px] rounded border transition-all ${filterTasks ? 'bg-pink-500/20 border-pink-500/40 text-pink-400' : 'bg-[#0A0F2C] border-[#2D3B5F] text-[#475569] hover:text-[#94A3B8]'}`}>
            Tasks Only
          </button>

          <div className="flex items-center gap-0.5 ml-2">
            <button onClick={() => setZoom(Math.max(50, zoom - 10))} className="p-1 text-[#475569] hover:text-white rounded hover:bg-[#1E293B]" title="Zoom out">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] text-[#64748B] font-mono w-8 text-center">{zoom}%</span>
            <button onClick={() => setZoom(Math.min(150, zoom + 10))} className="p-1 text-[#475569] hover:text-white rounded hover:bg-[#1E293B]" title="Zoom in">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setZoom(100)} className="p-1 text-[#475569] hover:text-white rounded hover:bg-[#1E293B]" title="Reset zoom">
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 px-3 flex-wrap">
        <span className="text-[9px] text-[#475569] uppercase tracking-wider font-bold">Triggers:</span>
        {Object.entries(TRIGGER_COLORS).map(([key, val]) => (
          <span key={key} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold" style={{ background: val.bg, color: val.text }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: val.text }} />
            {val.label}
          </span>
        ))}
        <span className="w-px h-4 bg-[#1E293B]" />
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-pink-500/20 text-pink-400">+TASK Creates Task</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-500/20 text-red-400">−TASK Clears Task</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400">↗ STAGE Stage Transition</span>
      </div>

      <div ref={scrollRef} className="overflow-x-auto overflow-y-auto rounded-lg border border-[#1E293B] bg-[#0A0F2C]" style={{ maxHeight: 'calc(100vh - 320px)' }}>
        <div className="p-4 min-w-fit" style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}>
          {filteredFlows.length > 0 ? (
            <div className="space-y-6">
              {filteredFlows.map((flow) => (
                <div key={flow.key}>
                  {/* Show flow header when viewing all */}
                  {activePartner === 'all' && (
                    <div className="mb-3 px-3 py-2 rounded-lg border" style={{ borderColor: flow.color + '40', background: flow.color + '10' }}>
                      <span className="text-sm font-bold" style={{ color: flow.color }}>{flow.label}</span>
                      <span className="ml-2 text-xs text-[#64748B]">({flow.stages.reduce((acc, s) => acc + s.templates.length, 0)} templates)</span>
                    </div>
                  )}
                  <div className="flex gap-4">
                    {(() => {
                      const phases: { phase: string; stages: FlowStage[] }[] = []
                      for (const stage of flow.stages) {
                        const last = phases[phases.length - 1]
                        if (last && last.phase === stage.phase) {
                          last.stages.push(stage)
                        } else {
                          phases.push({ phase: stage.phase, stages: [stage] })
                        }
                      }
                      return phases.map((phaseGroup, pi) => (
                        <div key={phaseGroup.phase} className="flex gap-4">
                          <div className="flex flex-col gap-2">
                            <div className="px-3 py-1.5 rounded-lg text-center border" style={{ borderColor: flow.color + '30', background: flow.color + '08' }}>
                              <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: flow.color }}>{phaseGroup.phase}</span>
                            </div>
                            <div className="flex gap-3">
                              {phaseGroup.stages.map(stage => (
                                <div key={stage.key} className="w-[260px]">
                                  <StageColumn stage={stage} partnerColor={flow.color} expandedTemplate={expandedTemplate} setExpandedTemplate={setExpandedTemplate} onReorder={handleReorder} />
                                </div>
                              ))}
                            </div>
                          </div>
                          {pi < phases.length - 1 && (
                            <div className="flex items-center self-center px-1">
                              <div className="w-8 h-0.5 bg-[#2D3B5F]" />
                              <div className="w-0 h-0 border-t-4 border-b-4 border-l-[6px] border-t-transparent border-b-transparent border-l-[#2D3B5F]" />
                            </div>
                          )}
                        </div>
                      ))
                    })()}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center h-32 text-[#475569] text-sm">
              {searchQuery || filterEnabled !== 'all' || filterTasks ? 'No templates match your filters' : 'No templates found for this partner type'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
