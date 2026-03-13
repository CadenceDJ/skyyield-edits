'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import { useToast } from '@/components/ui/Toast'
import {
  Search, Plus, Mail, Phone, Calendar, Send, ChevronDown, ChevronUp,
  Building2, Clock, CheckCircle, XCircle, ArrowRight, MessageSquare,
  Trash2, Eye, RefreshCw, Target, Download, Upload, Star, Archive,
  Bell, TrendingUp, Activity
} from 'lucide-react'

interface CRMTabProps {
  partnerId?: string
}

// Types
export type ProspectType = 'location_partner' | 'referral_partner' | 'channel_partner' | 'relationship_partner' | 'contractor'
export type ProspectStatus = 'new' | 'contacted' | 'qualified' | 'lost' | 'archived'

export interface ProspectActivity {
  id: string
  type: 'email' | 'call' | 'meeting' | 'note' | 'status_change' | 'form_sent'
  description: string
  created_at: string
  created_by: string
  metadata?: Record<string, any>
}

export interface Prospect {
  id: string
  prospect_type: ProspectType
  status: ProspectStatus
  first_name: string
  last_name: string
  email: string
  phone?: string
  title?: string
  company_name?: string
  city?: string
  state?: string
  source?: string
  last_contact_date?: string
  follow_up_count: number
  notes?: string
  created_at: string
  updated_at: string
  activities?: ProspectActivity[]
  lead_score?: number
  days_idle?: number
}

// Constants
const PROSPECT_TYPES = [
  { value: 'location_partner', label: 'Location Partner', color: 'bg-green-500/20 text-green-400' },
  { value: 'referral_partner', label: 'Referral Partner', color: 'bg-cyan-500/20 text-cyan-400' },
  { value: 'channel_partner', label: 'Channel Partner', color: 'bg-orange-500/20 text-orange-400' },
  { value: 'relationship_partner', label: 'Relationship Partner', color: 'bg-purple-500/20 text-purple-400' },
  { value: 'contractor', label: 'Contractor', color: 'bg-yellow-500/20 text-yellow-400' },
]

