'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { X, Upload, Link2, FileText, Video, Image, File, Loader2, Check, AlertCircle } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'

interface Material {
  id?: string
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
}

interface MaterialFormModalProps {
  material?: Material | null
  isOpen: boolean
  onClose: () => void
  onSave: (material: Material) => Promise<void>
}

const MATERIAL_TYPES = [
  { value: 'document', label: 'Document', icon: FileText },
  { value: 'video', label: 'Video', icon: Video },
  { value: 'image', label: 'Image', icon: Image },
  { value: 'other', label: 'Other', icon: File },
]

const CATEGORIES = [
  'Sales Materials',
  'Training',
  'Product Information',
  'Marketing',
  'Legal & Compliance',
  'Onboarding',
  'Technical Documentation',
  'Other',
]

const PARTNER_TYPES = [
  { value: 'location', label: 'Location Partners' },
  { value: 'referral', label: 'Referral Partners' },
  { value: 'channel', label: 'Channel Partners' },
  { value: 'relationship', label: 'Relationship Partners' },
  { value: 'contractor', label: 'Contractors' },
  { value: 'employee', label: 'Employees' },
  { value: 'store_customer', label: 'Store Customers' },
  { value: 'calculator_subscriber', label: 'Calculator Subscribers' },
]

const ACCEPTED_FILE_TYPES = {
  document: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt',
  video: '.mp4,.mov,.webm,.avi',
  image: '.jpg,.jpeg,.png,.gif,.webp,.svg',
  other: '*',
}

