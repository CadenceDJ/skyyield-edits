'use client'

import { useState, useEffect, useRef } from 'react'
import {
  ChevronDown, ChevronRight, Mail, MessageSquare, Bell, Smartphone,
  Edit, Plus, Search, GripVertical, Trash2, Check, X
} from 'lucide-react'
import { TemplateEditor } from './TemplateEditor'
import { TestNotification } from './TestNotification'
import { toast } from 'sonner'

interface Template {
  id: string
  notification_key: string
  name: string
  description?: string
  category: string
  notification_type: string
  trigger_type?: string
  partner_type?: string
  email_enabled: boolean
  sms_enabled: boolean
  push_enabled: boolean
  in_app_enabled: boolean
  creates_task: boolean
  is_active: boolean
  is_system: boolean
  display_order: number
}

const CATEGORIES = [
  { id: 'location_partner', label: 'Location Partners', color: 'bg-emerald-500', shortLabel: 'LP' },
  { id: 'referral_partner', label: 'Referral Partners', color: 'bg-purple-500', shortLabel: 'RP' },
  { id: 'channel_partner', label: 'Channel Partners', color: 'bg-blue-500', shortLabel: 'CP' },
  { id: 'relationship_partner', label: 'Relationship Partners', color: 'bg-indigo-500', shortLabel: 'REL' },
  { id: 'contractor', label: 'Contractors', color: 'bg-orange-500', shortLabel: 'CON' },
  { id: 'employee', label: 'Employees', color: 'bg-pink-500', shortLabel: 'EMP' },
  { id: 'payment', label: 'Payment', color: 'bg-green-500', shortLabel: 'PAY' },
  { id: 'system', label: 'System', color: 'bg-slate-500', shortLabel: 'SYS' },
  { id: 'marketing', label: 'Marketing', color: 'bg-rose-500', shortLabel: 'MKT' },
]