const PROSPECT_STATUSES = [
  { value: 'new', label: 'New', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  { value: 'contacted', label: 'Contacted', color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  { value: 'qualified', label: 'Qualified', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  { value: 'lost', label: 'Lost', color: 'bg-red-500/20 text-red-400 border-red-500/30' },
  { value: 'archived', label: 'Archived', color: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
]

const LEAD_SOURCES = ['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Trade Show', 'Partner', 'Google Ads', 'Social Media', 'Email Campaign', 'Other']

const ACTIVITY_ICONS: Record<string, any> = { email: Mail, call: Phone, meeting: Calendar, note: MessageSquare, status_change: ArrowRight, form_sent: Send }
const ACTIVITY_COLORS: Record<string, string> = { email: 'text-blue-400 bg-blue-500/20', call: 'text-green-400 bg-green-500/20', meeting: 'text-purple-400 bg-purple-500/20', note: 'text-yellow-400 bg-yellow-500/20', status_change: 'text-orange-400 bg-orange-500/20', form_sent: 'text-cyan-400 bg-cyan-500/20' }

// Helpers
const daysSinceLastAction = (lastContactDate?: string, createdAt?: string): number => {
  const ref = lastContactDate || createdAt
  if (!ref) return 0
  return Math.floor((Date.now() - new Date(ref).getTime()) / 86400000)
}

const getStagnancyColor = (days: number): string => {
  if (days <= 3) return 'text-green-400'
  if (days <= 7) return 'text-yellow-400'
  if (days <= 14) return 'text-orange-400'
  return 'text-red-400'
}

const calculateLeadScore = (p: Prospect): number => {
  let score = 0
  if (p.company_name) score += 15
  if (p.phone) score += 10
  if (['Referral', 'Partner', 'Website'].includes(p.source || '')) score += 20
  else if (p.source) score += 10
  score += Math.min((p.activities?.length || p.follow_up_count || 0) * 5, 25)
  const daysIdle = daysSinceLastAction(p.last_contact_date, p.created_at)
  if (daysIdle <= 3) score += 20
  else if (daysIdle <= 7) score += 10
  else if (daysIdle > 14) score -= 10
  if (p.status === 'contacted') score += 10
  if (p.status === 'qualified') score += 20
  return Math.max(0, Math.min(100, score))
}

const getScoreColor = (score: number): string => score >= 70 ? 'text-green-400' : score >= 40 ? 'text-yellow-400' : 'text-red-400'

const formatRelativeTime = (dateString: string): string => {
  const diffMs = Date.now() - new Date(dateString).getTime()
  const mins = Math.floor(diffMs / 60000)
  const hrs = Math.floor(diffMs / 3600000)
  const days = Math.floor(diffMs / 86400000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  if (hrs < 24) return `${hrs}h ago`
  if (days < 7) return `${days}d ago`
  return new Date(dateString).toLocaleDateString()
}

const exportToCSV = (prospects: Prospect[], filename: string) => {
  const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Company', 'Type', 'Status', 'Source', 'Score', 'Days Idle', 'Created']
  const rows = prospects.map(p => [p.first_name, p.last_name, p.email, p.phone || '', p.company_name || '', p.prospect_type, p.status, p.source || '', calculateLeadScore(p), daysSinceLastAction(p.last_contact_date, p.created_at), new Date(p.created_at).toLocaleDateString()])
  const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
}

export default function CRMTab({ partnerId }: CRMTabProps) {
  const { toast } = useToast()
  const [prospects, setProspects] = useState<Prospect[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [activeTab, setActiveTab] = useState<'active' | 'lost' | 'archived' | 'followups'>('active')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(null)
  const [showLogModal, setShowLogModal] = useState<'email' | 'call' | 'meeting' | null>(null)
  const [logDescription, setLogDescription] = useState('')
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [emailTemplates, setEmailTemplates] = useState<any[]>([])
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null)
  const [emailSubject, setEmailSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')
  const [showImportModal, setShowImportModal] = useState(false)
  const [importData, setImportData] = useState<any[]>([])
  const [importing, setImporting] = useState(false)
  const [sortBy, setSortBy] = useState<'name' | 'score' | 'days' | 'created'>('created')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState(false)
  const [newProspect, setNewProspect] = useState<Partial<Prospect>>({ prospect_type: 'location_partner', status: 'new', first_name: '', last_name: '', email: '', follow_up_count: 0 })
  const [newNote, setNewNote] = useState('')
  const [sendingInvite, setSendingInvite] = useState(false)
  const [sendingCalendly, setSendingCalendly] = useState(false)

  // Duplicate detection modal state
  const [showDuplicateModal, setShowDuplicateModal] = useState(false)
  const [duplicateData, setDuplicateData] = useState<{ existingPartners: any[], prospect: any, prospectId: string } | null>(null)

  const [sendingEmail, setSendingEmail] = useState(false)

  // Computed values
  const prospectsWithScores = useMemo(() => prospects.map(p => ({ ...p, lead_score: calculateLeadScore(p), days_idle: daysSinceLastAction(p.last_contact_date, p.created_at) })), [prospects])
  const followUpAlerts = useMemo(() => prospectsWithScores.filter(p => (p.days_idle || 0) > 7 && p.status !== 'lost' && p.status !== 'archived').sort((a, b) => (b.days_idle || 0) - (a.days_idle || 0)), [prospectsWithScores])
  
  const filteredProspects = useMemo(() => {
    let filtered = prospectsWithScores.filter(p => {
      if (activeTab === 'active' && (p.status === 'lost' || p.status === 'archived')) return false
      if (activeTab === 'lost' && p.status !== 'lost') return false
      if (activeTab === 'archived' && p.status !== 'archived') return false
      if (activeTab === 'followups' && ((p.days_idle || 0) <= 7 || p.status === 'lost' || p.status === 'archived')) return false
      if (typeFilter !== 'all' && p.prospect_type !== typeFilter) return false
      if (searchQuery) {
        const s = searchQuery.toLowerCase()
        return p.first_name?.toLowerCase().includes(s) || p.last_name?.toLowerCase().includes(s) || p.email?.toLowerCase().includes(s) || p.company_name?.toLowerCase().includes(s)
      }
      return true
    })
    filtered.sort((a, b) => {
      let cmp = 0
      if (sortBy === 'name') cmp = `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
      else if (sortBy === 'score') cmp = (a.lead_score || 0) - (b.lead_score || 0)
      else if (sortBy === 'days') cmp = (a.days_idle || 0) - (b.days_idle || 0)
      else cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      return sortOrder === 'asc' ? cmp : -cmp
    })
    return filtered
  }, [prospectsWithScores, activeTab, typeFilter, searchQuery, sortBy, sortOrder])

  const stats = useMemo(() => ({
    total: prospects.filter(p => p.status !== 'lost' && p.status !== 'archived').length,
    new: prospects.filter(p => p.status === 'new').length,
    contacted: prospects.filter(p => p.status === 'contacted').length,
    qualified: prospects.filter(p => p.status === 'qualified').length,
    lost: prospects.filter(p => p.status === 'lost').length,
    archived: prospects.filter(p => p.status === 'archived').length,
    followups: followUpAlerts.length,
    avgScore: prospectsWithScores.filter(p => p.status !== 'lost' && p.status !== 'archived').length > 0
      ? Math.round(prospectsWithScores.filter(p => p.status !== 'lost' && p.status !== 'archived').reduce((s, p) => s + (p.lead_score || 0), 0) / prospectsWithScores.filter(p => p.status !== 'lost' && p.status !== 'archived').length)
      : 0
  }), [prospects, followUpAlerts, prospectsWithScores])

  // API Functions
  const fetchProspects = async () => {
    setLoading(true)
    try {
      const url = partnerId ? `/api/crm/prospects?partnerId=${partnerId}` : '/api/crm/prospects'
      const res = await fetch(url)
      if (res.ok) { const data = await res.json(); setProspects(data.prospects || []) }
    } catch (err) { console.error('Error:', err) }
    finally { setLoading(false) }
  }

  const fetchEmailTemplates = async () => {
    try {
      const res = await fetch('/api/admin/settings/email-templates')
      if (res.ok) { const data = await res.json(); setEmailTemplates(data.templates || []) }
    } catch (err) { console.error('Error:', err) }
  }

  useEffect(() => { fetchProspects(); fetchEmailTemplates() }, [])

  const createProspect = async () => {
    try {
      const res = await fetch('/api/crm/prospects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newProspect) })
      if (res.ok) { setShowAddModal(false); setNewProspect({ prospect_type: 'location_partner', status: 'new', first_name: '', last_name: '', email: '', follow_up_count: 0 }); fetchProspects() }
    } catch (err) { console.error('Error:', err) }
  }

  const updateProspectStatus = async (id: string, newStatus: ProspectStatus, forceCreate = false) => {
    try {
      const prospect = prospects.find(p => p.id === id)
      
      if (newStatus === 'qualified' && prospect) {
        // Convert to pipeline partner
        const convertRes = await fetch(`/api/crm/prospects/${id}/convert`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ forceCreate })
        })
        const data = await convertRes.json()
        
        // Check for duplicate found
        if (data.duplicateFound && !forceCreate) {
          setDuplicateData({
            existingPartners: data.existingPartners,
            prospect: data.prospect,
            prospectId: id
          })
          setShowDuplicateModal(true)
          return
        }
        
        if (data.success) {
          // Send invite form
          await fetch(`/api/crm/prospects/${id}/invite`, { method: 'POST' })
          toast.success('Moved to Pipeline', `${prospect.first_name} sent application form`)
          fetchProspects()
          return
        } else {
          toast.error('Conversion Failed', data.error || 'Unknown error')
          return
        }
      }
      
      // Regular status update
      const res = await fetch(`/api/crm/prospects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      })
      if (res.ok) fetchProspects()
    } catch (err) { console.error('Error:', err) }
  }

  const sendInviteForm = async (prospect: Prospect) => {
    setSendingInvite(true)
    try {
      const res = await fetch(`/api/crm/prospects/${prospect.id}/invite`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) { toast.success('Invite Sent', `Sent to ${prospect.email}\n\nForm URL: ${data.formUrl}`); fetchProspects() }
      else toast.error('Error', data.error)
    } catch (err) { toast.error('Failed', 'Could not send invite') }
    finally { setSendingInvite(false) }
  }

  const logActivity = async (prospect: Prospect, type: 'email' | 'call' | 'meeting', description: string) => {
    try {
      await fetch(`/api/crm/prospects/${prospect.id}/activity`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, description: description || `${type} logged`, created_by: 'Admin' }) })
      await fetch(`/api/crm/prospects/${prospect.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ last_contact_date: new Date().toISOString(), follow_up_count: (prospect.follow_up_count || 0) + 1 }) })
      setShowLogModal(null); setLogDescription(''); fetchProspects()
      toast.success('Activity Logged', `${type.charAt(0).toUpperCase() + type.slice(1)} logged`)
    } catch (err) { console.error('Error:', err) }
  }

  const sendTemplateEmail = async (prospect: Prospect) => {
    if (!emailSubject) { toast.warning('Missing Info', 'Please enter a subject'); return }
    setSendingEmail(true)
    try {
      const res = await fetch('/api/email/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: prospect.email, subject: emailSubject, body: emailBody, variables: { first_name: prospect.first_name, last_name: prospect.last_name, company_name: prospect.company_name || '', email: prospect.email } }) })
      if (res.ok) {
        await fetch(`/api/crm/prospects/${prospect.id}/activity`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'email', description: `Email sent: ${emailSubject}`, created_by: 'Admin' }) })
        await fetch(`/api/crm/prospects/${prospect.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ last_contact_date: new Date().toISOString() }) })
        setShowEmailModal(false); setSelectedTemplate(null); setEmailSubject(''); setEmailBody(''); fetchProspects()
        toast.success('Email Sent', `Sent to ${prospect.email}`)
      } else { const data = await res.json(); toast.error('Error', data.error) }
    } catch (err) { toast.error('Failed', 'Could not send email') }
    finally { setSendingEmail(false) }
  }

  const sendCalendlyLink = async (prospect: Prospect) => {
    setSendingCalendly(true)
    try {
      // Fetch discovery link from DB
      let calendlyUrl = 'https://calendly.com/skyyield/discovery'
      try {
        const linkRes = await fetch('/api/admin/settings/calendly-links')
        if (linkRes.ok) {
          const linkData = await linkRes.json()
          const discoveryLink = (linkData.links || []).find((l: any) => l.slug === 'skyyield-discovery' || l.slug === 'discovery')
          if (discoveryLink?.url) calendlyUrl = discoveryLink.url
        }
      } catch {}

      const res = await fetch('/api/email/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: prospect.email, subject: 'Schedule a Call with SkyYield', body: `Hi ${prospect.first_name},\n\nI'd love to schedule a call to discuss how SkyYield can help you.\n\nPlease use the link below to pick a time:\n\n${calendlyUrl}\n\nBest,\nThe SkyYield Team` }) })
      if (res.ok) {
        await fetch(`/api/crm/prospects/${prospect.id}/activity`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'email', description: 'Calendly link sent', created_by: 'Admin' }) })
        await fetch(`/api/crm/prospects/${prospect.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ last_contact_date: new Date().toISOString() }) })
        fetchProspects(); toast.success('Calendly Sent', `Sent to ${prospect.email}`)
      } else { const data = await res.json(); toast.error('Error', data.error) }
    } catch (err) { toast.error('Failed', 'Could not send Calendly link') }
    finally { setSendingCalendly(false) }
  }

  const deleteProspect = async (id: string) => {
    if (!confirm('Delete this prospect?')) return
    try { const res = await fetch(`/api/crm/prospects/${id}`, { method: 'DELETE' }); if (res.ok) { setShowDetailModal(false); setSelectedProspect(null); fetchProspects() } } catch (err) { console.error('Error:', err) }
  }

  const addNote = async (id: string, note: string) => {
    if (!note.trim()) return
    try {
      await fetch(`/api/crm/prospects/${id}/activity`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'note', description: note, created_by: 'Admin' }) })
      setNewNote('')
      if (selectedProspect) { const res = await fetch(`/api/crm/prospects/${id}`); if (res.ok) { const data = await res.json(); setSelectedProspect(data.prospect) } }
      fetchProspects()
    } catch (err) { console.error('Error:', err) }
  }

  const bulkDelete = async () => {
    if (selectedIds.size === 0 || !confirm(`Delete ${selectedIds.size} prospects?`)) return
    setDeleting(true)
    try { await Promise.all(Array.from(selectedIds).map(id => fetch(`/api/crm/prospects/${id}`, { method: 'DELETE' }))); setSelectedIds(new Set()); fetchProspects() } catch (err) { console.error('Error:', err) }
    finally { setDeleting(false) }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      const lines = text.split('\n')
      const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, '').toLowerCase())
      const data = lines.slice(1).filter(l => l.trim()).map(line => {
        const vals = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || []
        const obj: any = {}
        headers.forEach((h, i) => { obj[h] = vals[i]?.replace(/"/g, '').trim() || '' })
        return obj
      })
      setImportData(data); setShowImportModal(true)
    }
    reader.readAsText(file)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const processImport = async () => {
    if (importData.length === 0) return
    setImporting(true)
    let success = 0, errors = 0
    for (const row of importData) {
      try {
        const p = { first_name: row['first name'] || row['first_name'] || '', last_name: row['last name'] || row['last_name'] || '', email: row['email'] || '', phone: row['phone'] || '', company_name: row['company'] || row['company name'] || '', source: row['source'] || 'Import', prospect_type: 'location_partner', status: 'new', notes: row['notes'] || '' }
        if (!p.first_name || !p.email) { errors++; continue }
        const res = await fetch('/api/crm/prospects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) })
        if (res.ok) success++; else errors++
      } catch { errors++ }
    }
    setImporting(false); setShowImportModal(false); setImportData([]); fetchProspects()
    toast.success('Import Complete', `\nImported: ${success}\nErrors: ${errors}`)
  }

  const getTypeColor = (type: string) => PROSPECT_TYPES.find(t => t.value === type)?.color || 'bg-gray-500/20 text-gray-400'
  const getStatusInfo = (status: string) => PROSPECT_STATUSES.find(s => s.value === status) || PROSPECT_STATUSES[0]
  const handleSort = (col: typeof sortBy) => { if (sortBy === col) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); else { setSortBy(col); setSortOrder('desc') } }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">CRM - Leads</h2>
          <p className="text-[#64748B]">Manage leads before they enter the pipeline</p>
        </div>
        <div className="flex items-center gap-3">
          <input type="file" ref={fileInputRef} accept=".csv" onChange={handleFileUpload} className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2 bg-[#1A1F3A] text-[#94A3B8] rounded-lg hover:bg-[#2D3B5F]"><Upload className="w-4 h-4" />Import</button>
          <button onClick={() => exportToCSV(filteredProspects, `leads-${new Date().toISOString().split('T')[0]}.csv`)} className="flex items-center gap-2 px-4 py-2 bg-[#1A1F3A] text-[#94A3B8] rounded-lg hover:bg-[#2D3B5F]"><Download className="w-4 h-4" />Export</button>
          <button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80"><Plus className="w-4 h-4" />Add Lead</button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-6 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4"><div className="text-[#64748B] text-sm">Active</div><div className="text-2xl font-bold text-white mt-1">{stats.total}</div></div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4"><div className="text-blue-400 text-sm">New</div><div className="text-2xl font-bold text-white mt-1">{stats.new}</div></div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4"><div className="text-yellow-400 text-sm">Contacted</div><div className="text-2xl font-bold text-white mt-1">{stats.contacted}</div></div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4"><div className="text-purple-400 text-sm">Qualified</div><div className="text-2xl font-bold text-white mt-1">{stats.qualified}</div></div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4"><div className="text-green-400 text-sm">Avg Score</div><div className="text-2xl font-bold text-white mt-1">{stats.avgScore}</div></div>
        <div className={`bg-[#1A1F3A] border rounded-xl p-4 ${stats.followups > 0 ? 'border-orange-500/50 bg-orange-500/10' : 'border-[#2D3B5F]'}`}><div className="text-orange-400 text-sm flex items-center gap-1"><Bell className="w-3 h-3" />Follow-up</div><div className="text-2xl font-bold text-white mt-1">{stats.followups}</div></div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-[#2D3B5F]">
        {[{ id: 'active', label: `Active (${stats.total})`, color: '[#0EA5E9]' }, { id: 'followups', label: `Follow-ups (${stats.followups})`, color: 'orange-400', icon: stats.followups > 0 }, { id: 'lost', label: `Lost (${stats.lost})`, color: 'red-400' }, { id: 'archived', label: `Archived (${stats.archived})`, color: 'gray-400' }].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors flex items-center gap-1 ${activeTab === tab.id ? `text-${tab.color} border-${tab.color}` : 'text-[#64748B] border-transparent hover:text-white'}`}>
            {tab.icon && <Bell className="w-3 h-3" />}{tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
          <input type="text" placeholder="Search..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]" />
        </div>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white">
          <option value="all">All Types</option>
          {PROSPECT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <button onClick={fetchProspects} className="p-2 bg-[#1A1F3A] text-[#64748B] rounded-lg hover:bg-[#2D3B5F]"><RefreshCw className="w-4 h-4" /></button>
        {selectedIds.size > 0 && <button onClick={bulkDelete} disabled={deleting} className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 disabled:opacity-50">{deleting ? 'Deleting...' : `Delete (${selectedIds.size})`}</button>}
      </div>

      {/* Table */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[#2D3B5F]">
              <th className="w-10 px-4 py-3"><input type="checkbox" checked={filteredProspects.length > 0 && selectedIds.size === filteredProspects.length} onChange={() => setSelectedIds(selectedIds.size === filteredProspects.length ? new Set() : new Set(filteredProspects.map(p => p.id)))} className="w-4 h-4 rounded border-[#2D3B5F] bg-[#0A0F2C]" /></th>
              <th className="text-left px-4 py-3 text-[#64748B] text-sm font-medium cursor-pointer hover:text-white" onClick={() => handleSort('name')}><div className="flex items-center gap-1">Contact {sortBy === 'name' && (sortOrder === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}</div></th>
              <th className="text-left px-4 py-3 text-[#64748B] text-sm font-medium">Company</th>
              <th className="text-left px-4 py-3 text-[#64748B] text-sm font-medium">Type</th>
              <th className="text-left px-4 py-3 text-[#64748B] text-sm font-medium">Status</th>
              <th className="text-center px-4 py-3 text-[#64748B] text-sm font-medium cursor-pointer hover:text-white" onClick={() => handleSort('score')}><div className="flex items-center justify-center gap-1">Score {sortBy === 'score' && (sortOrder === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}</div></th>
              <th className="text-center px-4 py-3 text-[#64748B] text-sm font-medium cursor-pointer hover:text-white" onClick={() => handleSort('days')}><div className="flex items-center justify-center gap-1">Idle {sortBy === 'days' && (sortOrder === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}</div></th>
              <th className="text-right px-4 py-3 text-[#64748B] text-sm font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={8} className="px-4 py-8 text-center text-[#64748B]"><RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />Loading...</td></tr>
            : filteredProspects.length === 0 ? <tr><td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">{activeTab === 'followups' ? 'No leads need follow-up! 🎉' : 'No leads found.'}</td></tr>
            : filteredProspects.map(p => {
              const statusInfo = getStatusInfo(p.status)
              const isSelected = selectedIds.has(p.id)
              return (
                <tr key={p.id} className={`border-b border-[#2D3B5F] hover:bg-[#0A0F2C]/50 cursor-pointer ${isSelected ? 'bg-[#0EA5E9]/10' : ''} ${(p.days_idle || 0) > 14 ? 'bg-red-500/5' : ''}`} onClick={() => { setSelectedProspect(p); setShowDetailModal(true) }}>
                  <td className="px-4 py-3" onClick={e => e.stopPropagation()}><input type="checkbox" checked={isSelected} onChange={() => { const s = new Set(selectedIds); if (s.has(p.id)) s.delete(p.id); else s.add(p.id); setSelectedIds(s) }} className="w-4 h-4 rounded border-[#2D3B5F] bg-[#0A0F2C]" /></td>
                  <td className="px-4 py-3"><div className="font-medium text-white">{p.first_name} {p.last_name}</div><div className="text-sm text-[#64748B]">{p.email}</div></td>
                  <td className="px-4 py-3 text-white">{p.company_name || '-'}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeColor(p.prospect_type)}`}>{PROSPECT_TYPES.find(t => t.value === p.prospect_type)?.label?.split(' ')[0]}</span></td>
                  <td className="px-4 py-3" onClick={e => e.stopPropagation()}><select value={p.status} onChange={e => updateProspectStatus(p.id, e.target.value as ProspectStatus)} className={`px-2 py-1 rounded text-xs font-medium border bg-transparent cursor-pointer ${statusInfo.color}`}><option value="new">New</option><option value="contacted">Contacted</option><option value="qualified">Qualified</option><option value="lost">Lost</option><option value="archived">Archived</option></select></td>
                  <td className="px-4 py-3 text-center"><div className="flex items-center justify-center gap-1"><TrendingUp className={`w-3 h-3 ${getScoreColor(p.lead_score || 0)}`} /><span className={`font-medium ${getScoreColor(p.lead_score || 0)}`}>{p.lead_score}</span></div></td>
                  <td className="px-4 py-3 text-center"><span className={`font-medium ${getStagnancyColor(p.days_idle || 0)}`}>{p.days_idle}d</span></td>
                  <td className="px-4 py-3" onClick={e => e.stopPropagation()}><div className="flex items-center justify-end gap-1">
                    <button onClick={() => { setSelectedProspect(p); setShowEmailModal(true) }} className="p-1.5 text-blue-400 hover:bg-blue-500/20 rounded" title="Send Email"><Mail className="w-4 h-4" /></button>
                    <button onClick={() => sendInviteForm(p)} className="p-1.5 text-[#0EA5E9] hover:bg-[#0EA5E9]/20 rounded" title="Send Invite"><Send className="w-4 h-4" /></button>
                    <button onClick={() => { setSelectedProspect(p); setShowDetailModal(true) }} className="p-1.5 text-[#64748B] hover:bg-[#2D3B5F] rounded" title="View"><Eye className="w-4 h-4" /></button>
                  </div></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-[#2D3B5F]"><h2 className="text-xl font-semibold text-white">Add New Lead</h2></div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-[#94A3B8] text-sm mb-2">First Name *</label><input type="text" value={newProspect.first_name || ''} onChange={e => setNewProspect({...newProspect, first_name: e.target.value})} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white" /></div>
                <div><label className="block text-[#94A3B8] text-sm mb-2">Last Name *</label><input type="text" value={newProspect.last_name || ''} onChange={e => setNewProspect({...newProspect, last_name: e.target.value})} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white" /></div>
              </div>
              <div><label className="block text-[#94A3B8] text-sm mb-2">Email *</label><input type="email" value={newProspect.email || ''} onChange={e => setNewProspect({...newProspect, email: e.target.value})} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white" /></div>
              <div><label className="block text-[#94A3B8] text-sm mb-2">Phone</label><input type="tel" value={newProspect.phone || ''} onChange={e => setNewProspect({...newProspect, phone: e.target.value})} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white" /></div>
              <div><label className="block text-[#94A3B8] text-sm mb-2">Company</label><input type="text" value={newProspect.company_name || ''} onChange={e => setNewProspect({...newProspect, company_name: e.target.value})} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-[#94A3B8] text-sm mb-2">Type</label><select value={newProspect.prospect_type || 'location_partner'} onChange={e => setNewProspect({...newProspect, prospect_type: e.target.value as ProspectType})} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white">{PROSPECT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                <div><label className="block text-[#94A3B8] text-sm mb-2">Source</label><select value={newProspect.source || ''} onChange={e => setNewProspect({...newProspect, source: e.target.value})} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"><option value="">Select...</option>{LEAD_SOURCES.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
              </div>
              <div><label className="block text-[#94A3B8] text-sm mb-2">Notes</label><textarea value={newProspect.notes || ''} onChange={e => setNewProspect({...newProspect, notes: e.target.value})} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white h-24" /></div>
            </div>
            <div className="p-6 border-t border-[#2D3B5F] flex justify-end gap-3">
              <button onClick={() => setShowAddModal(false)} className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]">Cancel</button>
              <button onClick={createProspect} disabled={!newProspect.first_name || !newProspect.last_name || !newProspect.email} className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50">Add Lead</button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedProspect && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-[#2D3B5F] flex items-start justify-between">
              <div><h2 className="text-xl font-semibold text-white">{selectedProspect.first_name} {selectedProspect.last_name}</h2><p className="text-[#64748B]">{selectedProspect.company_name || 'No company'}</p></div>
              <button onClick={() => { setShowDetailModal(false); setSelectedProspect(null) }} className="p-2 text-[#64748B] hover:text-white"><XCircle className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-6">
              {/* Status & Score */}
              <div className="flex items-center gap-4 flex-wrap">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getTypeColor(selectedProspect.prospect_type)}`}>{PROSPECT_TYPES.find(t => t.value === selectedProspect.prospect_type)?.label}</span>
                <select value={selectedProspect.status} onChange={e => updateProspectStatus(selectedProspect.id, e.target.value as ProspectStatus)} className="px-3 py-1 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm"><option value="new">New</option><option value="contacted">Contacted</option><option value="qualified">Qualified</option><option value="lost">Lost</option><option value="archived">Archived</option></select>
                <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm ${getScoreColor(calculateLeadScore(selectedProspect))} bg-[#0A0F2C]`}><TrendingUp className="w-3 h-3" />Score: {calculateLeadScore(selectedProspect)}</div>
              </div>
              {/* Contact Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#0A0F2C] rounded-lg p-4"><div className="text-[#64748B] text-sm mb-1">Email</div><a href={`mailto:${selectedProspect.email}`} className="text-white flex items-center gap-2 hover:text-[#0EA5E9]"><Mail className="w-4 h-4 text-[#0EA5E9]" />{selectedProspect.email}</a></div>
                <div className="bg-[#0A0F2C] rounded-lg p-4"><div className="text-[#64748B] text-sm mb-1">Phone</div>{selectedProspect.phone ? <a href={`tel:${selectedProspect.phone}`} className="text-white flex items-center gap-2 hover:text-[#0EA5E9]"><Phone className="w-4 h-4 text-[#0EA5E9]" />{selectedProspect.phone}</a> : <span className="text-[#64748B]">Not provided</span>}</div>
                <div className="bg-[#0A0F2C] rounded-lg p-4"><div className="text-[#64748B] text-sm mb-1">Source</div><div className="text-white flex items-center gap-2"><Target className="w-4 h-4 text-[#0EA5E9]" />{selectedProspect.source || 'Unknown'}</div></div>
                <div className="bg-[#0A0F2C] rounded-lg p-4"><div className="text-[#64748B] text-sm mb-1">Days Idle</div><div className={`font-medium flex items-center gap-2 ${getStagnancyColor(daysSinceLastAction(selectedProspect.last_contact_date, selectedProspect.created_at))}`}><Clock className="w-4 h-4" />{daysSinceLastAction(selectedProspect.last_contact_date, selectedProspect.created_at)} days</div></div>
              </div>
              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setShowEmailModal(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"><Mail className="w-4 h-4" />Send Email</button>
                <button onClick={() => sendInviteForm(selectedProspect)} disabled={sendingInvite} className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50"><Send className="w-4 h-4" />{sendingInvite ? 'Sending...' : 'Send Invite'}</button>
                <button onClick={() => setShowLogModal('email')} className="flex items-center gap-2 px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]"><Mail className="w-4 h-4" />Log Email</button>
                <button onClick={() => setShowLogModal('call')} className="flex items-center gap-2 px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]"><Phone className="w-4 h-4" />Log Call</button>
                <button onClick={() => setShowLogModal('meeting')} className="flex items-center gap-2 px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]"><Calendar className="w-4 h-4" />Log Meeting</button>
                <button onClick={() => sendCalendlyLink(selectedProspect)} disabled={sendingCalendly} className="flex items-center gap-2 px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 disabled:opacity-50"><Calendar className="w-4 h-4" />{sendingCalendly ? 'Sending...' : 'Send Calendly'}</button>
                <button onClick={() => deleteProspect(selectedProspect.id)} className="flex items-center gap-2 px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30"><Trash2 className="w-4 h-4" />Delete</button>
              </div>
              {/* Add Note */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <div className="text-[#64748B] text-sm mb-2">Add Note</div>
                <div className="flex gap-2">
                  <input type="text" value={newNote} onChange={e => setNewNote(e.target.value)} placeholder="Type a note..." onKeyDown={e => { if (e.key === 'Enter' && newNote.trim()) addNote(selectedProspect.id, newNote) }} className="flex-1 px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm" />
                  <button onClick={() => addNote(selectedProspect.id, newNote)} disabled={!newNote.trim()} className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50">Add</button>
                </div>
              </div>
              {/* Activity Timeline */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <div className="flex items-center gap-2 text-[#64748B] text-sm mb-4"><Activity className="w-4 h-4" />Activity Timeline</div>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {selectedProspect.activities && selectedProspect.activities.length > 0 ? selectedProspect.activities.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map(act => {
                    const Icon = ACTIVITY_ICONS[act.type] || MessageSquare
                    const colorClass = ACTIVITY_COLORS[act.type] || 'text-gray-400 bg-gray-500/20'
                    return (
                      <div key={act.id} className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg ${colorClass}`}><Icon className="w-4 h-4" /></div>
                        <div className="flex-1"><p className="text-white text-sm">{act.description}</p><p className="text-[#64748B] text-xs mt-1">{formatRelativeTime(act.created_at)} • {act.created_by}</p></div>
                      </div>
                    )
                  }) : <p className="text-[#64748B] text-sm">No activity yet</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Log Activity Modal */}
      {showLogModal && selectedProspect && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[60] p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-md w-full">
            <div className="p-6 border-b border-[#2D3B5F]"><h2 className="text-xl font-semibold text-white">Log {showLogModal.charAt(0).toUpperCase() + showLogModal.slice(1)}</h2></div>
            <div className="p-6"><label className="block text-[#94A3B8] text-sm mb-2">Description</label><textarea value={logDescription} onChange={e => setLogDescription(e.target.value)} placeholder={`What was the ${showLogModal} about?`} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white h-24" /></div>
            <div className="p-6 border-t border-[#2D3B5F] flex justify-end gap-3">
              <button onClick={() => { setShowLogModal(null); setLogDescription('') }} className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]">Cancel</button>
              <button onClick={() => logActivity(selectedProspect, showLogModal, logDescription)} className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80">Log</button>
            </div>
          </div>
        </div>
      )}

      {/* Email Modal */}
      {showEmailModal && selectedProspect && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[60] p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-[#2D3B5F]"><h2 className="text-xl font-semibold text-white">Send Email to {selectedProspect.first_name}</h2></div>
            <div className="p-6 space-y-4">
              <div><label className="block text-[#94A3B8] text-sm mb-2">Template (optional)</label><select value={selectedTemplate?.id || ''} onChange={e => { const t = emailTemplates.find(x => x.id === e.target.value); setSelectedTemplate(t || null); if (t) { setEmailSubject(t.subject || ''); setEmailBody(t.body_paragraphs?.join('\n\n') || t.body_text || '') } }} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"><option value="">Custom (no template)</option>{emailTemplates.filter(t => t.is_active || t.enabled).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
              <div><label className="block text-[#94A3B8] text-sm mb-2">Subject *</label><input type="text" value={emailSubject} onChange={e => setEmailSubject(e.target.value)} className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white" /></div>
              <div><label className="block text-[#94A3B8] text-sm mb-2">Body *</label><textarea value={emailBody} onChange={e => setEmailBody(e.target.value)} placeholder="Use {{first_name}}, {{company_name}} for variables" className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white h-48 font-mono text-sm" /><p className="text-[#64748B] text-xs mt-1">Variables: {'{{first_name}}'}, {'{{last_name}}'}, {'{{company_name}}'}</p></div>
            </div>
            <div className="p-6 border-t border-[#2D3B5F] flex justify-end gap-3">
              <button onClick={() => { setShowEmailModal(false); setSelectedTemplate(null); setEmailSubject(''); setEmailBody('') }} className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]">Cancel</button>
              <button onClick={() => sendTemplateEmail(selectedProspect)} disabled={sendingEmail || !emailSubject || !emailBody} className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50">{sendingEmail ? 'Sending...' : 'Send'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-[#2D3B5F]"><h2 className="text-xl font-semibold text-white">Import from CSV</h2></div>
            <div className="p-6">
              <p className="text-[#94A3B8] mb-4">Found {importData.length} rows. Preview:</p>
              <div className="bg-[#0A0F2C] rounded-lg p-4 max-h-64 overflow-auto">
                <table className="w-full text-sm"><thead><tr className="text-[#64748B] border-b border-[#2D3B5F]"><th className="text-left py-2">Name</th><th className="text-left py-2">Email</th><th className="text-left py-2">Company</th></tr></thead>
                <tbody>{importData.slice(0, 10).map((r, i) => <tr key={i} className="border-b border-[#2D3B5F]/50"><td className="py-2 text-white">{r['first name'] || r['first_name'] || ''} {r['last name'] || r['last_name'] || ''}</td><td className="py-2 text-white">{r['email'] || ''}</td><td className="py-2 text-white">{r['company'] || r['company name'] || ''}</td></tr>)}</tbody></table>
                {importData.length > 10 && <p className="text-[#64748B] text-sm mt-2">...and {importData.length - 10} more</p>}
              </div>
            </div>
            <div className="p-6 border-t border-[#2D3B5F] flex justify-end gap-3">
              <button onClick={() => { setShowImportModal(false); setImportData([]) }} className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]">Cancel</button>
              <button onClick={processImport} disabled={importing} className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50">{importing ? 'Importing...' : `Import ${importData.length}`}</button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Detection Modal */}
      {showDuplicateModal && duplicateData && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-lg w-full">
            <div className="p-6 border-b border-[#2D3B5F]">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <svg className="w-6 h-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                Duplicate Found
              </h2>
            </div>
            <div className="p-6">
              <p className="text-[#94A3B8] mb-4">
                A partner with email <span className="text-white font-medium">{duplicateData.prospect.email}</span> already exists in the pipeline:
              </p>
              <div className="bg-[#0A0F2C] rounded-lg p-4 space-y-3">
                {duplicateData.existingPartners.map((partner: any) => (
                  <div key={partner.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-white font-medium">{partner.name}</p>
                      <p className="text-[#64748B] text-sm">{partner.partnerId} • {partner.stage}</p>
                    </div>
                    <span className="text-[#64748B] text-sm">
                      {new Date(partner.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[#94A3B8] text-sm mt-4">
                Do you want to create a new partner anyway, or cancel?
              </p>
            </div>
            <div className="p-6 border-t border-[#2D3B5F] flex justify-end gap-3">
              <button
                onClick={() => { setShowDuplicateModal(false); setDuplicateData(null) }}
                className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowDuplicateModal(false)
                  updateProspectStatus(duplicateData.prospectId, 'qualified', true)
                  setDuplicateData(null)
                }}
                className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700"
              >
                Create Anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
