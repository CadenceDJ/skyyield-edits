// components/admin/PartnerDetailModal.tsx
'use client'

import { useState, useEffect } from 'react'
import { 
  X, User, Building2, Mail, Phone, MapPin, Calendar, Clock,
  ChevronRight, ChevronLeft, FileText, Activity, ExternalLink,
  Send, Check, AlertCircle, SkipForward, Trash2
} from 'lucide-react'
import { toast } from 'sonner'

interface Partner {
  id: string
  partner_id?: string
  type: string
  name: string
  email: string
  phone?: string
  company?: string
  stage: string
  status?: string
  city?: string
  state?: string
  address?: string
  created_at: string
  notes?: string
  referral_source?: string
  loi_status?: string
  contract_status?: string
  nda_status?: string
  venues?: any[]
  [key: string]: any
}

interface PartnerDetailModalProps {
  partner: Partner | null
  onClose: () => void
  onUpdate: () => void
  onDelete?: (partner: Partner) => void
}

const STAGES = [
  { id: 'application', name: 'Application' },
  { id: 'initial_review', name: 'Initial Review' },
  { id: 'discovery_scheduled', name: 'Discovery' },
  { id: 'post_call', name: 'Post-Call' },
  { id: 'venues_setup', name: 'Venues Setup' },
  { id: 'loi_sent', name: 'LOI Sent' },
  { id: 'loi_signed', name: 'LOI Signed' },
  { id: 'install', name: 'Install' },
  { id: 'trial', name: 'Trial' },
  { id: 'trial_ending', name: 'Trial Ending' },
  { id: 'contract_sent', name: 'Contract Sent' },
  { id: 'active', name: 'Active' },
]