export function TemplateList() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [expandedCategories, setExpandedCategories] = useState<string[]>([])
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [testingTemplate, setTestingTemplate] = useState<Template | null>(null)
  const [hasUnsavedOrder, setHasUnsavedOrder] = useState(false)
  const [savingOrder, setSavingOrder] = useState(false)
  const [deletingTemplate, setDeletingTemplate] = useState<Template | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  // Drag state
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const dragNode = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    fetchTemplates()
  }, [])

  const fetchTemplates = async () => {
    try {
      const res = await fetch('/api/admin/notifications/templates')
      const data = await res.json()
      const sorted = (data.templates || []).sort((a: Template, b: Template) => {
        if (a.category !== b.category) return a.category.localeCompare(b.category)
        return (a.display_order || 0) - (b.display_order || 0)
      })
      setTemplates(sorted)
    } catch (err) {
      console.error('Failed to fetch templates:', err)
    } finally {
      setLoading(false)
    }
  }

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories(prev =>
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    )
  }

  const expandAll = () => setExpandedCategories(CATEGORIES.map(c => c.id))
  const collapseAll = () => setExpandedCategories([])

  // ==================== DRAG AND DROP ====================

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, template: Template) => {
    setDraggedId(template.id)
    dragNode.current = e.currentTarget

    // Required for Firefox
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', template.id)

    // Add styling after a brief delay (so drag image captures properly)
    setTimeout(() => {
      if (dragNode.current) {
        dragNode.current.style.opacity = '0.5'
      }
    }, 0)
  }

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>, template: Template) => {
    e.preventDefault()
    if (template.id !== draggedId) {
      setDragOverId(template.id)
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    // Only clear if we're leaving the element (not entering a child)
    if (e.currentTarget === e.target) {
      setDragOverId(null)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetTemplate: Template) => {
    e.preventDefault()

    if (!draggedId || draggedId === targetTemplate.id) {
      resetDragState()
      return
    }

    const draggedTemplate = templates.find(t => t.id === draggedId)
    if (!draggedTemplate) {
      resetDragState()
      return
    }

    // Only allow reordering within same category
    if (draggedTemplate.category !== targetTemplate.category) {
      toast.error('Cannot move templates between categories')
      resetDragState()
      return
    }

    // Get templates in this category
    const categoryTemplates = templates
      .filter(t => t.category === targetTemplate.category)
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))

    const otherTemplates = templates.filter(t => t.category !== targetTemplate.category)

    // Find indices
    const draggedIndex = categoryTemplates.findIndex(t => t.id === draggedId)
    const targetIndex = categoryTemplates.findIndex(t => t.id === targetTemplate.id)

    // Remove dragged item and insert at new position
    const newCategoryTemplates = [...categoryTemplates]
    const [removed] = newCategoryTemplates.splice(draggedIndex, 1)
    newCategoryTemplates.splice(targetIndex, 0, removed)

    // Update display_order
    const updatedCategoryTemplates = newCategoryTemplates.map((t, index) => ({
      ...t,
      display_order: index + 1
    }))

    // Merge back
    const newTemplates = [...otherTemplates, ...updatedCategoryTemplates].sort((a, b) => {
      if (a.category !== b.category) return a.category.localeCompare(b.category)
      return (a.display_order || 0) - (b.display_order || 0)
    })

    setTemplates(newTemplates)
    setHasUnsavedOrder(true)
    resetDragState()
  }

  const handleDragEnd = () => {
    resetDragState()
  }

  const resetDragState = () => {
    if (dragNode.current) {
      dragNode.current.style.opacity = '1'
    }
    setDraggedId(null)
    setDragOverId(null)
    dragNode.current = null
  }

  // ==================== SAVE ORDER ====================

  const saveOrder = async () => {
    setSavingOrder(true)
    try {
      const orderUpdates = templates.map(t => ({
        id: t.id,
        display_order: t.display_order
      }))

      const res = await fetch('/api/admin/notifications/templates/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates: orderUpdates })
      })

      if (!res.ok) throw new Error('Failed to save order')

      toast.success('Template order saved')
      setHasUnsavedOrder(false)
    } catch (err) {
      toast.error('Failed to save order')
      console.error(err)
    } finally {
      setSavingOrder(false)
    }
  }

  const cancelOrderChanges = () => {
    fetchTemplates()
    setHasUnsavedOrder(false)
  }

  // ==================== DELETE ====================

  const handleDeleteTemplate = async () => {
    if (!deletingTemplate) return

    setDeleteLoading(true)
    try {
      const res = await fetch(`/api/admin/notifications/templates/${deletingTemplate.id}`, {
        method: 'DELETE'
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to delete template')
      }

      toast.success(`Template "${deletingTemplate.name}" deleted`)
      setDeletingTemplate(null)
      fetchTemplates()
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete template')
    } finally {
      setDeleteLoading(false)
    }
  }

  // ==================== FILTERING ====================

  const filteredTemplates = templates.filter(t => {
    // Filter by active status
    if (!showInactive && !t.is_active) return false

    // Filter by search
    if (search) {
      return t.name.toLowerCase().includes(search.toLowerCase()) ||
             t.notification_key.toLowerCase().includes(search.toLowerCase())
    }
    return true
  })

  const groupedTemplates = CATEGORIES.reduce((acc, cat) => {
    acc[cat.id] = filteredTemplates
      .filter(t => t.category === cat.id || t.partner_type === cat.id)
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
    return acc
  }, {} as Record<string, Template[]>)

  if (loading) {
    return <div className="text-slate-400">Loading templates...</div>
  }

  return (
    <div className="space-y-4">
      {/* Search, Expand/Collapse, Add */}
      <div className="flex gap-4 items-center">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowInactive(!showInactive)}
            className={`px-3 py-2 text-sm rounded-lg transition-colors ${
              showInactive
                ? 'bg-sky-600 text-white'
                : 'bg-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            {showInactive ? 'Showing All' : 'Show Inactive'}
          </button>
          <button
            onClick={expandAll}
            className="px-3 py-2 text-sm text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
          >
            Expand All
          </button>
          <button
            onClick={collapseAll}
            className="px-3 py-2 text-sm text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
          >
            Collapse All
          </button>
        </div>

        <button
          onClick={() => setEditingTemplate({ id: 'new' } as Template)}
          className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Template
        </button>
      </div>

      {/* Unsaved Order Banner */}
      {hasUnsavedOrder && (
        <div className="flex items-center justify-between p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
          <span className="text-amber-400 text-sm">You have unsaved order changes</span>
          <div className="flex items-center gap-2">
            <button
              onClick={cancelOrderChanges}
              disabled={savingOrder}
              className="flex items-center gap-1 px-3 py-1 text-sm text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors"
            >
              <X className="w-4 h-4" />
              Cancel
            </button>
            <button
              onClick={saveOrder}
              disabled={savingOrder}
              className="flex items-center gap-1 px-3 py-1 text-sm bg-amber-500 hover:bg-amber-400 text-black rounded transition-colors"
            >
              <Check className="w-4 h-4" />
              {savingOrder ? 'Saving...' : 'Save Order'}
            </button>
          </div>
        </div>
      )}

      {/* Categories */}
      <div className="space-y-2">
        {CATEGORIES.map((category) => {
          const categoryTemplates = groupedTemplates[category.id] || []
          const isExpanded = expandedCategories.includes(category.id)
          const activeCount = categoryTemplates.filter(t => t.is_active).length

          return (
            <div key={category.id} className="bg-slate-800/50 rounded-lg overflow-hidden">
              {/* Category Header */}
              <button
                onClick={() => toggleCategory(category.id)}
                className="w-full flex items-center justify-between p-4 hover:bg-slate-800 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                  <div className={`w-3 h-3 rounded-full ${category.color}`} />
                  <span className="font-medium text-white">{category.label}</span>
                  <span className="px-2 py-0.5 text-xs bg-slate-700 text-slate-300 rounded">
                    {category.shortLabel}
                  </span>
                  <span className="text-sm text-slate-400">
                    ({activeCount}/{categoryTemplates.length})
                  </span>
                </div>
              </button>

              {/* Templates */}
              {isExpanded && categoryTemplates.length > 0 && (
                <div className="border-t border-slate-700">
                  {categoryTemplates.map((template) => {
                    const isDragging = draggedId === template.id
                    const isDragOver = dragOverId === template.id

                    return (
                      <div
                        key={template.id}
                        draggable={true}
                        onDragStart={(e) => handleDragStart(e, template)}
                        onDragEnter={(e) => handleDragEnter(e, template)}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, template)}
                        onDragEnd={handleDragEnd}
                        className={`
                          flex items-center p-4
                          border-b border-slate-700/50 last:border-0
                          transition-all duration-150 select-none
                          ${isDragging ? 'opacity-50 bg-slate-700/50' : 'hover:bg-slate-800/50'}
                          ${isDragOver ? 'border-t-2 border-t-sky-500 bg-sky-500/10' : ''}
                        `}
                      >
                        {/* Drag Handle */}
                        <div
                          className="cursor-grab active:cursor-grabbing p-1 mr-2 hover:bg-slate-700 rounded"
                          title="Drag to reorder"
                        >
                          <GripVertical className="w-4 h-4 text-slate-500 hover:text-slate-300" />
                        </div>

                        {/* Channel Icons */}
                        <div className="flex items-center gap-1 mr-3">
                          <Mail className={`w-4 h-4 ${template.email_enabled ? 'text-sky-400' : 'text-slate-600'}`} />
                          <MessageSquare className={`w-4 h-4 ${template.sms_enabled ? 'text-emerald-400' : 'text-slate-600'}`} />
                          <Smartphone className={`w-4 h-4 ${template.push_enabled ? 'text-purple-400' : 'text-slate-600'}`} />
                          <Bell className={`w-4 h-4 ${template.in_app_enabled ? 'text-amber-400' : 'text-slate-600'}`} />
                        </div>

                        {/* Template Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-white">{template.name}</span>
                            <span className="text-xs text-slate-500 font-mono">{template.notification_key}</span>

                            {template.creates_task && (
                              <span className="px-2 py-0.5 text-xs bg-amber-500/20 text-amber-400 rounded">
                                ⚡ Task
                              </span>
                            )}
                            {template.is_system && (
                              <span className="px-2 py-0.5 text-xs bg-slate-500/20 text-slate-400 rounded">
                                System
                              </span>
                            )}
                            {template.is_active ? (
                              <span className="px-2 py-0.5 text-xs bg-emerald-500/20 text-emerald-400 rounded">
                                Enabled
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-xs bg-red-500/20 text-red-400 rounded">
                                Disabled
                              </span>
                            )}
                          </div>
                          {template.trigger_type && (
                            <p className="text-sm text-slate-400 mt-1 truncate">
                              {template.trigger_type}{template.description ? ` - ${template.description}` : ''}
                            </p>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1 ml-4">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setTestingTemplate(template)
                            }}
                            className="px-3 py-1 text-sm text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors"
                          >
                            Test
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingTemplate(template)
                            }}
                            className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {!template.is_system && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setDeletingTemplate(template)
                              }}
                              className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded transition-colors"
                              title="Delete template"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {isExpanded && categoryTemplates.length === 0 && (
                <div className="p-4 text-sm text-slate-500 border-t border-slate-700">
                  No templates in this category
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Modals */}
      {editingTemplate && (
        <TemplateEditor
          template={editingTemplate.id === 'new' ? null : editingTemplate}
          onClose={() => setEditingTemplate(null)}
          onSave={() => {
            setEditingTemplate(null)
            fetchTemplates()
          }}
        />
      )}

      {testingTemplate && (
        <TestNotification
          template={testingTemplate}
          onClose={() => setTestingTemplate(null)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingTemplate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-lg p-6 max-w-md w-full mx-4 border border-slate-700">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-500/20 rounded-full flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-400" />
              </div>
              <h3 className="text-lg font-semibold text-white">Delete Template</h3>
            </div>
            <p className="text-slate-400 mb-2">
              Are you sure you want to delete this template?
            </p>
            <p className="text-white font-medium mb-1">{deletingTemplate.name}</p>
            <p className="text-slate-500 text-sm font-mono mb-6">{deletingTemplate.notification_key}</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeletingTemplate(null)}
                disabled={deleteLoading}
                className="px-4 py-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteTemplate}
                disabled={deleteLoading}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors disabled:opacity-50"
              >
                {deleteLoading ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
