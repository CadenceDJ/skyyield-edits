// components/admin/FormsTab.tsx
'use client'

import { useState, useEffect } from 'react'
import {
  FileText, Plus, ExternalLink, Copy, Edit2, RefreshCw,
  XCircle, Eye, Trash2, Search, User, Building2, Mail, Phone,
  MapPin, Calendar, DollarSign, FileCheck, Clock, Save, X, AlertCircle
} from 'lucide-react'
import { toast } from 'sonner'
import FormFieldEditor, { FormField } from './FormFieldEditor'

interface FormsTabProps {
  partnerId?: string
}

interface Form {
  id: string
  name: string
  slug: string
  description?: string
  category?: string
  form_type?: string
  pipeline_stage?: string | null  // null = main application form, otherwise stage-specific
  status: string
  submission_count?: number
  fields?: FormField[]
  settings?: any
  requires_signature?: boolean
  docuseal_template_id?: string
}

interface Submission {
  id: string
  form_id: string
  form_name: string
  form_type?: string
  name?: string
  email?: string
  data: Record<string, any>
  status: string
  processed: boolean
  created_at: string
  submitted_at?: string
  pipeline_type?: string
  pipeline_id?: string
}

interface Stats {
  total: number
  new: number
  reviewed: number
  approved: number
  rejected: number
}

type StatusFilter = 'all' | 'new' | 'reviewed' | 'approved' | 'rejected'

const FORM_CATEGORIES = [
  { value: 'applications', label: 'Applications' },
  { value: 'agreements', label: 'Agreements & Contracts' },
  { value: 'internal', label: 'Internal Forms' },
  { value: 'other', label: 'Other' },
]

const FORM_TYPES = [
  { value: 'location_partner', label: 'Location Partner' },
  { value: 'referral_partner', label: 'Referral Partner' },
  { value: 'contractor', label: 'Contractor' },
  { value: 'employee', label: 'Employee' },
  { value: 'general', label: 'General' },
]

// Fallback pipeline stages (used while DB stages load)
const DEFAULT_PIPELINE_STAGES: Record<string, { value: string; label: string }[]> = {
  location_partner: [
    { value: '', label: 'Main Application Form' },
    { value: 'initial_review', label: 'Initial Review' },
    { value: 'discovery_scheduled', label: 'Discovery' },
    { value: 'discovery_complete', label: 'Post-Call' },
    { value: 'venues_setup', label: 'Venues Setup' },
    { value: 'loi_sent', label: 'LOI Sent' },
    { value: 'loi_signed', label: 'LOI Signed' },
    { value: 'install_scheduled', label: 'Install' },
    { value: 'trial_active', label: 'Trial' },
    { value: 'trial_ending', label: 'Trial Ending' },
    { value: 'contract_decision', label: 'Contract Sent' },
    { value: 'active', label: 'Active' },
  ],
  referral_partner: [
    { value: '', label: 'Main Application Form' },
    { value: 'initial_review', label: 'Initial Review' },
    { value: 'discovery', label: 'Discovery' },
    { value: 'post_call', label: 'Post-Call' },
    { value: 'agreement_sent', label: 'Agreement Sent' },
    { value: 'agreement_signed', label: 'Agreement Signed' },
    { value: 'payment_setup', label: 'Payment Setup' },
    { value: 'active', label: 'Active' },
  ],
  contractor: [
    { value: '', label: 'Main Application Form' },
    { value: 'initial_review', label: 'Initial Review' },
    { value: 'background_check', label: 'Background Check' },
    { value: 'agreement_sent', label: 'Agreement Sent' },
    { value: 'agreement_signed', label: 'Agreement Signed' },
    { value: 'active', label: 'Active' },
  ],
  employee: [
    { value: '', label: 'Main Application Form' },
    { value: 'interview', label: 'Interview' },
    { value: 'offer_sent', label: 'Offer Sent' },
    { value: 'offer_signed', label: 'Offer Signed' },
    { value: 'noncompete_sent', label: 'Non-Compete' },
    { value: 'onboarding', label: 'Onboarding' },
    { value: 'active', label: 'Active' },
  ],
  general: [
    { value: '', label: 'Not Stage-Specific' },
  ],
}

