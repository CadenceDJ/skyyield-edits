'use client'

import { useState, useEffect } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import SortableTemplateItem from './SortableTemplateItem'
import {
  ChevronDown, ChevronRight, Building, UserPlus, Briefcase,
  Wrench, Heart, Users, CreditCard, Megaphone, GripVertical,
  Search, RefreshCw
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

interface DraggableTemplateListProps {
  templates: NotificationTemplate[]
  onReorder: (category: string, templateIds: string[]) => Promise<void>
  onEditTemplate: (template: NotificationTemplate) => void
  onToggleEnabled: (templateId: string, enabled: boolean) => Promise<void>
  selectedCategory?: string
}

const CATEGORY_CONFIG: Record<string, {
  label: string
  icon: any
  color: string
  bgColor: string
}> = {
  location_partner: { label: 'Location Partners', icon: Building, color: 'text-cyan-400', bgColor: 'bg-cyan-500' },
  referral_partner: { label: 'Referral Partners', icon: UserPlus, color: 'text-purple-400', bgColor: 'bg-purple-500' },
  channel_partner: { label: 'Channel Partners', icon: Briefcase, color: 'text-green-400', bgColor: 'bg-green-500' },
  contractor: { label: 'Contractors', icon: Wrench, color: 'text-orange-400', bgColor: 'bg-orange-500' },
  relationship_partner: { label: 'Relationship Partners', icon: Heart, color: 'text-pink-400', bgColor: 'bg-pink-500' },
  employee: { label: 'Employees', icon: Users, color: 'text-blue-400', bgColor: 'bg-blue-500' },
  payments: { label: 'Payments', icon: CreditCard, color: 'text-yellow-400', bgColor: 'bg-yellow-500' },
  marketing: { label: 'Marketing', icon: Megaphone, color: 'text-red-400', bgColor: 'bg-red-500' },
}

export default function DraggableTemplateList({
  templates,
  onReorder,
  onEditTemplate,
  onToggleEnabled,
  selectedCategory
}: DraggableTemplateListProps) {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set())
  const [templatesByCategory, setTemplatesByCategory] = useState<Record<string, NotificationTemplate[]>>({})
  const [activeId, setActiveId] = useState<string | null>(null)
  const [reordering, setReordering] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const grouped = templates.reduce((acc, template) => {
      const cat = template.category || 'general'
      if (!acc[cat]) acc[cat] = []
      acc[cat].push(template)
      return acc
    }, {} as Record<string, NotificationTemplate[]>)

    Object.keys(grouped).forEach(cat => {
      grouped[cat].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    })

    setTemplatesByCategory(grouped)

    if (selectedCategory && selectedCategory !== 'all') {
      setExpandedCategories(new Set([selectedCategory]))
    } else if (expandedCategories.size === 0) {
      const firstCat = Object.keys(grouped)[0]
      if (firstCat) setExpandedCategories(new Set([firstCat]))
    }
  }, [templates, selectedCategory])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = async (event: DragEndEvent, category: string) => {
    const { active, over } = event
    setActiveId(null)

    if (over && active.id !== over.id) {
      const categoryTemplates = templatesByCategory[category] || []
      const oldIndex = categoryTemplates.findIndex(t => t.id === active.id)
      const newIndex = categoryTemplates.findIndex(t => t.id === over.id)

      if (oldIndex !== -1 && newIndex !== -1) {
        const newOrder = arrayMove(categoryTemplates, oldIndex, newIndex)

        setTemplatesByCategory(prev => ({ ...prev, [category]: newOrder }))

        setReordering(category)
        try {
          await onReorder(category, newOrder.map(t => t.id))
        } catch (error) {
          console.error('Failed to save order:', error)
          setTemplatesByCategory(prev => ({ ...prev, [category]: categoryTemplates }))
        } finally {
          setReordering(null)
        }
      }
    }
  }

  const toggleCategory = (category: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev)
      if (next.has(category)) next.delete(category)
      else next.add(category)
      return next
    })
  }

  const activeTemplate = activeId ? templates.find(t => t.id === activeId) : null

  const filterTemplates = (categoryTemplates: NotificationTemplate[]) => {
    if (!searchQuery.trim()) return categoryTemplates
    const query = searchQuery.toLowerCase()
    return categoryTemplates.filter(t =>
      t.name.toLowerCase().includes(query) ||
      t.template_id.toLowerCase().includes(query) ||
      t.trigger_type.toLowerCase().includes(query)
    )
  }

  const categoriesToShow = selectedCategory && selectedCategory !== 'all'
    ? [selectedCategory]
    : Object.keys(templatesByCategory).sort((a, b) => {
        const order = ['location_partner', 'referral_partner', 'channel_partner', 'contractor', 'relationship_partner', 'employee', 'payments', 'marketing']
        return order.indexOf(a) - order.indexOf(b)
      })

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search templates..."
          className="w-full pl-10 pr-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
        />
      </div>

      {categoriesToShow.map(category => {
        const config = CATEGORY_CONFIG[category] || { label: category, icon: Building, color: 'text-gray-400', bgColor: 'bg-gray-500' }
        const Icon = config.icon
        const categoryTemplates = filterTemplates(templatesByCategory[category] || [])
        const isExpanded = expandedCategories.has(category)
        const isReordering = reordering === category

        if (categoryTemplates.length === 0 && searchQuery) return null

        return (
          <div key={category} className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
            <button
              onClick={() => toggleCategory(category)}
              className="w-full flex items-center justify-between p-4 hover:bg-[#0A0F2C]/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 ${config.bgColor}/20 rounded-lg flex items-center justify-center`}>
                  <Icon className={`w-4 h-4 ${config.color}`} />
                </div>
                <span className="font-semibold text-white">{config.label}</span>
                <span className="text-[#64748B] text-sm px-2 py-0.5 bg-[#0A0F2C] rounded">
                  {categoryTemplates.length}
                </span>
                {isReordering && <RefreshCw className="w-4 h-4 text-[#0EA5E9] animate-spin" />}
              </div>
              <div className="flex items-center gap-2">
                {isExpanded && <span className="text-[#64748B] text-xs">Drag to reorder</span>}
                {isExpanded ? <ChevronDown className="w-5 h-5 text-[#64748B]" /> : <ChevronRight className="w-5 h-5 text-[#64748B]" />}
              </div>
            </button>

            {isExpanded && categoryTemplates.length > 0 && (
              <div className="border-t border-[#2D3B5F]">
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragStart={handleDragStart}
                  onDragEnd={(e) => handleDragEnd(e, category)}
                  modifiers={[restrictToVerticalAxis]}
                >
                  <SortableContext items={categoryTemplates.map(t => t.id)} strategy={verticalListSortingStrategy}>
                    {categoryTemplates.map((template) => (
                      <SortableTemplateItem
                        key={template.id}
                        template={template}
                        onEdit={() => onEditTemplate(template)}
                        onToggleEnabled={(enabled) => onToggleEnabled(template.id, enabled)}
                      />
                    ))}
                  </SortableContext>

                  <DragOverlay>
                    {activeTemplate && activeTemplate.category === category ? (
                      <div className="flex items-center gap-3 p-4 bg-[#1A1F3A] border border-[#0EA5E9] rounded-lg shadow-xl">
                        <GripVertical className="w-5 h-5 text-[#0EA5E9]" />
                        <span className="text-white font-medium">{activeTemplate.name}</span>
                      </div>
                    ) : null}
                  </DragOverlay>
                </DndContext>
              </div>
            )}

            {isExpanded && categoryTemplates.length === 0 && (
              <div className="border-t border-[#2D3B5F] p-8 text-center text-[#64748B]">
                {searchQuery ? 'No templates match your search' : 'No templates in this category'}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
