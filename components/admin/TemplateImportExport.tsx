'use client'

import React, { useState, useRef, useCallback } from 'react'
import {
  Download, Upload, FileText, X, Loader2, Check,
  AlertCircle, FileSpreadsheet, CheckCircle2, XCircle,
  Info, ArrowRight
} from 'lucide-react'

interface ImportResults {
  total: number
  inserted: number
  updated: number
  skipped: number
  errors: { row: number; error: string }[]
}

interface TemplateImportExportProps {
  onImportComplete?: () => void
}

export default function TemplateImportExport({ onImportComplete }: TemplateImportExportProps) {
  const [showModal, setShowModal] = useState(false)
  const [importMode, setImportMode] = useState<'upsert' | 'insert'>('upsert')
  const [isDragging, setIsDragging] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [importing, setImporting] = useState(false)
  const [results, setResults] = useState<ImportResults | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Download blank template
  const downloadTemplate = async () => {
    try {
      const res = await fetch('/api/admin/settings/notification-templates/template')
      if (!res.ok) throw new Error('Failed to download template')

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'notification_templates_import_template.csv'
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Error downloading template:', err)
      alert('Failed to download template')
    }
  }

  // Export all templates
  const exportTemplates = async () => {
    try {
      const res = await fetch('/api/admin/settings/notification-templates/export')
      if (!res.ok) throw new Error('Failed to export templates')

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `notification_templates_export_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Error exporting templates:', err)
      alert('Failed to export templates')
    }
  }

  // Handle file selection
  const handleFileSelect = (file: File) => {
    if (!file.name.endsWith('.csv')) {
      setError('Please select a CSV file')
      return
    }
    setSelectedFile(file)
    setError(null)
    setResults(null)
  }

  // Drag and drop handlers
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

    const file = e.dataTransfer.files[0]
    if (file) {
      handleFileSelect(file)
    }
  }, [])

  // Import templates
  const importTemplates = async () => {
    if (!selectedFile) return

    setImporting(true)
    setError(null)
    setResults(null)

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append('mode', importMode)

      const res = await fetch('/api/admin/settings/notification-templates/import', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Import failed')
      }

      setResults(data.results)
      // Notify parent to refresh templates
      if (onImportComplete) {
        onImportComplete()
      }
    } catch (err: any) {
      setError(err.message || 'Import failed')
    } finally {
      setImporting(false)
    }
  }

  // Reset modal state
  const resetModal = () => {
    setSelectedFile(null)
    setResults(null)
    setError(null)
    setImportMode('upsert')
  }

  // Close modal
  const closeModal = () => {
    setShowModal(false)
    resetModal()
  }

  return (
    <>
      {/* Action Buttons */}
      <div className="flex items-center gap-2">
        <button
          onClick={downloadTemplate}
          className="flex items-center gap-2 px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-[#94A3B8] hover:text-white hover:border-[#0EA5E9]/50 transition-colors text-sm"
          title="Download blank template"
        >
          <FileText className="w-4 h-4" />
          Template
        </button>

        <button
          onClick={exportTemplates}
          className="flex items-center gap-2 px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-[#94A3B8] hover:text-white hover:border-[#0EA5E9]/50 transition-colors text-sm"
          title="Export all templates"
        >
          <Download className="w-4 h-4" />
          Export
        </button>

        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-3 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors text-sm"
          title="Import templates from CSV"
        >
          <Upload className="w-4 h-4" />
          Import
        </button>
      </div>

      {/* Import Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#0EA5E9]" />
                <h3 className="text-lg font-semibold text-white">Import Notification Templates</h3>
              </div>
              <button onClick={closeModal} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              {/* Instructions */}
              <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-[#0EA5E9] mt-0.5" />
                  <div className="text-sm text-[#94A3B8]">
                    <p className="font-medium text-white mb-2">How to import templates:</p>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>Download the <button onClick={downloadTemplate} className="text-[#0EA5E9] hover:underline">blank template</button> to see the required format</li>
                      <li>Fill in your notification templates (name and category are required)</li>
                      <li>Select import mode below</li>
                      <li>Upload your CSV file</li>
                    </ol>
                  </div>
                </div>
              </div>

              {/* Import Mode */}
              <div>
                <label className="block text-sm text-[#94A3B8] mb-3">Import Mode</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setImportMode('upsert')}
                    className={`p-4 rounded-lg border text-left transition-colors ${
                      importMode === 'upsert'
                        ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-white'
                        : 'bg-[#0A0F2C] border-[#2D3B5F] text-[#94A3B8] hover:border-[#0EA5E9]/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        importMode === 'upsert' ? 'border-[#0EA5E9]' : 'border-[#64748B]'
                      }`}>
                        {importMode === 'upsert' && <div className="w-2 h-2 bg-[#0EA5E9] rounded-full" />}
                      </div>
                      <span className="font-medium">Upsert Mode</span>
                    </div>
                    <p className="text-xs text-[#64748B] ml-6">
                      Update existing templates, insert new ones
                    </p>
                  </button>

                  <button
                    onClick={() => setImportMode('insert')}
                    className={`p-4 rounded-lg border text-left transition-colors ${
                      importMode === 'insert'
                        ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-white'
                        : 'bg-[#0A0F2C] border-[#2D3B5F] text-[#94A3B8] hover:border-[#0EA5E9]/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        importMode === 'insert' ? 'border-[#0EA5E9]' : 'border-[#64748B]'
                      }`}>
                        {importMode === 'insert' && <div className="w-2 h-2 bg-[#0EA5E9] rounded-full" />}
                      </div>
                      <span className="font-medium">Insert Only</span>
                    </div>
                    <p className="text-xs text-[#64748B] ml-6">
                      Only insert new templates, skip existing
                    </p>
                  </button>
                </div>
              </div>

              {/* File Upload */}
              <div>
                <label className="block text-sm text-[#94A3B8] mb-3">CSV File</label>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-[#0EA5E9] bg-[#0EA5E9]/10'
                      : selectedFile
                      ? 'border-green-500 bg-green-500/10'
                      : 'border-[#2D3B5F] hover:border-[#0EA5E9]/50'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                    className="hidden"
                  />

                  {selectedFile ? (
                    <div className="flex flex-col items-center gap-2">
                      <FileSpreadsheet className="w-12 h-12 text-green-400" />
                      <div className="text-white font-medium">{selectedFile.name}</div>
                      <div className="text-[#64748B] text-sm">
                        {(selectedFile.size / 1024).toFixed(1)} KB
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedFile(null)
                          setResults(null)
                        }}
                        className="text-red-400 text-sm hover:text-red-300"
                      >
                        Remove file
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <Upload className="w-12 h-12 text-[#64748B]" />
                      <div className="text-white">
                        {isDragging ? 'Drop your file here' : 'Drag & drop or click to select'}
                      </div>
                      <div className="text-[#64748B] text-sm">CSV files only</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Error Display */}
              {error && (
                <div className="bg-red-500/20 border border-red-500 rounded-lg p-4 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-400 mt-0.5" />
                  <div className="text-red-400">{error}</div>
                </div>
              )}

              {/* Results Display */}
              {results && (
                <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg p-4 space-y-4">
                  <div className="flex items-center gap-2 text-white font-medium">
                    <CheckCircle2 className="w-5 h-5 text-green-400" />
                    Import Complete
                  </div>

                  <div className="grid grid-cols-4 gap-3">
                    <div className="bg-[#1A1F3A] rounded-lg p-3 text-center">
                      <div className="text-2xl font-bold text-white">{results.total}</div>
                      <div className="text-xs text-[#64748B]">Total Rows</div>
                    </div>
                    <div className="bg-[#1A1F3A] rounded-lg p-3 text-center">
                      <div className="text-2xl font-bold text-green-400">{results.inserted}</div>
                      <div className="text-xs text-[#64748B]">Inserted</div>
                    </div>
                    <div className="bg-[#1A1F3A] rounded-lg p-3 text-center">
                      <div className="text-2xl font-bold text-[#0EA5E9]">{results.updated}</div>
                      <div className="text-xs text-[#64748B]">Updated</div>
                    </div>
                    <div className="bg-[#1A1F3A] rounded-lg p-3 text-center">
                      <div className="text-2xl font-bold text-yellow-400">{results.skipped}</div>
                      <div className="text-xs text-[#64748B]">Skipped</div>
                    </div>
                  </div>

                  {/* Errors List */}
                  {results.errors.length > 0 && (
                    <div className="border-t border-[#2D3B5F] pt-4">
                      <div className="flex items-center gap-2 text-red-400 mb-3">
                        <XCircle className="w-4 h-4" />
                        <span className="font-medium">{results.errors.length} Error(s)</span>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-2">
                        {results.errors.map((err, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-2 text-sm bg-red-500/10 rounded p-2"
                          >
                            <span className="text-red-400 font-mono">Row {err.row}:</span>
                            <span className="text-[#94A3B8]">{err.error}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between p-4 border-t border-[#2D3B5F]">
              <button
                onClick={downloadTemplate}
                className="flex items-center gap-2 text-[#0EA5E9] text-sm hover:underline"
              >
                <FileText className="w-4 h-4" />
                Download Template
              </button>

              <div className="flex items-center gap-3">
                <button
                  onClick={closeModal}
                  className="px-4 py-2 text-[#94A3B8] hover:text-white transition-colors"
                >
                  {results ? 'Close' : 'Cancel'}
                </button>

                {!results && (
                  <button
                    onClick={importTemplates}
                    disabled={!selectedFile || importing}
                    className="flex items-center gap-2 px-6 py-2 bg-[#0EA5E9] text-white rounded-lg font-medium hover:bg-[#0EA5E9]/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {importing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        Import
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}

                {results && (
                  <button
                    onClick={resetModal}
                    className="flex items-center gap-2 px-6 py-2 bg-[#0EA5E9] text-white rounded-lg font-medium hover:bg-[#0EA5E9]/80 transition-colors"
                  >
                    Import Another
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