export default function PartnerDetailModal({ partner, onClose, onUpdate, onDelete }: PartnerDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'documents' | 'activity'>('overview')
  const [loading, setLoading] = useState(false)
  const [activityLog, setActivityLog] = useState<any[]>([])
  const [showStageSelect, setShowStageSelect] = useState(false)

  useEffect(() => {
    if (partner) {
      fetchActivity()
    }
  }, [partner?.id])

  const fetchActivity = async () => {
    if (!partner) return
    try {
      const res = await fetch(`/api/activity-log?entityId=${partner.id}&limit=20`)
      if (res.ok) {
        const data = await res.json()
        setActivityLog(data.activities || [])
      }
    } catch (err) {
      console.error('Error fetching activity:', err)
    }
  }

  const updateStage = async (newStage: string) => {
    if (!partner) return
    setLoading(true)
    try {
      const endpoint = partner.type === 'Location Partner' 
        ? '/api/pipeline/partners'
        : partner.type === 'Referral' 
          ? '/api/pipeline/referral-partners'
          : '/api/pipeline/contractors'

      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: partner.id, pipeline_stage: newStage }),
      })

      if (res.ok) {
        toast.success(`Stage updated to ${newStage.replace(/_/g, ' ')}`)
        onUpdate()
        setShowStageSelect(false)
      } else {
        toast.error('Failed to update stage')
      }
    } catch (error) {
      toast.error('Failed to update stage')
    } finally {
      setLoading(false)
    }
  }

  const getStageIndex = (stage: string) => {
    return STAGES.findIndex(s => s.id === stage)
  }

  const moveToNextStage = () => {
    if (!partner) return
    const currentIndex = getStageIndex(partner.stage)
    if (currentIndex < STAGES.length - 1) {
      updateStage(STAGES[currentIndex + 1].id)
    }
  }

  const moveToPrevStage = () => {
    if (!partner) return
    const currentIndex = getStageIndex(partner.stage)
    if (currentIndex > 0) {
      updateStage(STAGES[currentIndex - 1].id)
    }
  }

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    })
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'Location Partner': return 'bg-purple-500/20 text-purple-400'
      case 'Referral': return 'bg-cyan-500/20 text-cyan-400'
      case 'Contractor': return 'bg-orange-500/20 text-orange-400'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const getDocStatus = (status: string | undefined) => {
    if (!status || status === 'not_sent') return { color: 'text-gray-400', label: 'Not Sent' }
    if (status === 'sent' || status === 'pending') return { color: 'text-yellow-400', label: 'Pending' }
    if (status === 'signed' || status === 'completed') return { color: 'text-green-400', label: 'Signed' }
    return { color: 'text-gray-400', label: status }
  }

  if (!partner) return null

  const currentStageIndex = getStageIndex(partner.stage)

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F] shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#0EA5E9]/20 rounded-full flex items-center justify-center">
              <User className="w-6 h-6 text-[#0EA5E9]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-semibold text-white">{partner.name || partner.email}</h2>
                <span className={`px-2 py-0.5 text-xs rounded ${getTypeColor(partner.type)}`}>{partner.type}</span>
              </div>
              {partner.company && <p className="text-[#94A3B8] text-sm">{partner.company}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a 
              href={`/admin/pipeline/partners/${partner.id}`}
              target="_blank"
              className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg"
              title="Open Full Page"
            >
              <ExternalLink className="w-5 h-5" />
            </a>
            <button onClick={onClose} className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Stage Progress */}
        <div className="px-4 py-3 border-b border-[#2D3B5F] bg-[#1A1F3A]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#94A3B8]">Pipeline Stage</span>
            <div className="flex items-center gap-2">
              <button
                onClick={moveToPrevStage}
                disabled={currentStageIndex <= 0 || loading}
                className="p-1 text-[#64748B] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => setShowStageSelect(!showStageSelect)}
                className="px-3 py-1 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg text-sm font-medium hover:bg-[#0EA5E9]/30"
              >
                {STAGES[currentStageIndex]?.name || partner.stage}
              </button>
              <button
                onClick={moveToNextStage}
                disabled={currentStageIndex >= STAGES.length - 1 || loading}
                className="p-1 text-[#64748B] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Stage Quick Select */}
          {showStageSelect && (
            <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-[#2D3B5F]">
              {STAGES.map((stage, idx) => (
                <button
                  key={stage.id}
                  onClick={() => updateStage(stage.id)}
                  disabled={loading}
                  className={`px-2 py-1 text-xs rounded transition-colors ${
                    idx === currentStageIndex
                      ? 'bg-[#0EA5E9] text-white'
                      : idx < currentStageIndex
                        ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                        : 'bg-[#2D3B5F] text-[#94A3B8] hover:bg-[#3D4B6F]'
                  }`}
                >
                  {stage.name}
                </button>
              ))}
            </div>
          )}

          {/* Progress Bar */}
          <div className="flex gap-1 mt-2">
            {STAGES.map((stage, idx) => (
              <div
                key={stage.id}
                className={`h-1 flex-1 rounded-full ${
                  idx <= currentStageIndex ? 'bg-[#0EA5E9]' : 'bg-[#2D3B5F]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#2D3B5F] shrink-0">
          {['overview', 'documents', 'activity'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors ${
                activeTab === tab
                  ? 'text-[#0EA5E9] border-[#0EA5E9]'
                  : 'text-[#64748B] border-transparent hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Contact Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#1A1F3A] rounded-lg p-4">
                  <div className="flex items-center gap-2 text-[#64748B] text-sm mb-1">
                    <Mail className="w-4 h-4" /> Email
                  </div>
                  <a href={`mailto:${partner.email}`} className="text-[#0EA5E9] hover:underline">
                    {partner.email}
                  </a>
                </div>
                <div className="bg-[#1A1F3A] rounded-lg p-4">
                  <div className="flex items-center gap-2 text-[#64748B] text-sm mb-1">
                    <Phone className="w-4 h-4" /> Phone
                  </div>
                  <span className="text-white">{partner.phone || 'N/A'}</span>
                </div>
                {(partner.city || partner.state) && (
                  <div className="bg-[#1A1F3A] rounded-lg p-4">
                    <div className="flex items-center gap-2 text-[#64748B] text-sm mb-1">
                      <MapPin className="w-4 h-4" /> Location
                    </div>
                    <span className="text-white">
                      {[partner.city, partner.state].filter(Boolean).join(', ')}
                    </span>
                  </div>
                )}
                <div className="bg-[#1A1F3A] rounded-lg p-4">
                  <div className="flex items-center gap-2 text-[#64748B] text-sm mb-1">
                    <Calendar className="w-4 h-4" /> Created
                  </div>
                  <span className="text-white">{formatDate(partner.created_at)}</span>
                </div>
              </div>

              {/* Company Info */}
              {partner.company && (
                <div className="bg-[#1A1F3A] rounded-lg p-4">
                  <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2">
                    <Building2 className="w-4 h-4" /> Company Details
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-[#64748B]">Company: </span>
                      <span className="text-white">{partner.company}</span>
                    </div>
                    {partner.address && (
                      <div>
                        <span className="text-[#64748B]">Address: </span>
                        <span className="text-white">{partner.address}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Notes */}
              {partner.notes && (
                <div className="bg-[#1A1F3A] rounded-lg p-4">
                  <div className="text-[#64748B] text-sm mb-2">Notes</div>
                  <p className="text-white text-sm whitespace-pre-wrap">{partner.notes}</p>
                </div>
              )}

              {/* Venues (for Location Partners) */}
              {partner.venues && partner.venues.length > 0 && (
                <div>
                  <h3 className="text-white font-medium mb-3">Venues ({partner.venues.length})</h3>
                  <div className="space-y-2">
                    {partner.venues.map((venue: any) => (
                      <div key={venue.id} className="bg-[#1A1F3A] rounded-lg p-3 flex items-center justify-between">
                        <div>
                          <div className="text-white font-medium">{venue.venue_name || venue.name}</div>
                          <div className="text-[#64748B] text-sm">
                            {[venue.city, venue.state].filter(Boolean).join(', ')}
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 text-xs rounded ${
                          venue.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'
                        }`}>
                          {venue.status || 'pending'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Documents Tab */}
          {activeTab === 'documents' && (
            <div className="space-y-4">
              <div className="bg-[#1A1F3A] rounded-lg p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-[#64748B]" />
                  <div>
                    <div className="text-white font-medium">NDA</div>
                    <div className={`text-sm ${getDocStatus(partner.nda_status).color}`}>
                      {getDocStatus(partner.nda_status).label}
                    </div>
                  </div>
                </div>
                <button className="px-3 py-1.5 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg text-sm hover:bg-[#0EA5E9]/30">
                  {partner.nda_status === 'signed' ? 'View' : 'Send'}
                </button>
              </div>

              <div className="bg-[#1A1F3A] rounded-lg p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-[#64748B]" />
                  <div>
                    <div className="text-white font-medium">Letter of Intent (LOI)</div>
                    <div className={`text-sm ${getDocStatus(partner.loi_status).color}`}>
                      {getDocStatus(partner.loi_status).label}
                    </div>
                  </div>
                </div>
                <button className="px-3 py-1.5 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg text-sm hover:bg-[#0EA5E9]/30">
                  {partner.loi_status === 'signed' ? 'View' : 'Send'}
                </button>
              </div>

              <div className="bg-[#1A1F3A] rounded-lg p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-[#64748B]" />
                  <div>
                    <div className="text-white font-medium">Contract</div>
                    <div className={`text-sm ${getDocStatus(partner.contract_status).color}`}>
                      {getDocStatus(partner.contract_status).label}
                    </div>
                  </div>
                </div>
                <button className="px-3 py-1.5 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg text-sm hover:bg-[#0EA5E9]/30">
                  {partner.contract_status === 'signed' ? 'View' : 'Send'}
                </button>
              </div>
            </div>
          )}

          {/* Activity Tab */}
          {activeTab === 'activity' && (
            <div className="space-y-3">
              {activityLog.length === 0 ? (
                <div className="text-center py-8">
                  <Activity className="w-10 h-10 text-[#64748B] mx-auto mb-2 opacity-50" />
                  <p className="text-[#64748B]">No activity recorded yet</p>
                </div>
              ) : (
                activityLog.map(log => (
                  <div key={log.id} className="bg-[#1A1F3A] rounded-lg p-3 flex items-start gap-3">
                    <div className="w-8 h-8 bg-[#0EA5E9]/20 rounded-full flex items-center justify-center shrink-0">
                      <Activity className="w-4 h-4 text-[#0EA5E9]" />
                    </div>
                    <div className="flex-1">
                      <p className="text-white text-sm">{log.description || log.action}</p>
                      <p className="text-[#64748B] text-xs mt-1">{formatDate(log.created_at)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-[#2D3B5F] shrink-0 bg-[#1A1F3A]">
          <div>
            {onDelete && (
              <button
                onClick={() => onDelete(partner)}
                className="px-4 py-2 text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-sm"
              >
                <Trash2 className="w-4 h-4 inline mr-1" /> Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] text-sm"
            >
              Close
            </button>
            {currentStageIndex < STAGES.length - 1 && (
              <button
                onClick={moveToNextStage}
                disabled={loading}
                className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 text-sm flex items-center gap-1"
              >
                Move to {STAGES[currentStageIndex + 1]?.name}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
