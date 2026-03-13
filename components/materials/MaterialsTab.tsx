'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Filter,
  Grid3X3,
  List,
  Plus,
  FileText,
  Video,
  Image,
  File,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  Loader2,
  ChevronDown,
  Star,
  Eye,
  AlertCircle,
  RefreshCw,
  Check,
  Users,
} from 'lucide-react'
import DocumentPreviewModal from './DocumentPreviewModal'
import MaterialFormModal from './MaterialFormModal'

interface Material {
  id: string
  title: string
  description?: string
  type: string
  category?: string
  url?: string
  file_path?: string
  file_type?: string
  file_size?: number
  thumbnail_url?: string
  partner_types?: string[]
  is_required?: boolean
  is_active?: boolean
  created_at?: string
  updated_at?: string
}

interface MaterialsTabProps {
  isAdmin?: boolean
  partnerType?: string
}

const CATEGORIES = [
  'All Categories',
  'Sales Materials',
  'Training',
  'Product Information',
  'Marketing',
  'Legal & Compliance',
  'Onboarding',
  'Technical Documentation',
  'Other',
]

const TYPES = [
  { value: 'all', label: 'All Types' },
  { value: 'document', label: 'Documents' },
  { value: 'video', label: 'Videos' },
  { value: 'image', label: 'Images' },
  { value: 'other', label: 'Other' },
]

const PARTNER_TYPE_FILTERS = [
  { value: 'location', label: 'Location Partners' },
  { value: 'referral', label: 'Referral Partners' },
  { value: 'channel', label: 'Channel Partners' },
  { value: 'relationship', label: 'Relationship Partners' },
  { value: 'contractor', label: 'Contractors' },
  { value: 'employee', label: 'Employees' },
  { value: 'store_customer', label: 'Store Customers' },
  { value: 'calculator_subscriber', label: 'Calculator Subscribers' },
  { value: '_unassigned', label: 'Unassigned' },
]

