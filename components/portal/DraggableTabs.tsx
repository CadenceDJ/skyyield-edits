'use client'

import { useState, useEffect, useCallback, useRef, forwardRef, useImperativeHandle } from 'react'
import { GripVertical, FolderPlus, Folder, FolderOpen, ChevronDown, MoreVertical, Edit, Trash2 } from 'lucide-react'
import { LucideIcon } from 'lucide-react'
import CreateFolderModal from './CreateFolderModal'

export interface Tab {
  id: string
  label: string
  icon: LucideIcon
  permKey?: string
  folderId?: string | null
}

export interface TabFolder {
  id: string
  name: string
  tabs: string[]
  is_open: boolean
  sort_order: number
}

interface DraggableTabsProps {
  tabs: Tab[]
  activeTab: string
  onTabChange: (tabId: string) => void
  portalType: string
  userId?: string
  useApi?: boolean
  className?: string
  activeColor?: string
  showFolderButton?: boolean
}

export interface DraggableTabsRef {
  openCreateFolder: () => void
}

const DraggableTabs = forwardRef<DraggableTabsRef, DraggableTabsProps>(function DraggableTabs({
  tabs: initialTabs,
  activeTab,
  onTabChange,
  portalType,
  userId,
  useApi = false,
  className = '',
  activeColor = 'bg-[#0EA5E9]',
  showFolderButton = true,
}, ref) {
  const [tabs, setTabs] = useState<Tab[]>(initialTabs)
  const [folders, setFolders] = useState<TabFolder[]>([])
  const [draggedTab, setDraggedTab] = useState<string | null>(null)
  const [draggedFolder, setDraggedFolder] = useState<string | null>(null)
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null)
  const [orderLoaded, setOrderLoaded] = useState(false)
  const [showCreateFolder, setShowCreateFolder] = useState(false)
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null)
  const [editingFolderName, setEditingFolderName] = useState('')
  const [folderMenuOpen, setFolderMenuOpen] = useState<string | null>(null)
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const folderButtonRefs = useRef<Record<string, HTMLDivElement | null>>({})

  useImperativeHandle(ref, () => ({
    openCreateFolder: () => setShowCreateFolder(true),
  }))

  const storageKey = `${portalType}TabOrder${userId ? `-${userId}` : ''}`
  const foldersKey = `${portalType}TabFolders${userId ? `-${userId}` : ''}`

  // Close folder menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setFolderMenuOpen(null)
        setMenuPosition(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Load folders and tab order
  useEffect(() => {
    const loadData = async () => {
      try {
        let savedOrder: string[] | null = null
        let savedFolders: TabFolder[] = []

        if (useApi && userId) {
          // Load folders from API
          const foldersRes = await fetch(`/api/user/tab-folders?portalType=${portalType}`)
          if (foldersRes.ok) {
            const data = await foldersRes.json()
            savedFolders = data.data || []
          }

          // Load tab order from user preferences
          const orderRes = await fetch(`/api/user-preferences?userId=${userId}&key=tabOrder_${portalType}`)
          if (orderRes.ok) {
            const data = await orderRes.json()
            if (data.value) savedOrder = JSON.parse(data.value)
          }
        } else {
          // Load from localStorage
          const savedFoldersStr = localStorage.getItem(foldersKey)
          if (savedFoldersStr) savedFolders = JSON.parse(savedFoldersStr)

          const savedOrderStr = localStorage.getItem(storageKey)
          if (savedOrderStr) savedOrder = JSON.parse(savedOrderStr)
        }

        setFolders(savedFolders)

        // Apply folder assignments to tabs
        const tabsWithFolders = initialTabs.map(tab => {
          const folder = savedFolders.find(f => f.tabs.includes(tab.id))
          return { ...tab, folderId: folder?.id || null }
        })

        // Reorder tabs if we have saved order
        if (savedOrder?.length) {
          const reordered = savedOrder
            .map(id => tabsWithFolders.find(t => t.id === id))
            .filter(Boolean) as Tab[]

          // Add any tabs not in saved order
          tabsWithFolders.forEach(tab => {
            if (!reordered.find(t => t.id === tab.id)) reordered.push(tab)
          })

          setTabs(reordered)
        } else {
          setTabs(tabsWithFolders)
        }
      } catch (e) {
        console.error('Failed to load tab data:', e)
        setTabs(initialTabs)
      }
      setOrderLoaded(true)
    }

    loadData()
  }, [storageKey, foldersKey, useApi, userId, portalType, initialTabs])

  // Update tabs when initialTabs change
  useEffect(() => {
    if (orderLoaded) {
      const currentOrder = tabs.map(t => t.id)
      const newTabs = currentOrder
        .map(id => initialTabs.find(t => t.id === id))
        .filter(Boolean) as Tab[]

      initialTabs.forEach(tab => {
        if (!newTabs.find(t => t.id === tab.id)) {
          newTabs.push(tab)
        }
      })

      // Preserve folder assignments
      const updatedTabs = newTabs.map(tab => {
        const existingTab = tabs.find(t => t.id === tab.id)
        return { ...tab, folderId: existingTab?.folderId || null }
      })

      setTabs(updatedTabs)
    }
  }, [initialTabs, orderLoaded])

  // Save tab order
  const saveTabOrder = useCallback(async (newTabs: Tab[]) => {
    const orderIds = newTabs.map(t => t.id)
    try {
      if (useApi && userId) {
        await fetch('/api/user-preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, key: `tabOrder_${portalType}`, value: JSON.stringify(orderIds) })
        })
      } else {
        localStorage.setItem(storageKey, JSON.stringify(orderIds))
      }
    } catch (e) {
      console.error('Failed to save tab order:', e)
    }
  }, [storageKey, useApi, userId, portalType])

  // Save folders
  const saveFolders = useCallback(async (newFolders: TabFolder[]) => {
    try {
      if (useApi && userId) {
        for (const folder of newFolders) {
          await fetch('/api/user/tab-folders', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: folder.id, tabs: folder.tabs, is_open: folder.is_open, name: folder.name })
          })
        }
      } else {
        localStorage.setItem(foldersKey, JSON.stringify(newFolders))
      }
    } catch (e) {
      console.error('Failed to save folders:', e)
    }
  }, [foldersKey, useApi, userId])

  // Create folder
  const handleCreateFolder = async (name: string) => {
    const newFolder: TabFolder = {
      id: crypto.randomUUID(),
      name,
      tabs: [],
      is_open: true,
      sort_order: folders.length
    }

    if (useApi && userId) {
      const res = await fetch('/api/user/tab-folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, portalType })
      })
      if (res.ok) {
        const data = await res.json()
        newFolder.id = data.data.id
      }
    }

    setFolders(prev => [...prev, newFolder])
    if (!useApi) {
      localStorage.setItem(foldersKey, JSON.stringify([...folders, newFolder]))
    }
  }

  // Delete folder
  const handleDeleteFolder = async (folderId: string) => {
    // Remove tabs from folder
    setTabs(prev => prev.map(t => t.folderId === folderId ? { ...t, folderId: null } : t))

    if (useApi && userId) {
      await fetch(`/api/user/tab-folders?id=${folderId}`, { method: 'DELETE' })
    }

    const updated = folders.filter(f => f.id !== folderId)
    setFolders(updated)
    if (!useApi) localStorage.setItem(foldersKey, JSON.stringify(updated))
    setFolderMenuOpen(null)
    setMenuPosition(null)
  }

  // Rename folder
  const handleRenameFolder = async (folderId: string, newName: string) => {
    if (!newName.trim()) {
      setEditingFolderId(null)
      return
    }

    const updated = folders.map(f => f.id === folderId ? { ...f, name: newName.trim() } : f)
    setFolders(updated)

    if (useApi && userId) {
      await fetch('/api/user/tab-folders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: folderId, name: newName.trim() })
      })
    } else {
      localStorage.setItem(foldersKey, JSON.stringify(updated))
    }

    setEditingFolderId(null)
  }

  // Toggle folder open/closed
  const toggleFolder = (folderId: string) => {
    const updated = folders.map(f => f.id === folderId ? { ...f, is_open: !f.is_open } : f)
    setFolders(updated)
    saveFolders(updated)
  }

  // Drag handlers
  const handleDragStart = (e: React.DragEvent, tabId: string) => {
    setDraggedTab(tabId)
    e.dataTransfer.effectAllowed = 'move'
    const target = e.target as HTMLElement
    e.dataTransfer.setDragImage(target, target.offsetWidth / 2, target.offsetHeight / 2)
  }

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    if (targetId !== draggedTab) setDragOverTarget(targetId)
  }

  const handleDragLeave = () => setDragOverTarget(null)

  const handleDrop = (e: React.DragEvent, targetId: string, isFolder = false) => {
    e.preventDefault()
    if (draggedFolder) return  // Folder drag is handled by handleFolderDrop
    if (!draggedTab) return

    if (isFolder) {
      // Drop tab into folder
      const folderId = targetId.replace('folder-', '')

      // Update folders
      const updatedFolders = folders.map(f => {
        if (f.id === folderId && !f.tabs.includes(draggedTab)) {
          return { ...f, tabs: [...f.tabs, draggedTab] }
        }
        if (f.id !== folderId && f.tabs.includes(draggedTab)) {
          return { ...f, tabs: f.tabs.filter(id => id !== draggedTab) }
        }
        return f
      })
      setFolders(updatedFolders)
      saveFolders(updatedFolders)

      // Update tab's folderId
      setTabs(prev => prev.map(t => t.id === draggedTab ? { ...t, folderId } : t))

    } else if (targetId === 'root-drop-zone') {
      // Drop tab out of folder to root
      const updatedFolders = folders.map(f => ({
        ...f,
        tabs: f.tabs.filter(id => id !== draggedTab)
      }))
      setFolders(updatedFolders)
      saveFolders(updatedFolders)

      setTabs(prev => prev.map(t => t.id === draggedTab ? { ...t, folderId: null } : t))

    } else {
      // Reorder tabs
      const newTabs = [...tabs]
      const draggedIndex = newTabs.findIndex(t => t.id === draggedTab)
      const targetIndex = newTabs.findIndex(t => t.id === targetId)

      if (draggedIndex !== -1 && targetIndex !== -1) {
        const [removed] = newTabs.splice(draggedIndex, 1)
        newTabs.splice(targetIndex, 0, removed)
        setTabs(newTabs)
        saveTabOrder(newTabs)
      }
    }

    setDraggedTab(null)
    setDragOverTarget(null)
  }

  const handleDragEnd = () => {
    setDraggedTab(null)
    setDragOverTarget(null)
  }

  // Folder drag handlers
  const handleFolderDragStart = (e: React.DragEvent, folderId: string) => {
    setDraggedFolder(folderId)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', `folder:${folderId}`)
    const target = e.target as HTMLElement
    e.dataTransfer.setDragImage(target, target.offsetWidth / 2, target.offsetHeight / 2)
  }

  const handleFolderDragOver = (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (draggedFolder && targetFolderId !== draggedFolder) {
      setDragOverTarget(`folder-reorder-${targetFolderId}`)
    }
  }

  const handleFolderDrop = (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (!draggedFolder || draggedFolder === targetFolderId) {
      setDraggedFolder(null)
      setDragOverTarget(null)
      return
    }

    const newFolders = [...folders]
    const draggedIndex = newFolders.findIndex(f => f.id === draggedFolder)
    const targetIndex = newFolders.findIndex(f => f.id === targetFolderId)

    if (draggedIndex !== -1 && targetIndex !== -1) {
      const [removed] = newFolders.splice(draggedIndex, 1)
      newFolders.splice(targetIndex, 0, removed)

      // Update sort_order
      newFolders.forEach((f, i) => { f.sort_order = i })

      setFolders(newFolders)
      saveFolders(newFolders)
    }

    setDraggedFolder(null)
    setDragOverTarget(null)
  }

  const handleFolderDragEnd = () => {
    setDraggedFolder(null)
    setDragOverTarget(null)
  }

  // Get root tabs (not in any folder)
  const rootTabs = tabs.filter(t => !t.folderId)

  // Compute dropdown position in viewport coords (for fixed positioning)
  const getDropdownPosition = (folderId: string) => {
    const btn = folderButtonRefs.current[folderId]
    if (!btn) return null
    const btnRect = btn.getBoundingClientRect()
    return {
      top: btnRect.bottom + 4,
      left: btnRect.left,
    }
  }

  return (
    <>
      <div ref={wrapperRef} className={`relative ${className}`}>
        {/* Scrollable tab bar */}
        <div
          className="flex gap-1 overflow-x-auto scrollbar-hide pb-2"
          onDragOver={(e) => { e.preventDefault(); setDragOverTarget('root-drop-zone') }}
          onDragLeave={() => setDragOverTarget(null)}
          onDrop={(e) => handleDrop(e, 'root-drop-zone')}
        >
          {/* Folders */}
          {folders.map(folder => {
            const folderTabs = tabs.filter(t => folder.tabs.includes(t.id))
            const hasActiveTab = folderTabs.some(t => t.id === activeTab)
            const isEditing = editingFolderId === folder.id
            const isMenuOpen = folderMenuOpen === folder.id

            return (
              <div
                key={folder.id}
                ref={el => { folderButtonRefs.current[folder.id] = el }}
                className={`relative shrink-0 ${draggedFolder === folder.id ? 'opacity-50 scale-95' : ''} ${
                  dragOverTarget === `folder-reorder-${folder.id}` ? 'ring-2 ring-[#0EA5E9] ring-offset-2 ring-offset-[#0A0F2C] rounded-lg' : ''
                }`}
                draggable
                onDragStart={(e) => handleFolderDragStart(e, folder.id)}
                onDragEnd={handleFolderDragEnd}
                onDragOver={(e) => {
                  if (draggedFolder) {
                    handleFolderDragOver(e, folder.id)
                  } else {
                    handleDragOver(e, `folder-${folder.id}`)
                  }
                }}
                onDrop={(e) => {
                  if (draggedFolder) {
                    handleFolderDrop(e, folder.id)
                  } else {
                    handleDrop(e, `folder-${folder.id}`, true)
                  }
                }}
              >
                {/* Folder Button */}
                <div
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer ${
                    hasActiveTab ? `${activeColor} text-white` : 'text-[#94A3B8] hover:text-white hover:bg-[#1A1F3A]'
                  } ${dragOverTarget === `folder-${folder.id}` ? 'ring-2 ring-[#0EA5E9] ring-offset-2 ring-offset-[#0A0F2C]' : ''}`}
                >
                  <div onClick={() => !isEditing && toggleFolder(folder.id)} className="flex items-center gap-2">
                    <GripVertical className="w-3 h-3 opacity-40 cursor-grab active:cursor-grabbing" />
                    {folder.is_open ? <FolderOpen className="w-4 h-4" /> : <Folder className="w-4 h-4" />}

                    {isEditing ? (
                      <input
                        type="text"
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                        onBlur={() => handleRenameFolder(folder.id, editingFolderName)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameFolder(folder.id, editingFolderName)
                          if (e.key === 'Escape') setEditingFolderId(null)
                        }}
                        className="w-24 px-1 py-0.5 bg-[#0A0F2C] border border-[#0EA5E9] rounded text-white text-sm focus:outline-none"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <span>{folder.name}</span>
                    )}

                    {folderTabs.length > 0 && (
                      <span className="px-1.5 py-0.5 bg-[#0A0F2C] rounded text-xs">{folderTabs.length}</span>
                    )}

                    <ChevronDown className={`w-3 h-3 transition-transform ${folder.is_open ? 'rotate-180' : ''}`} />
                  </div>

                  {/* Folder Menu Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      if (isMenuOpen) {
                        setFolderMenuOpen(null)
                        setMenuPosition(null)
                      } else {
                        const rect = e.currentTarget.getBoundingClientRect()
                        setMenuPosition({ top: rect.bottom + 4, left: rect.right - 128 })
                        setFolderMenuOpen(folder.id)
                      }
                    }}
                    className="p-0.5 hover:bg-white/10 rounded opacity-60 hover:opacity-100"
                  >
                    <MoreVertical className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )
          })}

          {/* Root Tabs (not in folders) */}
          {rootTabs.map(tab => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                draggable
                onDragStart={(e) => handleDragStart(e, tab.id)}
                onDragOver={(e) => handleDragOver(e, tab.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, tab.id)}
                onDragEnd={handleDragEnd}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all cursor-grab active:cursor-grabbing ${
                  activeTab === tab.id ? `${activeColor} text-white` : 'text-[#94A3B8] hover:text-white hover:bg-[#1A1F3A]'
                } ${draggedTab === tab.id ? 'opacity-50 scale-95' : ''} ${
                  dragOverTarget === tab.id ? 'ring-2 ring-[#0EA5E9] ring-offset-2 ring-offset-[#0A0F2C]' : ''
                }`}
              >
                <GripVertical className="w-3 h-3 opacity-40" />
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            )
          })}

          {/* Create Folder Button */}
          {showFolderButton && (
            <button
              onClick={() => setShowCreateFolder(true)}
              className="flex items-center gap-2 px-3 py-2 text-[#64748B] hover:text-white hover:bg-[#1A1F3A] rounded-lg transition-colors whitespace-nowrap"
              title="Create folder"
            >
              <FolderPlus className="w-4 h-4" />
              <span className="text-sm">Add Folder</span>
            </button>
          )}
        </div>

      </div>

      {/* Folder tab dropdowns — fixed positioning to render over everything */}
      {folders.filter(f => f.is_open).map(folder => {
        const folderTabs = tabs.filter(t => folder.tabs.includes(t.id))
        const pos = getDropdownPosition(folder.id)
        if (!pos) return null

        return (
          <div
            key={`dropdown-${folder.id}`}
            className="fixed z-[60] min-w-[200px] bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg shadow-xl p-1"
            style={{ top: pos.top, left: pos.left }}
          >
            {folderTabs.length > 0 ? folderTabs.map(tab => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, tab.id)}
                  onDragEnd={handleDragEnd}
                  onClick={() => onTabChange(tab.id)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors cursor-grab active:cursor-grabbing ${
                    activeTab === tab.id ? `${activeColor} text-white` : 'text-[#94A3B8] hover:text-white hover:bg-[#0A0F2C]'
                  }`}
                >
                  <GripVertical className="w-3 h-3 opacity-40" />
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              )
            }) : (
              <div className="px-3 py-4 text-center text-[#64748B] text-sm">
                Drag tabs here
              </div>
            )}
          </div>
        )
      })}

      {/* Folder context menu — fixed positioning */}
      {folderMenuOpen && menuPosition && (
        <div
          ref={menuRef}
          className="fixed w-32 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg shadow-xl z-[70] overflow-hidden"
          style={{ top: menuPosition.top, left: menuPosition.left }}
        >
          <button
            onClick={(e) => {
              e.stopPropagation()
              const folder = folders.find(f => f.id === folderMenuOpen)
              if (folder) {
                setEditingFolderId(folder.id)
                setEditingFolderName(folder.name)
              }
              setFolderMenuOpen(null)
              setMenuPosition(null)
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-white text-sm hover:bg-[#0A0F2C] transition-colors"
          >
            <Edit className="w-3 h-3" /> Rename
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              handleDeleteFolder(folderMenuOpen)
              setMenuPosition(null)
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-red-400 text-sm hover:bg-red-500/10 transition-colors"
          >
            <Trash2 className="w-3 h-3" /> Delete
          </button>
        </div>
      )}

      {/* Create Folder Modal */}
      <CreateFolderModal
        isOpen={showCreateFolder}
        onClose={() => setShowCreateFolder(false)}
        onSubmit={handleCreateFolder}
      />
    </>
  )
})

export default DraggableTabs
