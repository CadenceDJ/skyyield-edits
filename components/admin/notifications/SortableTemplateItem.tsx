'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  GripVertical, Mail, MessageSquare, Smartphone,
  Edit, Zap, GitBranch, CheckCircle
} from 'lucide-react'

interface NotificationTemplate {
  id: string
  template_id: string
  name: string
  category: string
  trigger_type: string
  trigger_stage?: string
  enabled: boolean
  email_enabled: boolean
  sms_enabled?: boolean
  push_enabled?: boolean
  creates_task: boolean
  clears_task?: boolean
  advances_stage?: boolean
  sort_order?: number
}

interface SortableTemplateItemProps {
  template: NotificationTemplate
  onEdit: () => void
  onToggleEnabled: (enabled: boolean) => void
}

const TRIGGER_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  manual: { bg: 'bg-gray-500/20', text: 'text-gray-400', label: 'Manual' },
  stage_change: { bg: 'bg-blue-500/20', text: 'text-blue-400', label: 'Stage Change' },
  webhook: { bg: 'bg-purple-500/20', text: 'text-purple-400', label: 'Webhook' },
  scheduled: { bg: 'bg-orange-500/20', text: 'text-orange-400', label: 'Scheduled' },
  action: { bg: 'bg-green-500/20', text: 'text-green-400', label: 'Action' },
  system: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'System' },
}

export default function SortableTemplateItem({
  template,
  onEdit,
  onToggleEnabled
}: SortableTemplateItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: template.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const triggerStyle = TRIGGER_STYLES[template.trigger_type] || TRIGGER_STYLES.manual

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 p-4 border-b border-[#2D3B5F] last:border-b-0 hover:bg-[#0A0F2C]/50 transition-all group ${
        isDragging
          ? 'bg-[#1A1F3A] shadow-xl shadow-black/30 rounded-lg border border-[#0EA5E9]/50 z-50 relative opacity-90'
          : ''
      }`}
    >
      {/* Drag Handle */}
      <button
        {...attributes}
        {...listeners}
        className="p-1.5 text-[#2D3B5F] hover:text-[#64748B] cursor-grab active:cursor-grabbing rounded transition-colors"
        title="Drag to reorder"
      >
        <GripVertical className="w-5 h-5" />
      </button>

      {/* Channel Icons */}
      <div className="flex items-center gap-1.5 min-w-[72px]">
        <div className={`p-1 rounded ${template.email_enabled ? 'bg-[#0EA5E9]/20' : 'bg-[#1A1F3A]'}`}>
          <Mail className={`w-3.5 h-3.5 ${template.email_enabled ? 'text-[#0EA5E9]' : 'text-[#2D3B5F]'}`} />
        </div>
        <div className={`p-1 rounded ${template.sms_enabled ? 'bg-green-500/20' : 'bg-[#1A1F3A]'}`}>
          <MessageSquare className={`w-3.5 h-3.5 ${template.sms_enabled ? 'text-green-400' : 'text-[#2D3B5F]'}`} />
        </div>
        <div className={`p-1 rounded ${template.push_enabled ? 'bg-purple-500/20' : 'bg-[#1A1F3A]'}`}>
          <Smartphone className={`w-3.5 h-3.5 ${template.push_enabled ? 'text-purple-400' : 'text-[#2D3B5F]'}`} />
        </div>
      </div>

      {/* Template Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-white font-medium truncate">{template.name}</span>
          <span className="text-[#4a5568] text-xs font-mono hidden sm:inline">{template.template_id}</span>
        </div>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <span className={`px-2 py-0.5 rounded text-xs ${triggerStyle.bg} ${triggerStyle.text}`}>
            {triggerStyle.label}
          </span>

          {template.trigger_stage && (
            <span className="text-[#64748B] text-xs flex items-center gap-1">
              <GitBranch className="w-3 h-3" />
              {template.trigger_stage.replace(/_/g, ' ')}
            </span>
          )}

          {template.creates_task && (
            <span className="px-1.5 py-0.5 bg-orange-500/20 text-orange-400 rounded text-xs flex items-center gap-1">
              <Zap className="w-3 h-3" />
              +Task
            </span>
          )}

          {template.clears_task && (
            <span className="px-1.5 py-0.5 bg-green-500/20 text-green-400 rounded text-xs flex items-center gap-1">
              <CheckCircle className="w-3 h-3" />
              -Task
            </span>
          )}

          {template.advances_stage && (
            <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-400 rounded text-xs flex items-center gap-1">
              <GitBranch className="w-3 h-3" />
              ↗Stage
            </span>
          )}
        </div>
      </div>

      {/* Status */}
      <button
        onClick={() => onToggleEnabled(!template.enabled)}
        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
          template.enabled
            ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
            : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
        }`}
        title={template.enabled ? 'Click to disable' : 'Click to enable'}
      >
        {template.enabled ? 'Enabled' : 'Disabled'}
      </button>

      {/* Edit Button */}
      <button
        onClick={onEdit}
        className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg transition-colors opacity-0 group-hover:opacity-100"
        title="Edit template"
      >
        <Edit className="w-4 h-4" />
      </button>
    </div>
  )
}