export default function MaterialsTab({ isAdmin = false, partnerType }: MaterialsTabProps) {
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All Categories')
  const [selectedType, setSelectedType] = useState('all')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [showFilters, setShowFilters] = useState(false)
  const [showRequiredOnly, setShowRequiredOnly] = useState(false)
  const [selectedPartnerTypes, setSelectedPartnerTypes] = useState<string[]>([])
  const [showPartnerTypeDropdown, setShowPartnerTypeDropdown] = useState(false)

  // Modal states
  const [previewMaterial, setPreviewMaterial] = useState<Material | null>(null)
  const [previewSignedUrl, setPreviewSignedUrl] = useState<string | undefined>()
  const [editMaterial, setEditMaterial] = useState<Material | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchMaterials = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const params = new URLSearchParams()
      if (partnerType) params.append('partnerType', partnerType)
      if (!isAdmin) params.append('activeOnly', 'true')

      const response = await fetch(`/api/materials?${params.toString()}`)
      if (!response.ok) {
        throw new Error('Failed to fetch materials')
      }

      const data = await response.json()
      setMaterials(data.materials || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load materials')
    } finally {
      setLoading(false)
    }
  }, [partnerType, isAdmin])

  useEffect(() => {
    fetchMaterials()
  }, [fetchMaterials])

  const getSignedUrl = async (material: Material): Promise<string | undefined> => {
    if (!material.file_path) return material.url

    try {
      const response = await fetch('/api/materials/signed-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: material.file_path }),
      })

      if (!response.ok) throw new Error('Failed to get signed URL')

      const data = await response.json()
      return data.signedUrl
    } catch {
      return material.url
    }
  }

  const handlePreview = async (material: Material) => {
    const signedUrl = await getSignedUrl(material)
    setPreviewSignedUrl(signedUrl)
    setPreviewMaterial(material)
  }

  const handleDownload = async (material: Material) => {
    const url = await getSignedUrl(material)
    if (url) {
      const link = document.createElement('a')
      link.href = url
      link.download = material.title || 'download'
      link.target = '_blank'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  const handleSave = async (materialData: Partial<Material>) => {
    const isEditing = !!materialData.id

    const response = await fetch('/api/materials', {
      method: isEditing ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(materialData),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to save material')
    }

    await fetchMaterials()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this material?')) return

    try {
      setDeletingId(id)

      const response = await fetch(`/api/materials?id=${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Failed to delete material')
      }

      await fetchMaterials()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete material')
    } finally {
      setDeletingId(null)
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'video':
        return <Video className="w-5 h-5" />
      case 'image':
        return <Image className="w-5 h-5" />
      case 'document':
        return <FileText className="w-5 h-5" />
      default:
        return <File className="w-5 h-5" />
    }
  }

  const getTypeColor = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'video':
        return 'text-[#0EA5E9]'
      case 'image':
        return 'text-[#10F981]'
      case 'document':
        return 'text-red-400'
      default:
        return 'text-[#94A3B8]'
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return ''
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  // Helper to check if material is unassigned (no partner types)
  const isUnassigned = (material: Material) => {
    return !material.partner_types || material.partner_types.length === 0
  }

  // Helper to toggle partner type selection
  const togglePartnerType = (type: string) => {
    setSelectedPartnerTypes(prev =>
      prev.includes(type)
        ? prev.filter(t => t !== type)
        : [...prev, type]
    )
  }

  // Get partner type filter button text
  const getPartnerTypeButtonText = () => {
    if (selectedPartnerTypes.length === 0) return 'All Partner Types'
    if (selectedPartnerTypes.length === 1) {
      const selected = PARTNER_TYPE_FILTERS.find(p => p.value === selectedPartnerTypes[0])
      return selected?.label || '1 type selected'
    }
    return `${selectedPartnerTypes.length} types selected`
  }

  // Filter materials
  const filteredMaterials = materials.filter((material) => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      if (
        !material.title.toLowerCase().includes(query) &&
        !material.description?.toLowerCase().includes(query)
      ) {
        return false
      }
    }

    if (selectedCategory !== 'All Categories' && material.category !== selectedCategory) {
      return false
    }

    if (selectedType !== 'all' && material.type !== selectedType) {
      return false
    }

    if (showRequiredOnly && !material.is_required) {
      return false
    }

    // Partner type filter
    if (selectedPartnerTypes.length > 0) {
      const includesUnassigned = selectedPartnerTypes.includes('_unassigned')
      const otherSelectedTypes = selectedPartnerTypes.filter(t => t !== '_unassigned')

      // Check if material matches any selected type
      const materialTypes = material.partner_types || []

      if (includesUnassigned && isUnassigned(material)) {
        return true
      }

      if (otherSelectedTypes.length > 0) {
        // Check if material has any of the selected partner types
        const hasMatchingType = otherSelectedTypes.some(selectedType =>
          materialTypes.includes(selectedType)
        )
        if (hasMatchingType) return true
      }

      // If we have selected types but material doesn't match any, exclude it
      if (!includesUnassigned || !isUnassigned(material)) {
        return false
      }
    }

    return true
  })

  // Sort: required first, then by title
  const sortedMaterials = [...filteredMaterials].sort((a, b) => {
    if (a.is_required && !b.is_required) return -1
    if (!a.is_required && b.is_required) return 1
    return a.title.localeCompare(b.title)
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <p className="text-red-400">{error}</p>
        <button
          onClick={fetchMaterials}
          className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/90 flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Partner Materials</h2>
          <p className="text-sm text-[#94A3B8]">
            {filteredMaterials.length} material{filteredMaterials.length !== 1 ? 's' : ''} available
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/90 flex items-center gap-2 self-start"
          >
            <Plus className="w-4 h-4" />
            Add Material
          </button>
        )}
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search materials..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] focus:border-transparent"
          />
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 rounded-lg border flex items-center gap-2 transition-colors ${
              showFilters || selectedCategory !== 'All Categories' || selectedType !== 'all' || showRequiredOnly || selectedPartnerTypes.length > 0
                ? 'bg-[#0EA5E9]/10 border-[#0EA5E9] text-[#0EA5E9]'
                : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:text-white'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
            {(selectedCategory !== 'All Categories' || selectedType !== 'all' || showRequiredOnly || selectedPartnerTypes.length > 0) && (
              <span className="px-1.5 py-0.5 bg-[#0EA5E9] text-white text-xs rounded-full">
                {[
                  selectedCategory !== 'All Categories' ? 1 : 0,
                  selectedType !== 'all' ? 1 : 0,
                  showRequiredOnly ? 1 : 0,
                  selectedPartnerTypes.length > 0 ? 1 : 0,
                ].reduce((a, b) => a + b, 0)}
              </span>
            )}
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>

          <div className="flex rounded-lg border border-[#2D3B5F] overflow-hidden">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#0EA5E9] text-white'
                  : 'bg-[#1A1F3A] text-[#94A3B8] hover:text-white'
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#0EA5E9] text-white'
                  : 'bg-[#1A1F3A] text-[#94A3B8] hover:text-white'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="flex flex-wrap gap-3 p-4 bg-[#1A1F3A] rounded-lg border border-[#2D3B5F]">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]"
          >
            {TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>

          {/* Partner Type Multi-Select Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowPartnerTypeDropdown(!showPartnerTypeDropdown)}
              className={`px-3 py-2 bg-[#0F1629] border rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] flex items-center gap-2 min-w-[180px] ${
                selectedPartnerTypes.length > 0 ? 'border-[#0EA5E9]' : 'border-[#2D3B5F]'
              }`}
            >
              <Users className="w-4 h-4 text-[#64748B]" />
              <span className={`flex-1 text-left text-sm ${selectedPartnerTypes.length > 0 ? 'text-white' : 'text-[#94A3B8]'}`}>
                {getPartnerTypeButtonText()}
              </span>
              <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform ${showPartnerTypeDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showPartnerTypeDropdown && (
              <>
                {/* Backdrop to close dropdown */}
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setShowPartnerTypeDropdown(false)}
                />
                {/* Dropdown menu */}
                <div className="absolute top-full left-0 mt-1 w-64 bg-[#0F1629] border border-[#2D3B5F] rounded-lg shadow-xl z-20 py-1 max-h-80 overflow-y-auto">
                  {PARTNER_TYPE_FILTERS.map((type) => (
                    <label
                      key={type.value}
                      className="flex items-center gap-3 px-3 py-2 hover:bg-[#1A1F3A] cursor-pointer transition-colors"
                    >
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                          selectedPartnerTypes.includes(type.value)
                            ? 'bg-[#0EA5E9] border-[#0EA5E9]'
                            : 'border-[#2D3B5F] bg-transparent'
                        }`}
                      >
                        {selectedPartnerTypes.includes(type.value) && (
                          <Check className="w-3 h-3 text-white" />
                        )}
                      </div>
                      <span className="text-sm text-[#94A3B8]">{type.label}</span>
                    </label>
                  ))}
                  {selectedPartnerTypes.length > 0 && (
                    <div className="border-t border-[#2D3B5F] mt-1 pt-1">
                      <button
                        onClick={() => {
                          setSelectedPartnerTypes([])
                          setShowPartnerTypeDropdown(false)
                        }}
                        className="w-full px-3 py-2 text-sm text-[#0EA5E9] hover:bg-[#1A1F3A] text-left transition-colors"
                      >
                        Clear selection
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <label className="flex items-center gap-2 px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={showRequiredOnly}
              onChange={(e) => setShowRequiredOnly(e.target.checked)}
              className="rounded border-[#2D3B5F] bg-[#1A1F3A] text-[#0EA5E9] focus:ring-[#0EA5E9]"
            />
            <span className="text-sm text-[#94A3B8]">Required only</span>
          </label>

          {(selectedCategory !== 'All Categories' || selectedType !== 'all' || showRequiredOnly || selectedPartnerTypes.length > 0) && (
            <button
              onClick={() => {
                setSelectedCategory('All Categories')
                setSelectedType('all')
                setShowRequiredOnly(false)
                setSelectedPartnerTypes([])
              }}
              className="px-3 py-2 text-[#0EA5E9] hover:text-[#0EA5E9]/80 text-sm"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Materials Grid/List */}
      {sortedMaterials.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <File className="w-12 h-12 text-[#64748B] mb-4" />
          <p className="text-[#94A3B8]">No materials found</p>
          {searchQuery || selectedCategory !== 'All Categories' || selectedType !== 'all' ? (
            <p className="text-sm text-[#64748B] mt-1">Try adjusting your filters</p>
          ) : null}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {sortedMaterials.map((material) => (
            <div
              key={material.id}
              className={`relative group bg-[#1A1F3A] border rounded-lg overflow-hidden transition-all hover:border-[#0EA5E9]/50 ${
                !material.is_active && isAdmin
                  ? 'opacity-60 border-[#2D3B5F]'
                  : 'border-[#2D3B5F]'
              }`}
            >
              {/* Thumbnail/Icon */}
              <div
                className="h-32 flex items-center justify-center bg-[#0F1629] cursor-pointer"
                onClick={() => handlePreview(material)}
              >
                {material.thumbnail_url ? (
                  <img
                    src={material.thumbnail_url}
                    alt={material.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className={getTypeColor(material.type)}>
                    {React.cloneElement(getTypeIcon(material.type), { className: 'w-12 h-12' })}
                  </div>
                )}

                {/* Hover overlay */}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handlePreview(material)
                    }}
                    className="p-2 bg-white/10 rounded-full hover:bg-white/20"
                    title="Preview"
                  >
                    <Eye className="w-5 h-5 text-white" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDownload(material)
                    }}
                    className="p-2 bg-white/10 rounded-full hover:bg-white/20"
                    title="Download"
                  >
                    <Download className="w-5 h-5 text-white" />
                  </button>
                </div>
              </div>

              {/* Required badge */}
              {material.is_required && (
                <div className="absolute top-2 left-2 px-2 py-0.5 bg-[#10F981] text-[#0A0F2C] text-xs font-medium rounded-full flex items-center gap-1">
                  <Star className="w-3 h-3" />
                  Required
                </div>
              )}

              {/* Inactive badge */}
              {!material.is_active && isAdmin && (
                <div className="absolute top-2 right-2 px-2 py-0.5 bg-[#64748B] text-white text-xs font-medium rounded-full">
                  Inactive
                </div>
              )}

              {/* Content */}
              <div className="p-3">
                <h3 className="font-medium text-white truncate">{material.title}</h3>
                {material.description && (
                  <p className="text-sm text-[#94A3B8] line-clamp-2 mt-1">{material.description}</p>
                )}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-[#64748B]">
                    {material.category || material.type}
                  </span>
                  {material.file_size && (
                    <span className="text-xs text-[#64748B]">
                      {formatFileSize(material.file_size)}
                    </span>
                  )}
                </div>
              </div>

              {/* Admin actions */}
              {isAdmin && (
                <div className="absolute bottom-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setEditMaterial(material)}
                    className="p-1.5 bg-[#0F1629] text-[#0EA5E9] rounded hover:bg-[#0EA5E9]/20"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(material.id)}
                    disabled={deletingId === material.id}
                    className="p-1.5 bg-[#0F1629] text-red-400 rounded hover:bg-red-400/20 disabled:opacity-50"
                    title="Delete"
                  >
                    {deletingId === material.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {sortedMaterials.map((material) => (
            <div
              key={material.id}
              className={`flex items-center gap-4 p-4 bg-[#1A1F3A] border rounded-lg transition-all hover:border-[#0EA5E9]/50 ${
                !material.is_active && isAdmin
                  ? 'opacity-60 border-[#2D3B5F]'
                  : 'border-[#2D3B5F]'
              }`}
            >
              {/* Icon */}
              <div className={`flex-shrink-0 ${getTypeColor(material.type)}`}>
                {getTypeIcon(material.type)}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-medium text-white truncate">{material.title}</h3>
                  {material.is_required && (
                    <span className="px-2 py-0.5 bg-[#10F981]/20 text-[#10F981] text-xs font-medium rounded-full flex items-center gap-1">
                      <Star className="w-3 h-3" />
                      Required
                    </span>
                  )}
                  {!material.is_active && isAdmin && (
                    <span className="px-2 py-0.5 bg-[#64748B]/20 text-[#64748B] text-xs font-medium rounded-full">
                      Inactive
                    </span>
                  )}
                </div>
                {material.description && (
                  <p className="text-sm text-[#94A3B8] truncate mt-0.5">{material.description}</p>
                )}
                <div className="flex items-center gap-3 mt-1 text-xs text-[#64748B]">
                  <span>{material.category || material.type}</span>
                  {material.file_size && <span>{formatFileSize(material.file_size)}</span>}
                  {material.created_at && <span>{formatDate(material.created_at)}</span>}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePreview(material)}
                  className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#0F1629] rounded-lg transition-colors"
                  title="Preview"
                >
                  <Eye className="w-5 h-5" />
                </button>
                <button
                  onClick={() => handleDownload(material)}
                  className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#0F1629] rounded-lg transition-colors"
                  title="Download"
                >
                  <Download className="w-5 h-5" />
                </button>
                {material.url && !material.file_path && (
                  <a
                    href={material.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#0F1629] rounded-lg transition-colors"
                    title="Open External Link"
                  >
                    <ExternalLink className="w-5 h-5" />
                  </a>
                )}
                {isAdmin && (
                  <>
                    <button
                      onClick={() => setEditMaterial(material)}
                      className="p-2 text-[#0EA5E9] hover:bg-[#0EA5E9]/20 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <Pencil className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => handleDelete(material.id)}
                      disabled={deletingId === material.id}
                      className="p-2 text-red-400 hover:bg-red-400/20 rounded-lg transition-colors disabled:opacity-50"
                      title="Delete"
                    >
                      {deletingId === material.id ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Trash2 className="w-5 h-5" />
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      <DocumentPreviewModal
        material={previewMaterial}
        isOpen={!!previewMaterial}
        onClose={() => {
          setPreviewMaterial(null)
          setPreviewSignedUrl(undefined)
        }}
        signedUrl={previewSignedUrl}
      />

      {/* Add/Edit Modal */}
      <MaterialFormModal
        material={editMaterial}
        isOpen={showAddModal || !!editMaterial}
        onClose={() => {
          setShowAddModal(false)
          setEditMaterial(null)
        }}
        onSave={handleSave}
      />
    </div>
  )
}
