'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  FileText, Download, Search, Filter, Calendar, Building2,
  Users, CheckCircle, Eye, Clock, X, ChevronDown, ExternalLink
} from 'lucide-react'

interface Document {
  id: string
  partner_id: string
  partner_type: string
  partner_type_label: string
  partner_name: string
  document_type: string
  document_label: string
  document_name: string
  docuseal_submission_id: number | null
  status: string
  sent_at: string | null
  viewed_at: string | null
  signed_at: string
  download_url: string | null
  view_url: string | null
  signer_email: string | null
  signer_name: string | null
  created_at: string
}

interface DocumentsLibraryProps {
  partnerId?: string
  isAdmin?: boolean
}

const PARTNER_TYPE_OPTIONS = [
  { value: '', label: 'All Partner Types' },
  { value: 'location_partner', label: 'Location Partners' },
  { value: 'referral_partner', label: 'Referral Partners' },
  { value: 'channel_partner', label: 'Channel Partners' },
  { value: 'relationship_partner', label: 'Relationship Partners' },
  { value: 'contractor', label: 'Contractors' },
  { value: 'employee', label: 'Employees' },
]

const DOCUMENT_TYPE_OPTIONS = [
  { value: '', label: 'All Document Types' },
  { value: 'loi', label: 'Letter of Intent' },
  { value: 'contract', label: 'Location Contract' },
  { value: 'agreement', label: 'Partner Agreement' },
  { value: 'partner_agreement', label: 'Partner Agreement' },
  { value: 'contractor_agreement', label: 'Contractor Agreement' },
  { value: 'offer_letter', label: 'Offer Letter' },
  { value: 'noncompete', label: 'Non-Compete' },
  { value: 'nda', label: 'NDA' },
]

