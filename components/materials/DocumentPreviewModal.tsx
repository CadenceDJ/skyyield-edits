'use client'

import { useState, useEffect } from 'react'
import { X, Download, ExternalLink, FileText, Video, Image, File, Loader2 } from 'lucide-react'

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
}

interface DocumentPreviewModalProps {
  material: Material | null
  isOpen: boolean
  onClose: () => void
  signedUrl?: string
}

export default function DocumentPreviewModal({
  material,
  isOpen,
  onClose,
  signedUrl
}: DocumentPreviewModalProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !material) {
      setLoading(false)
      setPreviewUrl(null)
      return
    }

    setLoading(true)
    setError(null)

    // Use signed URL if provided, otherwise use the material URL
    const url = signedUrl || material.url || material.file_path

    if (url) {
      setPreviewUrl(url)
      setLoading(false)
    } else {
      setError('No preview available')
      setLoading(false)
    }
  }, [isOpen, material, signedUrl])

  if (!isOpen || !material) return null

  const getFileIcon = () => {
    const type = material.type?.toLowerCase() || material.file_type?.toLowerCase() || ''
    if (type.includes('video') || type === 'video') {
      return <Video className="w-12 h-12 text-[#0EA5E9]" />
    }
    if (type.includes('image') || type === 'image') {
      return <Image className="w-12 h-12 text-[#10F981]" />
    }
    if (type.includes('pdf') || type === 'document') {
      return <FileText className="w-12 h-12 text-red-400" />
    }
    return <File className="w-12 h-12 text-[#94A3B8]" />
  }

  const isVideo = () => {
    const type = material.type?.toLowerCase() || material.file_type?.toLowerCase() || ''
    return type.includes('video') || type === 'video' ||
           previewUrl?.match(/\.(mp4|mov|webm|avi)$/i)
  }

  const isImage = () => {
    const type = material.type?.toLowerCase() || material.file_type?.toLowerCase() || ''
    return type.includes('image') || type === 'image' ||
           previewUrl?.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i)
  }

  const isPDF = () => {
    const type = material.type?.toLowerCase() || material.file_type?.toLowerCase() || ''
    return type.includes('pdf') || type === 'document' ||
           previewUrl?.match(/\.pdf$/i)
  }

  const handleDownload = () => {
    if (previewUrl) {
      const link = document.createElement('a')
      link.href = previewUrl
      link.download = material.title || 'download'
      link.target = '_blank'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  const handleOpenInNewTab = () => {
    if (previewUrl) {
      window.open(previewUrl, '_blank')
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-5xl max-h-[90vh] bg-[#0F1629] border border-[#2D3B5F] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
          <div className="flex items-center gap-3">
            {getFileIcon()}
            <div>
              <h2 className="text-lg font-semibold text-white">{material.title}</h2>
              {material.description && (
                <p className="text-sm text-[#94A3B8] line-clamp-1">{material.description}</p>
              )}
              {material.file_size && (
                <p className="text-xs text-[#64748B]">{formatFileSize(material.file_size)}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#1A1F3A] rounded-lg transition-colors"
              title="Download"
            >
              <Download className="w-5 h-5" />
            </button>
            <button
              onClick={handleOpenInNewTab}
              className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#1A1F3A] rounded-lg transition-colors"
              title="Open in new tab"
            >
              <ExternalLink className="w-5 h-5" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#1A1F3A] rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-[#0A0F2C]">
          {loading ? (
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
              <p className="text-[#94A3B8]">Loading preview...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-4 text-center">
              {getFileIcon()}
              <p className="text-[#94A3B8]">{error}</p>
              <button
                onClick={handleOpenInNewTab}
                className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/90 transition-colors"
              >
                Open Externally
              </button>
            </div>
          ) : isVideo() && previewUrl ? (
            <video
              src={previewUrl}
              controls
              className="max-w-full max-h-full rounded-lg"
              autoPlay={false}
            >
              Your browser does not support video playback.
            </video>
          ) : isImage() && previewUrl ? (
            <img
              src={previewUrl}
              alt={material.title}
              className="max-w-full max-h-full object-contain rounded-lg"
              onError={() => setError('Failed to load image')}
            />
          ) : isPDF() && previewUrl ? (
            <iframe
              src={`${previewUrl}#toolbar=1&navpanes=0`}
              className="w-full h-full min-h-[600px] rounded-lg bg-white"
              title={material.title}
            />
          ) : (
            <div className="flex flex-col items-center gap-4 text-center">
              {getFileIcon()}
              <div>
                <p className="text-white font-medium">{material.title}</p>
                <p className="text-[#94A3B8] text-sm mt-1">
                  Preview not available for this file type
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleDownload}
                  className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/90 transition-colors flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
                <button
                  onClick={handleOpenInNewTab}
                  className="px-4 py-2 border border-[#2D3B5F] text-[#94A3B8] rounded-lg hover:bg-[#1A1F3A] transition-colors flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer - SkyYield Branding */}
        <div className="p-3 border-t border-[#2D3B5F] bg-[#0F1629]">
          <div className="flex items-center justify-center gap-2 text-xs text-[#64748B]">
            <div className="w-4 h-4 bg-gradient-to-br from-[#0EA5E9] to-[#06B6D4] rounded flex items-center justify-center">
              <span className="text-white text-[8px] font-bold">S</span>
            </div>
            <span>SkyYield Partner Materials</span>
          </div>
        </div>
      </div>
    </div>
  )
}