export default function FormsTab({ partnerId }: FormsTabProps) {
  const [forms, setForms] = useState<Form[]>([])
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [stats, setStats] = useState<Stats>({ total: 0, new: 0, reviewed: 0, approved: 0, rejected: 0 })
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Submission detail modal
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [partnerDetails, setPartnerDetails] = useState<any>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [submissionForm, setSubmissionForm] = useState<Form | null>(null)

  // Form edit modal
  const [editingForm, setEditingForm] = useState<Form | null>(null)
  const [editFormData, setEditFormData] = useState<Partial<Form>>({})
  const [savingForm, setSavingForm] = useState(false)

  // Delete confirmations
  const [deleteConfirm, setDeleteConfirm] = useState<Submission | null>(null)
  const [deleteFormConfirm, setDeleteFormConfirm] = useState<Form | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Pipeline stages from DB
  const [pipelineStages, setPipelineStages] = useState<Record<string, { value: string; label: string }[]>>(DEFAULT_PIPELINE_STAGES)

  useEffect(() => {
    loadData()
    loadPipelineStages()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const formsRes = await fetch('/api/forms')
      if (formsRes.ok) {
        const formsData = await formsRes.json()
        setForms(formsData.forms || [])
      }

      const subsUrl = partnerId ? `/api/forms/submissions?partnerId=${partnerId}` : '/api/forms/submissions'
      const subsRes = await fetch(subsUrl)
      if (subsRes.ok) {
        const subsData = await subsRes.json()
        setSubmissions(subsData.submissions || [])
        setStats(subsData.stats || { total: 0, new: 0, reviewed: 0, approved: 0, rejected: 0 })
      }
    } catch (error) {
      console.error('Error loading data:', error)
      toast.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  const loadPipelineStages = async () => {
    try {
      const res = await fetch('/api/admin/settings/pipeline-stages')
      if (res.ok) {
        const data = await res.json()
        const stagesByType: Record<string, { value: string; label: string }[]> = { general: [{ value: '', label: 'Not Stage-Specific' }] }
        for (const stage of (data.stages || [])) {
          const pt = stage.partner_type
          if (!stagesByType[pt]) {
            stagesByType[pt] = [{ value: '', label: 'Main Application Form' }]
          }
          stagesByType[pt].push({ value: stage.slug, label: stage.name })
        }
        setPipelineStages(prev => ({ ...prev, ...stagesByType }))
      }
    } catch (err) {
      console.error('Failed to load pipeline stages:', err)
    }
  }

  const getFormSubmissionCount = (form: Form) => {
    const count = submissions.filter(s =>
      s.form_id === form.id ||
      s.form_name === form.name ||
      (s.pipeline_type === form.form_type)
    ).length
    return count || form.submission_count || 0
  }

  const loadPartnerDetails = async (submission: Submission) => {
    setSelectedSubmission(submission)
    setLoadingDetails(true)
    setPartnerDetails(null)

    // Find the form for this submission to know which fields to display
    const form = forms.find(f => f.id === submission.form_id || f.name === submission.form_name)
    setSubmissionForm(form || null)

    try {
      const type = submission.pipeline_type || submission.form_type
      let endpoint = ''

      if (type === 'referral_partner') {
        endpoint = `/api/pipeline/referral-partners?id=${submission.pipeline_id}`
      } else if (type === 'location_partner') {
        endpoint = `/api/pipeline/partners?id=${submission.pipeline_id}`
      } else if (type === 'contractor') {
        endpoint = `/api/pipeline/contractors?id=${submission.pipeline_id}`
      }

      if (endpoint && submission.pipeline_id) {
        const res = await fetch(endpoint)
        if (res.ok) {
          const data = await res.json()
          setPartnerDetails(data.partner || data)
        }
      }
    } catch (error) {
      console.error('Error loading partner details:', error)
    } finally {
      setLoadingDetails(false)
    }
  }

  const updateSubmissionStatus = async (submission: Submission, newStatus: string) => {
    setActionLoading(submission.id)
    try {
      const res = await fetch('/api/forms/submissions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: submission.id, status: newStatus, processed: newStatus === 'approved' }),
      })
      if (res.ok) {
        toast.success(`Submission ${newStatus}`)
        loadData()
        if (selectedSubmission?.id === submission.id) {
          setSelectedSubmission({ ...submission, status: newStatus })
        }
      } else {
        toast.error('Failed to update submission')
      }
    } catch (error) {
      toast.error('Failed to update submission')
    } finally {
      setActionLoading(null)
    }
  }

  const executeDelete = async (submission: Submission) => {
    setDeleteConfirm(null)
    setActionLoading(submission.id)
    try {
      const res = await fetch(`/api/forms/submissions?id=${submission.id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Submission deleted')
        loadData()
        if (selectedSubmission?.id === submission.id) {
          setSelectedSubmission(null)
        }
      } else {
        toast.error('Failed to delete submission')
      }
    } catch (error) {
      toast.error('Failed to delete submission')
    } finally {
      setActionLoading(null)
    }
  }

  // Form editing
  const openFormEditor = (form: Form) => {
    setEditingForm(form)
    setEditFormData({
      name: form.name,
      slug: form.slug,
      description: form.description || '',
      category: form.category || 'other',
      form_type: form.form_type || 'general',
      pipeline_stage: form.pipeline_stage || '',
      status: form.status || 'active',
      fields: form.fields || [],
      settings: form.settings || {},
      requires_signature: form.requires_signature || false,
      docuseal_template_id: form.docuseal_template_id || '',
    })
  }

  const createNewForm = () => {
    setEditingForm({ id: 'new', name: '', slug: '', status: 'active' } as Form)
    setEditFormData({
      name: '',
      slug: '',
      description: '',
      category: 'applications',
      form_type: 'general',
      pipeline_stage: '',
      status: 'active',
      fields: [],
      settings: {
        submitButtonText: 'Submit',
        successMessage: 'Thank you for your submission!',
      },
    })
  }

  const saveForm = async () => {
    if (!editingForm) return
    setSavingForm(true)

    try {
      const method = editingForm.id === 'new' ? 'POST' : 'PUT'
      const body = editingForm.id === 'new'
        ? editFormData
        : { id: editingForm.id, ...editFormData }

      const res = await fetch('/api/forms', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        toast.success(editingForm.id === 'new' ? 'Form created' : 'Form saved')
        setEditingForm(null)
        loadData()
      } else {
        toast.error('Failed to save form')
      }
    } catch (error) {
      toast.error('Failed to save form')
    } finally {
      setSavingForm(false)
    }
  }

  const deleteForm = async (form: Form) => {
    setDeleteFormConfirm(null)
    try {
      const res = await fetch(`/api/forms?id=${form.id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Form deleted')
        loadData()
      } else {
        toast.error('Failed to delete form')
      }
    } catch (error) {
      toast.error('Failed to delete form')
    }
  }

  const copyFormLink = (form: Form) => {
    navigator.clipboard.writeText(`${window.location.origin}/apply/${form.slug}`)
    toast.success('Link copied')
  }

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A'
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return 'N/A'
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    } catch { return 'N/A' }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'new': return 'bg-blue-500/20 text-blue-400'
      case 'reviewed': return 'bg-yellow-500/20 text-yellow-400'
      case 'approved': return 'bg-green-500/20 text-green-400'
      case 'rejected': return 'bg-red-500/20 text-red-400'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const getFormTypeColor = (type: string | undefined) => {
    switch (type) {
      case 'location_partner': return 'bg-purple-500/20 text-purple-400'
      case 'referral_partner': return 'bg-cyan-500/20 text-cyan-400'
      case 'contractor': return 'bg-orange-500/20 text-orange-400'
      case 'employee': return 'bg-pink-500/20 text-pink-400'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const getFormTypeLabel = (type: string | undefined) => {
    return FORM_TYPES.find(t => t.value === type)?.label || type || 'General'
  }

  const filteredSubmissions = submissions.filter(sub => {
    if (statusFilter !== 'all' && sub.status !== statusFilter) return false
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      return sub.name?.toLowerCase().includes(query) || sub.email?.toLowerCase().includes(query) || sub.form_name?.toLowerCase().includes(query)
    }
    return true
  })

  const statusTabs = [
    { id: 'all', label: 'All', count: stats.total, color: 'text-white' },
    { id: 'new', label: 'New', count: stats.new, color: 'text-blue-400' },
    { id: 'reviewed', label: 'Reviewed', count: stats.reviewed, color: 'text-yellow-400' },
    { id: 'approved', label: 'Approved', count: stats.approved, color: 'text-green-400' },
    { id: 'rejected', label: 'Rejected', count: stats.rejected, color: 'text-red-400' },
  ]

  // Render fields based on form configuration visibility
  const renderPartnerFields = () => {
    if (!partnerDetails) return null

    // If we have form field configuration, use visibility settings
    const fieldsToShow = submissionForm?.fields?.filter(f => f.visibility?.forms_review) || []

    if (fieldsToShow.length > 0) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fieldsToShow.map(field => {
            const value = partnerDetails[field.db_column]
            if (!value && value !== 0) return null
            return (
              <div key={field.id} className="bg-[#1A1F3A] rounded-lg p-3">
                <div className="text-xs text-[#64748B] mb-1">{field.label}</div>
                <div className="text-white text-sm">{String(value)}</div>
              </div>
            )
          })}
        </div>
      )
    }

    // Fallback: show all non-null fields grouped
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.entries(partnerDetails)
          .filter(([key, value]) => value && !['id', 'user_id', 'metadata', 'created_at', 'updated_at'].includes(key) && typeof value !== 'object')
          .map(([key, value]) => (
            <div key={key} className="bg-[#1A1F3A] rounded-lg p-3">
              <div className="text-xs text-[#64748B] mb-1">{key.replace(/_/g, ' ')}</div>
              <div className="text-white text-sm">{String(value)}</div>
            </div>
          ))
        }
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="text-[#94A3B8] text-sm">Total Submissions</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.total}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-blue-500/30 rounded-xl p-4">
          <div className="text-blue-400 text-sm">New</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.new}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-yellow-500/30 rounded-xl p-4">
          <div className="text-yellow-400 text-sm">Reviewed</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.reviewed}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-green-500/30 rounded-xl p-4">
          <div className="text-green-400 text-sm">Approved</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.approved}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-red-500/30 rounded-xl p-4">
          <div className="text-red-400 text-sm">Rejected</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.rejected}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Forms List */}
        <div className="lg:col-span-1 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white">Your Forms</h3>
            <button onClick={createNewForm} className="flex items-center gap-1 text-sm text-[#0EA5E9] hover:text-[#0EA5E9]/80">
              <Plus className="w-4 h-4" /> New Form
            </button>
          </div>
          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {forms.filter(f => f.status === 'active').map(form => (
              <div key={form.id} className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-4 hover:border-[#0EA5E9]/50 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-white font-medium">{form.name}</h4>
                  <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded">active</span>
                </div>
                <div className="text-[#64748B] text-xs mb-3">{getFormSubmissionCount(form)} submissions</div>
                <div className="flex items-center gap-2">
                  <button onClick={() => copyFormLink(form)} className="p-1.5 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded" title="Copy Link">
                    <Copy className="w-4 h-4" />
                  </button>
                  <a href={`/apply/${form.slug}`} target="_blank" className="p-1.5 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded" title="Open Form">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button onClick={() => openFormEditor(form)} className="p-1.5 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded" title="Edit Form">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => setDeleteFormConfirm(form)} className="p-1.5 text-red-400 hover:bg-red-500/10 rounded" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Submissions Panel */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white">Submissions</h3>
            <button onClick={loadData} disabled={loading} className="flex items-center gap-2 px-3 py-1.5 text-sm text-[#94A3B8] hover:text-white hover:bg-[#2D3B5F] rounded-lg">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          <div className="flex items-center gap-1 border-b border-[#2D3B5F] overflow-x-auto">
            {statusTabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id as StatusFilter)}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  statusFilter === tab.id ? `${tab.color} border-current` : 'text-[#64748B] border-transparent hover:text-white'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search by name, email, or form..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
            />
          </div>

          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {loading ? (
              <div className="text-center py-8 text-[#64748B]">Loading...</div>
            ) : filteredSubmissions.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-12 h-12 text-[#64748B] mx-auto mb-3" />
                <p className="text-[#64748B]">No submissions found</p>
              </div>
            ) : (
              filteredSubmissions.map(submission => (
                <div key={submission.id} className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4 hover:border-[#0EA5E9]/30">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="text-white font-medium truncate">{submission.name || 'Unknown'}</h4>
                        <span className={`px-2 py-0.5 text-xs rounded ${getStatusColor(submission.status)}`}>{submission.status}</span>
                      </div>
                      <div className="text-sm text-[#94A3B8]">{submission.email}</div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className={`px-2 py-0.5 text-xs rounded ${getFormTypeColor(submission.form_type || submission.pipeline_type)}`}>
                          {getFormTypeLabel(submission.form_type || submission.pipeline_type)}
                        </span>
                        <span className="text-xs text-[#64748B]">{formatDate(submission.submitted_at || submission.created_at)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => loadPartnerDetails(submission)} className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg" title="View">
                        <Eye className="w-4 h-4" />
                      </button>
                      {submission.status === 'new' && (
                        <button onClick={() => updateSubmissionStatus(submission, 'reviewed')} className="px-2 py-1 text-xs text-yellow-400 bg-yellow-500/10 hover:bg-yellow-500/20 rounded">Reviewed</button>
                      )}
                      {(submission.status === 'new' || submission.status === 'reviewed') && (
                        <>
                          <button onClick={() => updateSubmissionStatus(submission, 'approved')} className="px-2 py-1 text-xs text-green-400 bg-green-500/10 hover:bg-green-500/20 rounded">Approve</button>
                          <button onClick={() => updateSubmissionStatus(submission, 'rejected')} className="px-2 py-1 text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded">Reject</button>
                        </>
                      )}
                      <button onClick={() => setDeleteConfirm(submission)} className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ========== FORM EDITOR MODAL ========== */}
      {editingForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F] shrink-0">
              <h2 className="text-xl font-semibold text-white">
                {editingForm.id === 'new' ? 'Create New Form' : `Edit: ${editingForm.name}`}
              </h2>
              <button onClick={() => setEditingForm(null)} className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-[#94A3B8] mb-1 block">Form Name *</label>
                  <input
                    type="text"
                    value={editFormData.name || ''}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
                <div>
                  <label className="text-sm text-[#94A3B8] mb-1 block">URL Slug *</label>
                  <input
                    type="text"
                    value={editFormData.slug || ''}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') }))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm text-[#94A3B8] mb-1 block">Description</label>
                <textarea
                  value={editFormData.description || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] h-16 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="text-sm text-[#94A3B8] mb-1 block">Category</label>
                  <select
                    value={editFormData.category || 'other'}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    {FORM_CATEGORIES.map(cat => <option key={cat.value} value={cat.value}>{cat.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-[#94A3B8] mb-1 block">Form Type (Data Storage)</label>
                  <select
                    value={editFormData.form_type || 'general'}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, form_type: e.target.value, pipeline_stage: '' }))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    {FORM_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-[#94A3B8] mb-1 block">Pipeline Stage</label>
                  <select
                    value={editFormData.pipeline_stage || ''}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, pipeline_stage: e.target.value || null }))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    {(pipelineStages[editFormData.form_type || 'general'] || pipelineStages.general || DEFAULT_PIPELINE_STAGES.general).map(stage => (
                      <option key={stage.value} value={stage.value}>{stage.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-[#94A3B8] mb-1 block">Status</label>
                  <select
                    value={editFormData.status || 'active'}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Form Field Editor */}
              <FormFieldEditor
                fields={editFormData.fields || []}
                formType={editFormData.form_type || 'general'}
                onChange={(fields) => setEditFormData(prev => ({ ...prev, fields }))}
              />
            </div>

            <div className="flex items-center justify-between p-4 border-t border-[#2D3B5F] shrink-0 bg-[#1A1F3A]">
              <button onClick={() => setEditingForm(null)} className="px-4 py-2 text-[#94A3B8] hover:text-white">Cancel</button>
              <button
                onClick={saveForm}
                disabled={savingForm || !editFormData.name || !editFormData.slug}
                className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50"
              >
                {savingForm ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Form
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========== SUBMISSION DETAIL MODAL ========== */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-full flex items-center justify-center">
                  <User className="w-5 h-5 text-[#0EA5E9]" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">{selectedSubmission.name || 'Unknown'}</h3>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 text-xs rounded ${getStatusColor(selectedSubmission.status)}`}>{selectedSubmission.status}</span>
                    <span className={`px-2 py-0.5 text-xs rounded ${getFormTypeColor(selectedSubmission.form_type || selectedSubmission.pipeline_type)}`}>
                      {getFormTypeLabel(selectedSubmission.form_type || selectedSubmission.pipeline_type)}
                    </span>
                  </div>
                </div>
              </div>
              <button onClick={() => { setSelectedSubmission(null); setPartnerDetails(null); setSubmissionForm(null) }} className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loadingDetails ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="w-8 h-8 text-[#0EA5E9] animate-spin" />
                </div>
              ) : partnerDetails ? (
                renderPartnerFields()
              ) : (
                <div className="text-center py-8 text-[#64748B]">
                  <p>No partner data linked.</p>
                  <pre className="mt-4 bg-[#0A0F2C] p-4 rounded-lg text-left text-sm overflow-auto">
                    {JSON.stringify(selectedSubmission.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between p-4 border-t border-[#2D3B5F] shrink-0 bg-[#1A1F3A]">
              <button onClick={() => { setSelectedSubmission(null); setDeleteConfirm(selectedSubmission) }} className="px-4 py-2 text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded-lg">Delete</button>
              <div className="flex items-center gap-2">
                {(selectedSubmission.status === 'new' || selectedSubmission.status === 'reviewed') && (
                  <>
                    <button onClick={() => { updateSubmissionStatus(selectedSubmission, 'approved'); setSelectedSubmission(null) }} className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600">Approve</button>
                    <button onClick={() => { updateSubmissionStatus(selectedSubmission, 'rejected'); setSelectedSubmission(null) }} className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600">Reject</button>
                  </>
                )}
                <button onClick={() => { setSelectedSubmission(null); setPartnerDetails(null); setSubmissionForm(null) }} className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modals */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-500/20 rounded-full flex items-center justify-center"><Trash2 className="w-5 h-5 text-red-400" /></div>
              <h3 className="text-lg font-semibold text-white">Delete Submission</h3>
            </div>
            <p className="text-[#94A3B8] mb-6">Delete submission from <span className="text-white font-medium">{deleteConfirm.name || deleteConfirm.email}</span>?</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg">Cancel</button>
              <button onClick={() => executeDelete(deleteConfirm)} className="px-4 py-2 bg-red-500 text-white rounded-lg">Delete</button>
            </div>
          </div>
        </div>
      )}

      {deleteFormConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-500/20 rounded-full flex items-center justify-center"><AlertCircle className="w-5 h-5 text-red-400" /></div>
              <h3 className="text-lg font-semibold text-white">Delete Form</h3>
            </div>
            <p className="text-[#94A3B8] mb-6">Delete <span className="text-white font-medium">{deleteFormConfirm.name}</span>? Existing submissions will NOT be deleted.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteFormConfirm(null)} className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg">Cancel</button>
              <button onClick={() => deleteForm(deleteFormConfirm)} className="px-4 py-2 bg-red-500 text-white rounded-lg">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
