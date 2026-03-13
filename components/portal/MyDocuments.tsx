'use client'

import { useState, useEffect } from 'react'
import { FileText, Download, Eye, CheckCircle, Clock, ExternalLink } from 'lucide-react'

interface Document {
  id: string
  document_type: string
  document_label: string
  document_name: string
  status: string
  signed_at: string
  download_url: string | null
  view_url: string | null
  signer_email: string | null
}

interface MyDocumentsProps {
  partnerId?: string
  partnerType?: string
}

export default function MyDocuments({ partnerId, partnerType }: MyDocumentsProps) {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (partnerId) {
      loadDocuments()
    }
  }, [partnerId])

  const loadDocuments = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (partnerId) params.append('partnerId', partnerId)

      const res = await fetch(`/api/admin/documents?${params.toString()}`)
      const data = await res.json()

      if (data.success) {
        setDocuments(data.documents || [])
      }
    } catch (err) {
      console.error('Failed to load documents:', err)
    } finally {
      setLoading(false)
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-400" />
      case 'viewed':
        return <Eye className="w-5 h-5 text-blue-400" />
      case 'sent':
        return <Clock className="w-5 h-5 text-yellow-400" />
      default:
        return <FileText className="w-5 h-5 text-[#64748B]" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'viewed':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      case 'sent':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  const completedDocs = documents.filter(d => d.status === 'completed')
  const pendingDocs = documents.filter(d => d.status !== 'completed')

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <FileText className="w-4 h-4 text-blue-400" />
            <span className="text-[#64748B] text-xs">Total Documents</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : documents.length}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="w-4 h-4 text-green-400" />
            <span className="text-[#64748B] text-xs">Signed Documents</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : completedDocs.length}</div>
        </div>
      </div>

      {/* Pending Documents Alert */}
      {pendingDocs.length > 0 && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-yellow-400" />
            <div>
              <p className="text-yellow-400 font-medium">Action Required</p>
              <p className="text-[#94A3B8] text-sm">
                You have {pendingDocs.length} document(s) awaiting your signature
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Documents List */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#2D3B5F]">
          <h3 className="text-lg font-semibold text-white">My Documents</h3>
          <p className="text-[#64748B] text-sm">Your signed agreements and contracts</p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B]">Loading documents...</div>
        ) : documents.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No documents yet</p>
            <p className="text-[#64748B] text-sm">Your signed documents will appear here</p>
          </div>
        ) : (
          <div className="divide-y divide-[#2D3B5F]">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="p-4 hover:bg-[#0A0F2C]/50 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-[#0A0F2C] rounded-lg flex items-center justify-center">
                    {getStatusIcon(doc.status)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-white font-medium">{doc.document_name}</p>
                        <p className="text-[#64748B] text-sm">{doc.document_label}</p>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(doc.status)}`}>
                        {doc.status === 'completed' ? 'Signed' : doc.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 mt-2 text-sm">
                      {doc.signed_at && (
                        <span className="text-green-400">
                          Signed {new Date(doc.signed_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 mt-3">
                      {doc.view_url && (
                        <a
                          href={doc.view_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0A0F2C] text-[#94A3B8] rounded-lg text-sm hover:text-white hover:bg-[#2D3B5F] transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                          View
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {doc.download_url && doc.status === 'completed' && (
                        <a
                          href={doc.download_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0EA5E9] text-white rounded-lg text-sm hover:bg-[#0EA5E9]/80 transition-colors"
                        >
                          <Download className="w-4 h-4" />
                          Download
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
