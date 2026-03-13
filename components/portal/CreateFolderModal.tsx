'use client'

import { useState } from 'react'
import { X, FolderPlus, Loader2 } from 'lucide-react'

interface CreateFolderModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (folderName: string) => Promise<void>
}

export default function CreateFolderModal({ isOpen, onClose, onSubmit }: CreateFolderModalProps) {
  const [folderName, setFolderName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!folderName.trim()) {
      setError('Please enter a folder name')
      return
    }

    if (folderName.trim().length > 30) {
      setError('Folder name must be 30 characters or less')
      return
    }

    setLoading(true)
    setError(null)

    try {
      await onSubmit(folderName.trim())
      setFolderName('')
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to create folder')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      setFolderName('')
      setError(null)
      onClose()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleSubmit()
    } else if (e.key === 'Escape' && !loading) {
      handleClose()
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-2xl w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-lg flex items-center justify-center">
              <FolderPlus className="w-5 h-5 text-[#0EA5E9]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Create Tab Folder</h2>
              <p className="text-[#64748B] text-sm">Organize your tabs into groups</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          {error && (
            <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <label className="block text-[#94A3B8] text-sm mb-2">Folder Name</label>
          <input
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            className="w-full px-4 py-3 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] transition-colors disabled:opacity-50"
            placeholder="e.g., Analytics, Reports, Settings..."
            autoFocus
            maxLength={30}
          />
          <div className="flex justify-between mt-2">
            <p className="text-[#64748B] text-xs">
              Drag and drop tabs into this folder to organize them.
            </p>
            <p className="text-[#64748B] text-xs">
              {folderName.length}/30
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-4 border-t border-[#2D3B5F]">
          <button
            onClick={handleClose}
            disabled={loading}
            className="px-4 py-2 text-[#94A3B8] hover:text-white transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!folderName.trim() || loading}
            className="px-6 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Creating...</>
            ) : (
              <><FolderPlus className="w-4 h-4" /> Create Folder</>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