export default function MaterialFormModal({
  material,
  isOpen,
  onClose,
  onSave,
}: MaterialFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [formData, setFormData] = useState<Material>({
    title: '',
    description: '',
    type: 'document',
    category: 'Sales Materials',
    url: '',
    partner_types: [],
    is_required: false,
    is_active: true,
  })

  const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)

  // Initialize form with existing material data
  useEffect(() => {
    if (material) {
      setFormData({
        ...material,
        partner_types: material.partner_types || [],
        is_required: material.is_required || false,
        is_active: material.is_active !== false,
      })
      setUploadMode(material.file_path ? 'file' : 'url')
    } else {
      setFormData({
        title: '',
        description: '',
        type: 'document',
        category: 'Sales Materials',
        url: '',
        partner_types: [],
        is_required: false,
        is_active: true,
      })
      setUploadMode('file')
      setSelectedFile(null)
    }
    setError(null)
    setUploadProgress(0)
  }, [material, isOpen])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const files = e.dataTransfer.files
    if (files.length > 0) {
      handleFileSelect(files[0])
    }
  }, [])

  const handleFileSelect = (file: File) => {
    // Validate file size (max 50MB)
    if (file.size > 50 * 1024 * 1024) {
      setError('File size must be less than 50MB')
      return
    }

    setSelectedFile(file)
    setError(null)

    // Auto-detect type from file
    if (file.type.startsWith('video/')) {
      setFormData(prev => ({ ...prev, type: 'video' }))
    } else if (file.type.startsWith('image/')) {
      setFormData(prev => ({ ...prev, type: 'image' }))
    } else if (file.type === 'application/pdf' ||
               file.type.includes('document') ||
               file.type.includes('spreadsheet') ||
               file.type.includes('presentation')) {
      setFormData(prev => ({ ...prev, type: 'document' }))
    }

    // Auto-fill title if empty
    if (!formData.title) {
      const nameWithoutExtension = file.name.replace(/\.[^/.]+$/, '')
      setFormData(prev => ({ ...prev, title: nameWithoutExtension }))
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      handleFileSelect(files[0])
    }
  }

  // Ensure storage bucket exists before upload
  const ensureBucketExists = async (): Promise<boolean> => {
    try {
      // Check if bucket exists, create if not
      const response = await fetch('/api/admin/storage/setup', { method: 'POST' })
      if (!response.ok) {
        const error = await response.json()
        console.error('Failed to ensure bucket exists:', error)
        return false
      }
      return true
    } catch (error) {
      console.error('Error ensuring bucket exists:', error)
      return false
    }
  }

  const uploadFile = async (file: File): Promise<{ path: string; type: string; size: number }> => {
    if (!supabase) {
      throw new Error('Storage service is not available')
    }

    // Ensure bucket exists before attempting upload
    const bucketReady = await ensureBucketExists()
    if (!bucketReady) {
      throw new Error('Storage bucket is not available. Please contact support.')
    }

    const fileExt = file.name.split('.').pop()
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
    const filePath = `materials/${fileName}`

    setUploadProgress(10) // Show initial progress

    const { error: uploadError } = await supabase.storage
      .from('partner-materials')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      })

    if (uploadError) {
      // Provide more helpful error messages
      if (uploadError.message.includes('Bucket not found')) {
        throw new Error('Storage bucket not configured. Please run the storage setup migration.')
      }
      if (uploadError.message.includes('mime type')) {
        throw new Error('File type not allowed. Please upload PDF, Word, Excel, PowerPoint, images, or videos.')
      }
      if (uploadError.message.includes('size')) {
        throw new Error('File is too large. Maximum size is 50MB.')
      }
      throw new Error(`Upload failed: ${uploadError.message}`)
    }

    setUploadProgress(100)

    return {
      path: filePath,
      type: file.type,
      size: file.size,
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    // Validation
    if (!formData.title.trim()) {
      setError('Title is required')
      return
    }

    if (uploadMode === 'url' && !formData.url?.trim()) {
      setError('URL is required')
      return
    }

    if (uploadMode === 'file' && !selectedFile && !material?.file_path) {
      setError('Please select a file to upload')
      return
    }

    try {
      setSaving(true)
      let materialData: Material = { ...formData }

      // Upload file if selected
      if (uploadMode === 'file' && selectedFile) {
        setUploading(true)
        const { path, type, size } = await uploadFile(selectedFile)
        materialData.file_path = path
        materialData.file_type = type
        materialData.file_size = size
        materialData.url = undefined // Clear URL if using file upload
        setUploading(false)
      } else if (uploadMode === 'url') {
        materialData.file_path = undefined
        materialData.file_type = undefined
        materialData.file_size = undefined
      }

      await onSave(materialData)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save material')
    } finally {
      setSaving(false)
      setUploading(false)
    }
  }

  const togglePartnerType = (type: string) => {
    setFormData(prev => {
      const current = prev.partner_types || []
      if (current.includes(type)) {
        return { ...prev, partner_types: current.filter(t => t !== type) }
      }
      return { ...prev, partner_types: [...current, type] }
    })
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  if (!isOpen) return null

  const TypeIcon = MATERIAL_TYPES.find(t => t.value === formData.type)?.icon || File

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-2xl max-h-[90vh] bg-[#0F1629] border border-[#2D3B5F] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
          <h2 className="text-lg font-semibold text-white">
            {material ? 'Edit Material' : 'Add New Material'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#1A1F3A] rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-auto p-4 space-y-4">
          {/* Error Message */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-[#94A3B8] mb-1">
              Title <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] focus:border-transparent"
              placeholder="Enter material title"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-[#94A3B8] mb-1">
              Description
            </label>
            <textarea
              value={formData.description || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              rows={2}
              className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] focus:border-transparent resize-none"
              placeholder="Brief description of the material"
            />
          </div>

          {/* Type and Category Row */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#94A3B8] mb-1">
                Type
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value }))}
                className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] focus:border-transparent"
              >
                {MATERIAL_TYPES.map(type => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#94A3B8] mb-1">
                Category
              </label>
              <select
                value={formData.category || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] focus:border-transparent"
              >
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Upload Mode Toggle */}
          <div>
            <label className="block text-sm font-medium text-[#94A3B8] mb-2">
              Source
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
                  uploadMode === 'file'
                    ? 'bg-[#0EA5E9]/10 border-[#0EA5E9] text-[#0EA5E9]'
                    : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:text-white'
                }`}
              >
                <Upload className="w-4 h-4" />
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('url')}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
                  uploadMode === 'url'
                    ? 'bg-[#0EA5E9]/10 border-[#0EA5E9] text-[#0EA5E9]'
                    : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:text-white'
                }`}
              >
                <Link2 className="w-4 h-4" />
                External URL
              </button>
            </div>
          </div>

          {/* File Upload or URL Input */}
          {uploadMode === 'file' ? (
            <div>
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-[#0EA5E9] bg-[#0EA5E9]/10'
                    : selectedFile || material?.file_path
                    ? 'border-[#10F981] bg-[#10F981]/5'
                    : 'border-[#2D3B5F] hover:border-[#0EA5E9] bg-[#1A1F3A]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_FILE_TYPES[formData.type as keyof typeof ACCEPTED_FILE_TYPES] || '*'}
                  onChange={handleFileInputChange}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-lg bg-[#10F981]/20 flex items-center justify-center">
                      <TypeIcon className="w-6 h-6 text-[#10F981]" />
                    </div>
                    <p className="text-white font-medium">{selectedFile.name}</p>
                    <p className="text-sm text-[#94A3B8]">{formatFileSize(selectedFile.size)}</p>
                    <p className="text-xs text-[#10F981]">Click to change file</p>
                  </div>
                ) : material?.file_path ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-lg bg-[#10F981]/20 flex items-center justify-center">
                      <TypeIcon className="w-6 h-6 text-[#10F981]" />
                    </div>
                    <p className="text-white font-medium">Current file uploaded</p>
                    {material.file_size && (
                      <p className="text-sm text-[#94A3B8]">{formatFileSize(material.file_size)}</p>
                    )}
                    <p className="text-xs text-[#0EA5E9]">Click to replace</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-lg bg-[#2D3B5F] flex items-center justify-center">
                      <Upload className="w-6 h-6 text-[#94A3B8]" />
                    </div>
                    <p className="text-white">
                      <span className="text-[#0EA5E9]">Click to upload</span> or drag and drop
                    </p>
                    <p className="text-sm text-[#64748B]">Max file size: 50MB</p>
                  </div>
                )}

                {uploading && (
                  <div className="absolute inset-0 bg-[#0F1629]/90 flex flex-col items-center justify-center rounded-lg">
                    <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin mb-2" />
                    <p className="text-[#94A3B8]">Uploading... {uploadProgress}%</p>
                    <div className="w-48 h-2 bg-[#2D3B5F] rounded-full mt-2 overflow-hidden">
                      <div
                        className="h-full bg-[#0EA5E9] transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-[#94A3B8] mb-1">
                External URL <span className="text-red-400">*</span>
              </label>
              <input
                type="url"
                value={formData.url || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] focus:border-transparent"
                placeholder="https://example.com/document.pdf"
              />
            </div>
          )}

          {/* Partner Types */}
          <div>
            <label className="block text-sm font-medium text-[#94A3B8] mb-2">
              Visible to Partner Types
              <span className="text-[#64748B] font-normal ml-1">(leave empty for all)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {PARTNER_TYPES.map(type => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => togglePartnerType(type.value)}
                  className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                    formData.partner_types?.includes(type.value)
                      ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-[#0EA5E9]'
                      : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          {/* Required and Active Toggles */}
          <div className="flex gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.is_required || false}
                onChange={(e) => setFormData(prev => ({ ...prev, is_required: e.target.checked }))}
                className="sr-only"
              />
              <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                formData.is_required
                  ? 'bg-[#0EA5E9] border-[#0EA5E9]'
                  : 'bg-[#1A1F3A] border-[#2D3B5F]'
              }`}>
                {formData.is_required && <Check className="w-3 h-3 text-white" />}
              </div>
              <span className="text-sm text-[#94A3B8]">Required Material</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.is_active !== false}
                onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                className="sr-only"
              />
              <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                formData.is_active !== false
                  ? 'bg-[#10F981] border-[#10F981]'
                  : 'bg-[#1A1F3A] border-[#2D3B5F]'
              }`}>
                {formData.is_active !== false && <Check className="w-3 h-3 text-white" />}
              </div>
              <span className="text-sm text-[#94A3B8]">Active</span>
            </label>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-4 border-t border-[#2D3B5F]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-[#94A3B8] hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || uploading}
            className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {saving || uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {uploading ? 'Uploading...' : 'Saving...'}
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                {material ? 'Save Changes' : 'Add Material'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