export default function DocumentsLibrary({ partnerId, isAdmin = true }: DocumentsLibraryProps) {
  const [documents, setDocuments] = useState<Document[]>([])
  const [stats, setStats] = useState<{
    total: number
    byType: Record<string, number>
    byPartnerType: Record<string, number>
    byStatus: Record<string, number>
  }>({
    total: 0,
    byType: {},
    byPartnerType: {},
    byStatus: {}
  })
  const [loading, setLoading] = useState(true)
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [partnerTypeFilter, setPartnerTypeFilter] = useState('')
  const [documentTypeFilter, setDocumentTypeFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  // Selection for bulk download
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    loadDocuments()
  }, [partnerId, isAdmin, partnerTypeFilter, documentTypeFilter, dateFrom, dateTo])

  const loadDocuments = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()

      if (partnerId) params.append('partnerId', partnerId)
      if (isAdmin) params.append('isAdmin', 'true')
      if (partnerTypeFilter) params.append('partnerType', partnerTypeFilter)
      if (documentTypeFilter) params.append('documentType', documentTypeFilter)
      if (dateFrom) params.append('dateFrom', dateFrom)
      if (dateTo) params.append('dateTo', dateTo)

      const res = await fetch(`/api/admin/documents?${params.toString()}`)
      const data = await res.json()

      if (data.success) {
        setDocuments(data.documents || [])
        setStats(data.stats || stats)
      }
    } catch (err) {
      console.error('Failed to load documents:', err)
    } finally {
      setLoading(false)
    }
  }

  // Client-side search filter
  const filteredDocuments = useMemo(() => {
    if (!searchTerm) return documents
    const term = searchTerm.toLowerCase()
    return documents.filter(doc =>
      doc.document_name?.toLowerCase().includes(term) ||
      doc.partner_name?.toLowerCase().includes(term) ||
      doc.signer_email?.toLowerCase().includes(term) ||
      doc.document_label?.toLowerCase().includes(term)
    )
  }, [documents, searchTerm])

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredDocuments.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredDocuments.map(d => d.id)))
    }
  }

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const handleBulkDownload = () => {
    const selectedDocs = filteredDocuments.filter(d => selectedIds.has(d.id) && d.download_url)
    selectedDocs.forEach(doc => {
      if (doc.download_url) {
        window.open(doc.download_url, '_blank')
      }
    })
  }

  const exportToCSV = () => {
    const headers = ['Document Name', 'Type', 'Partner Name', 'Partner Type', 'Signer', 'Signed Date', 'Status']
    const rows = filteredDocuments.map(doc => [
      doc.document_name,
      doc.document_label,
      doc.partner_name || '-',
      doc.partner_type_label,
      doc.signer_email || '-',
      doc.signed_at ? new Date(doc.signed_at).toLocaleDateString() : '-',
      doc.status
    ])

    const csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `documents-library-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const getPartnerTypeIcon = (type: string) => {
    if (type.includes('location')) return <Building2 className="w-4 h-4 text-blue-400" />
    if (type.includes('employee')) return <Users className="w-4 h-4 text-purple-400" />
    if (type.includes('contractor')) return <Users className="w-4 h-4 text-orange-400" />
    return <Users className="w-4 h-4 text-emerald-400" />
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <span className="px-2 py-1 rounded text-xs font-medium bg-green-500/20 text-green-400">Completed</span>
      case 'viewed':
        return <span className="px-2 py-1 rounded text-xs font-medium bg-blue-500/20 text-blue-400">Viewed</span>
      case 'sent':
        return <span className="px-2 py-1 rounded text-xs font-medium bg-yellow-500/20 text-yellow-400">Sent</span>
      case 'voided':
        return <span className="px-2 py-1 rounded text-xs font-medium bg-red-500/20 text-red-400">Voided</span>
      default:
        return <span className="px-2 py-1 rounded text-xs font-medium bg-gray-500/20 text-gray-400">{status}</span>
    }
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <FileText className="w-4 h-4 text-blue-400" />
            <span className="text-[#64748B] text-xs">Total Documents</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.total}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="w-4 h-4 text-green-400" />
            <span className="text-[#64748B] text-xs">Completed</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.byStatus?.completed || 0}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="w-4 h-4 text-purple-400" />
            <span className="text-[#64748B] text-xs">Location Docs</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.byPartnerType?.location_partner || 0}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <span className="text-[#64748B] text-xs">Partner Docs</span>
          </div>
          <div className="text-xl font-bold text-white">
            {loading ? '...' : (
              (stats.byPartnerType?.referral_partner || 0) +
              (stats.byPartnerType?.channel_partner || 0) +
              (stats.byPartnerType?.relationship_partner || 0)
            )}
          </div>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search by document name, partner, signer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg pl-10 pr-4 py-2 text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
            />
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
              showFilters ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-[#0EA5E9]' : 'border-[#2D3B5F] text-[#64748B] hover:text-white'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>

          {/* Bulk Download */}
          {selectedIds.size > 0 && (
            <button
              onClick={handleBulkDownload}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-white hover:bg-emerald-400 transition-colors"
            >
              <Download className="w-4 h-4" />
              Download ({selectedIds.size})
            </button>
          )}

          {/* Export Button */}
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0EA5E9] text-white hover:bg-[#0EA5E9]/80 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-[#2D3B5F] grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Partner Type Filter */}
            <div>
              <label className="block text-[#64748B] text-xs mb-1">Partner Type</label>
              <select
                value={partnerTypeFilter}
                onChange={(e) => setPartnerTypeFilter(e.target.value)}
                className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                {PARTNER_TYPE_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            {/* Document Type Filter */}
            <div>
              <label className="block text-[#64748B] text-xs mb-1">Document Type</label>
              <select
                value={documentTypeFilter}
                onChange={(e) => setDocumentTypeFilter(e.target.value)}
                className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                {DOCUMENT_TYPE_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            {/* Date From */}
            <div>
              <label className="block text-[#64748B] text-xs mb-1">From Date</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>

            {/* Date To */}
            <div>
              <label className="block text-[#64748B] text-xs mb-1">To Date</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Documents Table */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#2D3B5F]">
          <h3 className="text-lg font-semibold text-white">Documents Library</h3>
          <p className="text-[#64748B] text-sm">All signed documents across partners</p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B]">Loading documents...</div>
        ) : filteredDocuments.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No documents found</p>
            <p className="text-[#64748B] text-sm">
              {searchTerm || partnerTypeFilter || documentTypeFilter || dateFrom || dateTo
                ? 'Try adjusting your filters'
                : 'Signed documents will appear here'
              }
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-[#0A0F2C]">
                  <th className="text-left px-4 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === filteredDocuments.length && filteredDocuments.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-[#2D3B5F]"
                    />
                  </th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Document</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Partner</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Type</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Signed Date</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Status</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D3B5F]">
                {filteredDocuments.map((doc) => (
                  <tr
                    key={doc.id}
                    className="hover:bg-[#0A0F2C]/50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(doc.id)}
                        onChange={() => toggleSelect(doc.id)}
                        className="rounded border-[#2D3B5F]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div
                        className="cursor-pointer"
                        onClick={() => setSelectedDocument(doc)}
                      >
                        <p className="text-white font-medium">{doc.document_name}</p>
                        <p className="text-[#64748B] text-xs">{doc.document_label}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {getPartnerTypeIcon(doc.partner_type)}
                        <div>
                          <p className="text-white text-sm">{doc.partner_name}</p>
                          <p className="text-[#64748B] text-xs">{doc.partner_type_label}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 bg-[#0A0F2C] rounded text-[#64748B] text-xs">
                        {doc.document_label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#64748B] text-sm">
                      {doc.signed_at ? new Date(doc.signed_at).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(doc.status)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {doc.view_url && (
                          <a
                            href={doc.view_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 hover:bg-[#0A0F2C] rounded-lg transition-colors"
                            title="View"
                          >
                            <Eye className="w-4 h-4 text-[#64748B] hover:text-white" />
                          </a>
                        )}
                        {doc.download_url && (
                          <a
                            href={doc.download_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 hover:bg-[#0A0F2C] rounded-lg transition-colors"
                            title="Download"
                          >
                            <Download className="w-4 h-4 text-[#64748B] hover:text-white" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Document Detail Modal */}
      {selectedDocument && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setSelectedDocument(null)}>
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-[#2D3B5F] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#0A0F2C] rounded-lg flex items-center justify-center">
                  <FileText className="w-5 h-5 text-[#0EA5E9]" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">{selectedDocument.document_name}</h3>
                  <p className="text-[#64748B] text-sm">{selectedDocument.document_label}</p>
                </div>
              </div>
              <button onClick={() => setSelectedDocument(null)} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Partner Info */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  {getPartnerTypeIcon(selectedDocument.partner_type)}
                  Partner Details
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[#64748B]">Partner Name</p>
                    <p className="text-white">{selectedDocument.partner_name}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Partner Type</p>
                    <p className="text-white">{selectedDocument.partner_type_label}</p>
                  </div>
                </div>
              </div>

              {/* Document Info */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0EA5E9]" />
                  Document Details
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[#64748B]">Status</p>
                    <p className="text-white capitalize">{selectedDocument.status}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Signed Date</p>
                    <p className="text-white">
                      {selectedDocument.signed_at ? new Date(selectedDocument.signed_at).toLocaleString() : '-'}
                    </p>
                  </div>
                  {selectedDocument.signer_email && (
                    <div className="col-span-2">
                      <p className="text-[#64748B]">Signer</p>
                      <p className="text-white">{selectedDocument.signer_name || selectedDocument.signer_email}</p>
                    </div>
                  )}
                  {selectedDocument.docuseal_submission_id && (
                    <div>
                      <p className="text-[#64748B]">DocuSeal ID</p>
                      <p className="text-white">{selectedDocument.docuseal_submission_id}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-[#2D3B5F] flex gap-3">
              {selectedDocument.view_url && (
                <a
                  href={selectedDocument.view_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors"
                >
                  <Eye className="w-4 h-4" />
                  View Document
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {selectedDocument.download_url && (
                <a
                  href={selectedDocument.download_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
