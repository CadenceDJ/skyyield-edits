'use client'

import { useState, useEffect } from 'react'
import {
  DollarSign, Percent, Save, RefreshCw, Search,
  User, Building, ChevronDown, ChevronRight, Check, X, Edit2,
  Calculator, FileText, Send, HardDrive, Gift, Calendar,
  Users, Shield, Play, CheckCircle, XCircle, Clock,
  History, ClipboardList, CreditCard, AlertCircle, Eye
} from 'lucide-react'
import CommissionRunDetails from '@/components/admin/CommissionRunDetails'

interface CommissionManagementProps {
  partnerId?: string
}

interface Partner {
  id: string
  partner_id: string
  contact_name: string
  email: string
  company_name: string
  partner_type: 'location_partner' | 'referral_partner' | 'channel_partner' | 'relationship_partner'
  trolley_recipient_id: string | null
  trolley_status: string | null
  commission_structure_type: 'flat_fee' | 'percentage' | 'per_referral' | 'per_gb' | 'one_time' | 'hybrid' | 'none'
  commission_flat_fee_monthly: number
  commission_percentage: number
  commission_per_referral: number
  commission_per_gb: number
  commission_one_time_amount: number
  commission_one_time_paid: boolean
  commission_effective_date: string | null
  commission_notes: string | null
  has_minimum_guarantee: boolean
  minimum_guarantee_amount: number
  status: string
}

interface CommissionRun {
  id: string
  period: string
  status: 'pending' | 'approved' | 'rejected' | 'paid'
  total_amount: number
  total_partners: number
  calculated_at: string
  calculated_by: string | null
  approved_at: string | null
  approved_by: string | null
  rejected_at: string | null
  rejected_by: string | null
  rejection_reason: string | null
  notes: string | null
}

interface CommissionRunItem {
  id: string
  run_id: string
  partner_id: string
  partner_type: string
  partner_name: string
  company_name: string
  commission_amount: number
  calculation_method: string
  calculation_details: string
  revenue_basis: number | null
  minimum_guarantee_applied: boolean
}

interface Payout {
  id: string
  run_id: string
  partner_id: string
  partner_type: string
  partner_name: string
  company_name: string
  amount: number
  status: 'pending' | 'processing' | 'paid' | 'failed'
  trolley_payment_id: string | null
  paid_at: string | null
  created_at: string
}

interface AuditLogEntry {
  id: string
  action: string
  entity_type: string
  entity_id: string
  user_id: string | null
  user_email: string | null
  details: Record<string, any>
  created_at: string
}

type TabType = 'partners' | 'runs' | 'payouts' | 'settings'

export default function CommissionManagement({ partnerId }: CommissionManagementProps) {
  const [partners, setPartners] = useState<Partner[]>([])
  const [runs, setRuns] = useState<CommissionRun[]>([])
  const [runItems, setRunItems] = useState<Record<string, CommissionRunItem[]>>({})
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [scheduleSettings, setScheduleSettings] = useState({
    enabled: false,
    dayOfMonth: 1,
    hour: 9,
    autoApprove: false,
    notifyAdmin: true
  })
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<TabType>('partners')
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null)
  const [editForm, setEditForm] = useState<Partial<Partner>>({})
  const [expandedRuns, setExpandedRuns] = useState<Set<string>>(new Set())
  const [showNewRunModal, setShowNewRunModal] = useState(false)
  const [newRunPeriod, setNewRunPeriod] = useState('')
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null)

  // Bulk update state
  const [selectedPartners, setSelectedPartners] = useState<Set<string>>(new Set())
  const [showBulkModal, setShowBulkModal] = useState(false)
  const [bulkForm, setBulkForm] = useState<Partial<Partner>>({})

  useEffect(() => {
    loadData()
  }, [activeTab])

  const loadData = async () => {
    setLoading(true)
    try {
      if (activeTab === 'partners') {
        const partnersUrl = partnerId ? `/api/admin/commissions/partners?partnerId=${partnerId}` : '/api/admin/commissions/partners'
        const partnersRes = await fetch(partnersUrl)
        const partnersData = await partnersRes.json()
        if (partnersData.success) {
          setPartners(partnersData.partners || [])
        }
      } else if (activeTab === 'runs') {
        const runsRes = await fetch('/api/admin/commissions/runs')
        const runsData = await runsRes.json()
        if (runsData.success) {
          setRuns(runsData.runs || [])
        }
      } else if (activeTab === 'payouts') {
        const payoutsRes = await fetch('/api/admin/commissions/payouts')
        const payoutsData = await payoutsRes.json()
        if (payoutsData.success) {
          setPayouts(payoutsData.payouts || [])
        }
      } else if (activeTab === 'settings') {
        const settingsRes = await fetch('/api/admin/commissions/schedule')
        const settingsData = await settingsRes.json()
        if (settingsData.success) {
          setScheduleSettings(settingsData.settings || {
            enabled: false,
            dayOfMonth: 1,
            hour: 9,
            autoApprove: false,
            notifyAdmin: true
          })
        }
      }
    } catch (err) {
      console.error('Failed to load data:', err)
    } finally {
      setLoading(false)
    }
  }

  const loadRunItems = async (runId: string) => {
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/items`)
      const data = await res.json()
      if (data.success) {
        setRunItems(prev => ({ ...prev, [runId]: data.items || [] }))
      }
    } catch (err) {
      console.error('Failed to load run items:', err)
    }
  }

  const toggleRunExpanded = async (runId: string) => {
    const newExpanded = new Set(expandedRuns)
    if (newExpanded.has(runId)) {
      newExpanded.delete(runId)
    } else {
      newExpanded.add(runId)
      if (!runItems[runId]) {
        await loadRunItems(runId)
      }
    }
    setExpandedRuns(newExpanded)
  }

  const createNewRun = async () => {
    if (!newRunPeriod) return
    setSaving(true)
    try {
      const res = await fetch('/api/admin/commissions/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period: newRunPeriod })
      })
      const data = await res.json()
      if (data.success) {
        setShowNewRunModal(false)
        setNewRunPeriod('')
        loadData()
      } else {
        alert(data.error || 'Failed to create run')
      }
    } catch (err) {
      alert('Failed to create commission run')
    } finally {
      setSaving(false)
    }
  }

  const approveRun = async (runId: string) => {
    if (!confirm('Approve this commission run? This will queue all payouts for processing.')) return
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/approve`, {
        method: 'POST'
      })
      const data = await res.json()
      if (data.success) {
        loadData()
      } else {
        alert(data.error || 'Failed to approve run')
      }
    } catch (err) {
      alert('Failed to approve run')
    } finally {
      setSaving(false)
    }
  }

  const rejectRun = async (runId: string) => {
    const reason = prompt('Enter rejection reason:')
    if (!reason) return
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/commissions/runs/${runId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      })
      const data = await res.json()
      if (data.success) {
        loadData()
      } else {
        alert(data.error || 'Failed to reject run')
      }
    } catch (err) {
      alert('Failed to reject run')
    } finally {
      setSaving(false)
    }
  }

  const savePartnerCommission = async () => {
    if (!editingPartner) return
    setSaving(true)
    try {
      const res = await fetch('/api/admin/commissions/partners', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingPartner.id,
          partner_type: editingPartner.partner_type,
          ...editForm
        })
      })
      const data = await res.json()
      if (data.success) {
        loadData()
        setEditingPartner(null)
        setEditForm({})
      } else {
        alert(data.error || 'Failed to save')
      }
    } catch (err) {
      alert('Failed to save commission settings')
    } finally {
      setSaving(false)
    }
  }

  // Bulk selection toggle
  const togglePartnerSelection = (id: string) => {
    const newSelected = new Set(selectedPartners)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedPartners(newSelected)
  }

  // Select all visible partners
  const toggleSelectAll = () => {
    if (selectedPartners.size === filteredPartners.length) {
      setSelectedPartners(new Set())
    } else {
      setSelectedPartners(new Set(filteredPartners.map(p => p.id)))
    }
  }

  // Bulk update function
  const saveBulkCommission = async () => {
    if (selectedPartners.size === 0 || !bulkForm.commission_structure_type) return
    setSaving(true)
    try {
      const selectedPartnersData = partners.filter(p => selectedPartners.has(p.id))
      let successCount = 0
      let failCount = 0
      for (const partner of selectedPartnersData) {
        try {
          const res = await fetch('/api/admin/commissions/partners', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: partner.id,
              partner_type: partner.partner_type,
              ...bulkForm
            })
          })
          const data = await res.json()
          if (data.success) successCount++
          else failCount++
        } catch {
          failCount++
        }
      }
      loadData()
      setShowBulkModal(false)
      setBulkForm({})
      setSelectedPartners(new Set())
      alert(`Bulk update complete: ${successCount} updated, ${failCount} failed`)
    } catch (err) {
      alert('Bulk update failed')
    } finally {
      setSaving(false)
    }
  }

  const getPartnerTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      location_partner: 'Location Partner',
      referral_partner: 'Referral Partner',
      channel_partner: 'Channel Partner',
      relationship_partner: 'Relationship Partner'
    }
    return labels[type] || type
  }

  const getPartnerTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      location_partner: 'bg-green-500/20 text-green-400',
      referral_partner: 'bg-blue-500/20 text-blue-400',
      channel_partner: 'bg-purple-500/20 text-purple-400',
      relationship_partner: 'bg-orange-500/20 text-orange-400'
    }
    return colors[type] || 'bg-gray-500/20 text-gray-400'
  }

  const getCommissionDisplay = (partner: Partner) => {
    let display = ''
    switch (partner.commission_structure_type) {
      case 'percentage':
        display = `${partner.commission_percentage}% of revenue`
        break
      case 'flat_fee':
        display = `$${partner.commission_flat_fee_monthly}/mo`
        break
      case 'per_referral':
        display = `$${partner.commission_per_referral}/ref`
        break
      case 'per_gb':
        display = `$${partner.commission_per_gb}/GB`
        break
      case 'one_time':
        display = `$${partner.commission_one_time_amount} (one-time)${partner.commission_one_time_paid ? ' - PAID' : ''}`
        break
      case 'hybrid':
        display = `$${partner.commission_flat_fee_monthly} + ${partner.commission_percentage}%`
        break
      default:
        return 'Not Set'
    }
    if (partner.has_minimum_guarantee && partner.minimum_guarantee_amount > 0) {
      display += ` (min $${partner.minimum_guarantee_amount})`
    }
    return display
  }

  const getRunStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500/20 text-yellow-400'
      case 'approved': return 'bg-blue-500/20 text-blue-400'
      case 'rejected': return 'bg-red-500/20 text-red-400'
      case 'paid': return 'bg-[#10F981]/20 text-[#10F981]'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const getPayoutStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500/20 text-yellow-400'
      case 'processing': return 'bg-blue-500/20 text-blue-400'
      case 'paid': return 'bg-[#10F981]/20 text-[#10F981]'
      case 'failed': return 'bg-red-500/20 text-red-400'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const filteredPartners = partners.filter(p => {
    const matchesSearch = !searchTerm ||
      p.contact_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.partner_id?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = filterType === 'all' || p.partner_type === filterType
    return matchesSearch && matchesType
  })

  const filteredPayouts = payouts.filter(p => {
    if (!searchTerm) return true
    return p.partner_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           p.company_name?.toLowerCase().includes(searchTerm.toLowerCase())
  })

  // Tab configuration - easily customizable
  // Move tabs between mainTabs and dropdown by changing these arrays
  const allTabs: { key: TabType; label: string; icon: React.ElementType }[] = [
    { key: 'partners', label: 'Partner Rates', icon: Users },
    { key: 'runs', label: 'Commission Runs', icon: Play },
    { key: 'payouts', label: 'Payout History', icon: CreditCard },
    { key: 'settings', label: 'Schedule Settings', icon: Calendar }
  ]

  const mainTabKeys: TabType[] = ['partners', 'runs']  // Tabs shown in main row
  const dropdownConfig = {
    label: 'More',
    tabKeys: ['payouts', 'settings'] as TabType[]  // Tabs hidden in dropdown
  }

  const mainTabs = allTabs.filter(t => mainTabKeys.includes(t.key))
  const dropdownTabs = allTabs.filter(t => dropdownConfig.tabKeys.includes(t.key))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Commission Management</h2>
          <p className="text-[#94A3B8] text-sm">Configure partner commissions, run calculations, and track payments</p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'partners' && selectedPartners.size > 0 && (
            <button
              onClick={() => {
                setBulkForm({ commission_structure_type: 'percentage' })
                setShowBulkModal(true)
              }}
              className="flex items-center gap-2 px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600"
            >
              <Users className="w-4 h-4" />
              Bulk Update ({selectedPartners.size})
            </button>
          )}
          {activeTab === 'runs' && (
            <button
              onClick={() => setShowNewRunModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#10F981] text-[#0A0F2C] rounded-lg hover:bg-[#10F981]/80 font-medium"
            >
              <Calculator className="w-4 h-4" />
              Calculate New Run
            </button>
          )}
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs with Dropdown */}
      <div className="flex gap-2 flex-wrap items-center">
        {/* Main Tabs */}
        {mainTabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === tab.key
                ? 'bg-[#0EA5E9] text-white'
                : 'bg-[#1A1F3A] text-[#94A3B8] hover:text-white border border-[#2D3B5F]'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}

        {/* Dropdown for additional tabs */}
        {dropdownTabs.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                dropdownConfig.tabKeys.includes(activeTab)
                  ? 'bg-[#0EA5E9] text-white'
                  : 'bg-[#1A1F3A] text-[#94A3B8] hover:text-white border border-[#2D3B5F]'
              }`}
            >
              {dropdownConfig.tabKeys.includes(activeTab)
                ? allTabs.find(t => t.key === activeTab)?.label
                : dropdownConfig.label}
              <ChevronDown className={`w-4 h-4 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {dropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setDropdownOpen(false)}
                />
                <div className="absolute top-full left-0 mt-1 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg shadow-xl z-50 min-w-[200px] overflow-hidden">
                  {dropdownTabs.map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => {
                        setActiveTab(tab.key)
                        setDropdownOpen(false)
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                        activeTab === tab.key
                          ? 'bg-[#0EA5E9] text-white'
                          : 'text-[#94A3B8] hover:bg-[#2D3B5F] hover:text-white'
                      }`}
                    >
                      <tab.icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Search & Filter */}
      {(activeTab === 'partners' || activeTab === 'payouts') && (
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
            />
          </div>
          {activeTab === 'partners' && (
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
            >
              <option value="all">All Partner Types</option>
              <option value="location_partner">Location Partners</option>
              <option value="referral_partner">Referral Partners</option>
              <option value="channel_partner">Channel Partners</option>
              <option value="relationship_partner">Relationship Partners</option>
            </select>
          )}
        </div>
      )}

      {/* Partner Rates Tab */}
      {activeTab === 'partners' && (
        <div className="space-y-3">
          {filteredPartners.length > 0 && (
            <div className="flex items-center gap-3 px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg">
              <button
                onClick={toggleSelectAll}
                className={`w-5 h-5 rounded flex items-center justify-center transition-colors ${
                  selectedPartners.size === filteredPartners.length && filteredPartners.length > 0
                    ? 'bg-[#0EA5E9] text-white'
                    : 'bg-[#1A1F3A] border border-[#2D3B5F] hover:border-[#0EA5E9]'
                }`}
              >
                {selectedPartners.size === filteredPartners.length && filteredPartners.length > 0 && <Check className="w-3 h-3" />}
              </button>
              <span className="text-[#94A3B8] text-sm">
                {selectedPartners.size > 0
                  ? `${selectedPartners.size} partner${selectedPartners.size > 1 ? 's' : ''} selected`
                  : 'Select partners for bulk update'}
              </span>
            </div>
          )}
          {loading ? (
            <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-[#0EA5E9]" />
              <p className="text-[#94A3B8]">Loading partners...</p>
            </div>
          ) : filteredPartners.length === 0 ? (
            <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-12 text-center">
              <User className="w-12 h-12 mx-auto mb-3 text-[#64748B]" />
              <p className="text-[#94A3B8]">No partners found</p>
            </div>
          ) : (
            filteredPartners.map(partner => (
              <div
                key={partner.id}
                className={`bg-[#1A1F3A] border rounded-xl p-4 transition-colors ${
                  selectedPartners.has(partner.id)
                    ? 'border-[#0EA5E9] bg-[#0EA5E9]/5'
                    : 'border-[#2D3B5F] hover:border-[#0EA5E9]/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => togglePartnerSelection(partner.id)}
                      className={`w-5 h-5 rounded flex items-center justify-center transition-colors ${
                        selectedPartners.has(partner.id)
                          ? 'bg-[#0EA5E9] text-white'
                          : 'bg-[#0A0F2C] border border-[#2D3B5F] hover:border-[#0EA5E9]'
                      }`}
                    >
                      {selectedPartners.has(partner.id) && <Check className="w-3 h-3" />}
                    </button>
                    <div className="w-10 h-10 bg-[#2D3B5F] rounded-full flex items-center justify-center">
                      <Building className="w-5 h-5 text-[#94A3B8]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-white font-medium">{partner.contact_name}</span>
                        <span className={`px-2 py-0.5 rounded text-xs ${getPartnerTypeColor(partner.partner_type)}`}>
                          {getPartnerTypeLabel(partner.partner_type)}
                        </span>
                      </div>
                      <div className="text-[#64748B] text-sm">
                        {partner.company_name} • {partner.partner_id}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="flex items-center gap-2">
                        {partner.commission_structure_type === 'percentage' ? (
                          <Percent className="w-4 h-4 text-[#0EA5E9]" />
                        ) : (
                          <DollarSign className="w-4 h-4 text-[#10F981]" />
                        )}
                        <span className="text-white font-semibold text-lg">
                          {getCommissionDisplay(partner)}
                        </span>
                      </div>
                    </div>

                    <div className={`px-2 py-1 rounded text-xs ${
                      partner.trolley_status === 'active'
                        ? 'bg-green-500/20 text-green-400'
                        : 'bg-yellow-500/20 text-yellow-400'
                    }`}>
                      {partner.trolley_recipient_id || 'No Trolley'}
                    </div>

                    <button
                      onClick={() => {
                        setEditingPartner(partner)
                        setEditForm({
                          commission_structure_type: partner.commission_structure_type,
                          commission_flat_fee_monthly: partner.commission_flat_fee_monthly,
                          commission_percentage: partner.commission_percentage,
                          commission_per_referral: partner.commission_per_referral,
                          commission_per_gb: partner.commission_per_gb,
                          commission_one_time_amount: partner.commission_one_time_amount,
                          commission_one_time_paid: partner.commission_one_time_paid,
                          commission_effective_date: partner.commission_effective_date,
                          commission_notes: partner.commission_notes,
                          has_minimum_guarantee: partner.has_minimum_guarantee,
                          minimum_guarantee_amount: partner.minimum_guarantee_amount
                        })
                      }}
                      className="p-2 text-[#0EA5E9] bg-[#0EA5E9]/10 rounded hover:bg-[#0EA5E9]/20"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {partner.commission_notes && (
                  <div className="mt-3 pt-3 border-t border-[#2D3B5F]">
                    <p className="text-[#94A3B8] text-sm">{partner.commission_notes}</p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Commission Runs Tab */}
      {activeTab === 'runs' && (
        selectedRunId ? (
          <CommissionRunDetails
            runId={selectedRunId}
            onBack={() => setSelectedRunId(null)}
          />
        ) : (
          <div className="space-y-3">
            {loading ? (
              <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-12 text-center">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-[#0EA5E9]" />
                <p className="text-[#94A3B8]">Loading commission runs...</p>
              </div>
            ) : runs.length === 0 ? (
              <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-12 text-center">
                <Calculator className="w-12 h-12 mx-auto mb-3 text-[#64748B]" />
                <p className="text-[#94A3B8]">No commission runs found</p>
                <p className="text-[#64748B] text-sm mt-1">Click "Calculate New Run" to create one</p>
              </div>
            ) : (
              runs.map(run => (
                <div key={run.id} className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between p-4">
                    <div
                      className="flex items-center gap-4 flex-1 cursor-pointer hover:opacity-80"
                      onClick={() => setSelectedRunId(run.id)}
                    >
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="text-white font-semibold">
                            {run.period ? new Date(run.period).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'N/A'}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-xs uppercase font-medium ${getRunStatusColor(run.status)}`}>
                            {run.status}
                          </span>
                        </div>
                        <div className="text-[#64748B] text-sm">
                          {run.total_partners || 0} partners • Calculated {run.calculated_at ? new Date(run.calculated_at).toLocaleDateString() : 'N/A'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-[#10F981] font-bold text-xl">${(run.total_amount || 0).toLocaleString()}</div>
                        <div className="text-[#64748B] text-xs">Total Commission</div>
                      </div>

                      <button
                        onClick={() => setSelectedRunId(run.id)}
                        className="flex items-center gap-2 px-3 py-1.5 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg hover:bg-[#0EA5E9]/30 font-medium text-sm"
                      >
                        <Eye className="w-4 h-4" />
                        View Details
                      </button>

                      {['pending', 'pending_approval', 'calculated'].includes(run.status) && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => approveRun(run.id)}
                            disabled={saving}
                            className="flex items-center gap-1 px-3 py-1.5 bg-[#10F981] text-[#0A0F2C] rounded-lg hover:bg-[#10F981]/80 font-medium text-sm"
                          >
                            <CheckCircle className="w-4 h-4" />
                            Approve
                          </button>
                          <button
                            onClick={() => rejectRun(run.id)}
                            disabled={saving}
                            className="flex items-center gap-1 px-3 py-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium text-sm"
                          >
                            <XCircle className="w-4 h-4" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {run.rejection_reason && (
                    <div className="px-4 py-2 bg-red-500/10 border-t border-red-500/30">
                      <div className="flex items-center gap-2 text-red-400 text-sm">
                        <AlertCircle className="w-4 h-4" />
                        <span>Rejection reason: {run.rejection_reason}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )
      )}

      {/* Payout History Tab */}
      {activeTab === 'payouts' && (
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-[#0EA5E9]" />
              <p className="text-[#94A3B8]">Loading payouts...</p>
            </div>
          ) : filteredPayouts.length === 0 ? (
            <div className="p-12 text-center">
              <CreditCard className="w-12 h-12 mx-auto mb-3 text-[#64748B]" />
              <p className="text-[#94A3B8]">No payouts found</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#2D3B5F]">
                  <th className="text-left px-4 py-3 text-[#94A3B8] text-xs font-medium uppercase">Partner</th>
                  <th className="text-left px-4 py-3 text-[#94A3B8] text-xs font-medium uppercase">Type</th>
                  <th className="text-right px-4 py-3 text-[#94A3B8] text-xs font-medium uppercase">Amount</th>
                  <th className="text-center px-4 py-3 text-[#94A3B8] text-xs font-medium uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-[#94A3B8] text-xs font-medium uppercase">Payment ID</th>
                  <th className="text-left px-4 py-3 text-[#94A3B8] text-xs font-medium uppercase">Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayouts.map(payout => (
                  <tr key={payout.id} className="border-t border-[#2D3B5F] hover:bg-[#0A0F2C]/50">
                    <td className="px-4 py-3">
                      <div className="text-white font-medium">{payout.partner_name}</div>
                      <div className="text-[#64748B] text-sm">{payout.company_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-xs ${getPartnerTypeColor(payout.partner_type)}`}>
                        {getPartnerTypeLabel(payout.partner_type)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-[#10F981] font-semibold">${(payout.amount || 0).toFixed(2)}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-1 rounded text-xs uppercase font-medium ${getPayoutStatusColor(payout.status)}`}>
                        {payout.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#94A3B8] text-sm font-mono">
                      {payout.trolley_payment_id || '-'}
                    </td>
                    <td className="px-4 py-3 text-[#94A3B8] text-sm">
                      {payout.paid_at
                        ? new Date(payout.paid_at).toLocaleDateString()
                        : payout.created_at ? new Date(payout.created_at).toLocaleDateString() : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Schedule Settings Tab */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-semibold text-white">Automatic Commission Calculation</h3>
                <p className="text-[#94A3B8] text-sm mt-1">Configure automatic monthly commission runs</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={scheduleSettings.enabled}
                  onChange={(e) => setScheduleSettings(prev => ({ ...prev, enabled: e.target.checked }))}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-[#2D3B5F] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#10F981]"></div>
              </label>
            </div>

            <div className={`space-y-4 ${!scheduleSettings.enabled ? 'opacity-50 pointer-events-none' : ''}`}>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">Day of Month</label>
                  <select
                    value={scheduleSettings.dayOfMonth}
                    onChange={(e) => setScheduleSettings(prev => ({ ...prev, dayOfMonth: parseInt(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    {[1, 2, 3, 4, 5, 10, 15, 20, 25].map(day => (
                      <option key={day} value={day}>{day}{day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'} of each month</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">Time (UTC)</label>
                  <select
                    value={scheduleSettings.hour}
                    onChange={(e) => setScheduleSettings(prev => ({ ...prev, hour: parseInt(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={i}>{i.toString().padStart(2, '0')}:00 UTC</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border-t border-[#2D3B5F] pt-4 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scheduleSettings.autoApprove}
                    onChange={(e) => setScheduleSettings(prev => ({ ...prev, autoApprove: e.target.checked }))}
                    className="w-4 h-4 rounded border-[#2D3B5F] bg-[#0A0F2C] text-[#10F981] focus:ring-[#0EA5E9]"
                  />
                  <div>
                    <span className="text-white">Auto-approve runs</span>
                    <p className="text-[#64748B] text-xs">Automatically approve runs without manual review</p>
                  </div>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scheduleSettings.notifyAdmin}
                    onChange={(e) => setScheduleSettings(prev => ({ ...prev, notifyAdmin: e.target.checked }))}
                    className="w-4 h-4 rounded border-[#2D3B5F] bg-[#0A0F2C] text-[#10F981] focus:ring-[#0EA5E9]"
                  />
                  <div>
                    <span className="text-white">Email notification</span>
                    <p className="text-[#64748B] text-xs">Send email when calculation completes</p>
                  </div>
                </label>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#2D3B5F] flex items-center justify-between">
              <div className="text-[#64748B] text-sm">
                {scheduleSettings.enabled ? (
                  <span className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-[#10F981]" />
                    Next run: {scheduleSettings.dayOfMonth}{scheduleSettings.dayOfMonth === 1 ? 'st' : scheduleSettings.dayOfMonth === 2 ? 'nd' : scheduleSettings.dayOfMonth === 3 ? 'rd' : 'th'} of next month at {scheduleSettings.hour.toString().padStart(2, '0')}:00 UTC
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Automatic calculation is disabled
                  </span>
                )}
              </div>
              <button
                onClick={async () => {
                  setSavingSchedule(true)
                  try {
                    const res = await fetch('/api/admin/commissions/schedule', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(scheduleSettings)
                    })
                    const data = await res.json()
                    if (data.success) {
                      alert('Schedule settings saved!')
                    } else {
                      alert(data.error || 'Failed to save settings')
                    }
                  } catch (err) {
                    alert('Failed to save schedule settings')
                  } finally {
                    setSavingSchedule(false)
                  }
                }}
                disabled={savingSchedule}
                className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 font-medium disabled:opacity-50"
              >
                {savingSchedule ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Settings
              </button>
            </div>
          </div>

          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Vercel Cron Configuration</h3>
            <p className="text-[#94A3B8] text-sm mb-4">
              Add this to your <code className="bg-[#0A0F2C] px-2 py-1 rounded text-[#0EA5E9]">vercel.json</code>:
            </p>
            <div className="bg-[#0A0F2C] rounded-lg p-4 font-mono text-sm">
              <pre className="text-[#94A3B8] whitespace-pre-wrap">{`{
  "crons": [
    {
      "path": "/api/cron/commission-calculation",
      "schedule": "0 ${scheduleSettings.hour} ${scheduleSettings.dayOfMonth} * *"
    }
  ]
}`}</pre>
            </div>
          </div>
        </div>
      )}

      {/* New Run Modal */}
      {showNewRunModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-xl w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white">Calculate Commission Run</h3>
              <button
                onClick={() => { setShowNewRunModal(false); setNewRunPeriod('') }}
                className="p-2 text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <label className="block text-[#94A3B8] text-sm mb-2">Commission Period</label>
                <input
                  type="month"
                  value={newRunPeriod}
                  onChange={(e) => setNewRunPeriod(e.target.value)}
                  className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                />
                <p className="text-[#64748B] text-xs mt-1">Select the month to calculate commissions for</p>
              </div>

              <div className="bg-[#1A1F3A] rounded-lg p-3">
                <div className="flex items-center gap-2 text-[#0EA5E9]">
                  <AlertCircle className="w-4 h-4" />
                  <span className="text-sm font-medium">What happens next</span>
                </div>
                <ul className="mt-2 text-[#94A3B8] text-sm space-y-1">
                  <li>• Commissions calculated for all active partners</li>
                  <li>• Run created with "pending" status</li>
                  <li>• Review and approve to process payouts</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-[#2D3B5F]">
              <button
                onClick={() => { setShowNewRunModal(false); setNewRunPeriod('') }}
                className="px-4 py-2 text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={createNewRun}
                disabled={saving || !newRunPeriod}
                className="flex items-center gap-2 px-4 py-2 bg-[#10F981] text-[#0A0F2C] rounded-lg hover:bg-[#10F981]/80 font-medium disabled:opacity-50"
              >
                <Calculator className="w-4 h-4" />
                {saving ? 'Calculating...' : 'Calculate Commissions'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Commission Modal */}
      {editingPartner && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F] sticky top-0 bg-[#0A0F2C]">
              <h3 className="text-lg font-semibold text-white">Edit Commission Settings</h3>
              <button
                onClick={() => { setEditingPartner(null); setEditForm({}) }}
                className="p-2 text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div className="bg-[#1A1F3A] rounded-lg p-3">
                <div className="text-white font-medium">{editingPartner.contact_name}</div>
                <div className="text-[#64748B] text-sm">{editingPartner.company_name} • {editingPartner.partner_id}</div>
              </div>

              <div>
                <label className="block text-[#94A3B8] text-sm mb-2">Commission Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'percentage', label: '% of Revenue', icon: Percent },
                    { value: 'flat_fee', label: 'Flat Fee', icon: DollarSign },
                    { value: 'per_gb', label: '$ per GB', icon: HardDrive },
                    { value: 'per_referral', label: 'Per Referral', icon: User },
                    { value: 'one_time', label: 'One-Time', icon: Gift },
                    { value: 'hybrid', label: 'Hybrid', icon: Calculator },
                  ].map(type => (
                    <button
                      key={type.value}
                      onClick={() => setEditForm({ ...editForm, commission_structure_type: type.value as any })}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
                        editForm.commission_structure_type === type.value
                          ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white'
                          : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:border-[#0EA5E9]'
                      }`}
                    >
                      <type.icon className="w-4 h-4" />
                      {type.label}
                    </button>
                  ))}
                </div>
              </div>

              {(editForm.commission_structure_type === 'percentage' || editForm.commission_structure_type === 'hybrid') && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-1">Percentage Rate</label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={editForm.commission_percentage || 0}
                      onChange={(e) => setEditForm({ ...editForm, commission_percentage: parseFloat(e.target.value) })}
                      className="w-full px-3 py-2 pr-8 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                    <Percent className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  </div>
                </div>
              )}

              {(editForm.commission_structure_type === 'flat_fee' || editForm.commission_structure_type === 'hybrid') && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-1">Monthly Flat Fee</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="number"
                      step="10"
                      min="0"
                      value={editForm.commission_flat_fee_monthly || 0}
                      onChange={(e) => setEditForm({ ...editForm, commission_flat_fee_monthly: parseFloat(e.target.value) })}
                      className="w-full pl-8 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </div>
                </div>
              )}

              {editForm.commission_structure_type === 'per_referral' && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-1">Amount Per Referral</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="number"
                      step="25"
                      min="0"
                      value={editForm.commission_per_referral || 0}
                      onChange={(e) => setEditForm({ ...editForm, commission_per_referral: parseFloat(e.target.value) })}
                      className="w-full pl-8 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </div>
                </div>
              )}

              {editForm.commission_structure_type === 'per_gb' && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-1">Rate Per GB</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.commission_per_gb || 0}
                      onChange={(e) => setEditForm({ ...editForm, commission_per_gb: parseFloat(e.target.value) })}
                      className="w-full pl-8 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </div>
                </div>
              )}

              {editForm.commission_structure_type === 'one_time' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[#94A3B8] text-sm mb-1">One-Time Amount</label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                      <input
                        type="number"
                        step="100"
                        min="0"
                        value={editForm.commission_one_time_amount || 0}
                        onChange={(e) => setEditForm({ ...editForm, commission_one_time_amount: parseFloat(e.target.value) })}
                        className="w-full pl-8 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <button
                      type="button"
                      onClick={() => setEditForm({ ...editForm, commission_one_time_paid: !editForm.commission_one_time_paid })}
                      className={`w-5 h-5 rounded flex items-center justify-center ${
                        editForm.commission_one_time_paid
                          ? 'bg-[#10F981] text-[#0A0F2C]'
                          : 'bg-[#1A1F3A] border border-[#2D3B5F]'
                      }`}
                    >
                      {editForm.commission_one_time_paid && <Check className="w-3 h-3" />}
                    </button>
                    <span className="text-[#94A3B8] text-sm">Already Paid</span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-[#94A3B8] text-sm mb-1">Effective Date</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  <input
                    type="date"
                    value={editForm.commission_effective_date || ''}
                    onChange={(e) => setEditForm({ ...editForm, commission_effective_date: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div className="border-t border-[#2D3B5F] pt-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <label className="block text-white font-medium">Minimum Guarantee</label>
                    <p className="text-[#64748B] text-xs">Ensure partner receives at least this amount</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, has_minimum_guarantee: !editForm.has_minimum_guarantee })}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      editForm.has_minimum_guarantee ? 'bg-[#10F981]' : 'bg-[#2D3B5F]'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transform transition-transform ${
                      editForm.has_minimum_guarantee ? 'translate-x-6' : 'translate-x-0.5'
                    }`} />
                  </button>
                </div>
                {editForm.has_minimum_guarantee && (
                  <div>
                    <label className="block text-[#94A3B8] text-sm mb-1">Minimum Monthly Amount</label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                      <input
                        type="number"
                        step="50"
                        min="0"
                        value={editForm.minimum_guarantee_amount || 0}
                        onChange={(e) => setEditForm({ ...editForm, minimum_guarantee_amount: parseFloat(e.target.value) })}
                        className="w-full pl-8 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[#94A3B8] text-sm mb-1">Commission Notes</label>
                <textarea
                  value={editForm.commission_notes || ''}
                  onChange={(e) => setEditForm({ ...editForm, commission_notes: e.target.value })}
                  rows={3}
                  placeholder="Special terms, payment schedule, etc."
                  className="w-full px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-[#2D3B5F] sticky bottom-0 bg-[#0A0F2C]">
              <button
                onClick={() => { setEditingPartner(null); setEditForm({}) }}
                className="px-4 py-2 text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={savePartnerCommission}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Update Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-xl w-full max-w-lg">
            <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white">Bulk Update Commission Settings</h3>
              <button
                onClick={() => { setShowBulkModal(false); setBulkForm({}) }}
                className="p-2 text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-3">
                <div className="flex items-center gap-2 text-purple-300">
                  <Users className="w-5 h-5" />
                  <span className="font-medium">{selectedPartners.size} partner{selectedPartners.size > 1 ? 's' : ''} selected</span>
                </div>
              </div>

              <div>
                <label className="block text-[#94A3B8] text-sm mb-2">Commission Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'percentage', label: '% of Revenue', icon: Percent },
                    { value: 'flat_fee', label: 'Flat Fee', icon: DollarSign },
                    { value: 'per_gb', label: '$ per GB', icon: HardDrive },
                    { value: 'per_referral', label: 'Per Referral', icon: User },
                  ].map(type => (
                    <button
                      key={type.value}
                      onClick={() => setBulkForm({ ...bulkForm, commission_structure_type: type.value as any })}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
                        bulkForm.commission_structure_type === type.value
                          ? 'bg-purple-500 border-purple-500 text-white'
                          : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:border-purple-500'
                      }`}
                    >
                      <type.icon className="w-4 h-4" />
                      {type.label}
                    </button>
                  ))}
                </div>
              </div>

              {bulkForm.commission_structure_type === 'percentage' && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-1">Percentage Rate</label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={bulkForm.commission_percentage || 0}
                      onChange={(e) => setBulkForm({ ...bulkForm, commission_percentage: parseFloat(e.target.value) })}
                      className="w-full px-3 py-2 pr-8 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-purple-500"
                    />
                    <Percent className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  </div>
                </div>
              )}

              {bulkForm.commission_structure_type === 'flat_fee' && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-1">Monthly Flat Fee</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="number"
                      step="10"
                      min="0"
                      value={bulkForm.commission_flat_fee_monthly || 0}
                      onChange={(e) => setBulkForm({ ...bulkForm, commission_flat_fee_monthly: parseFloat(e.target.value) })}
                      className="w-full pl-8 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>
              )}

              {bulkForm.commission_structure_type === 'per_gb' && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-1">Rate Per GB</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={bulkForm.commission_per_gb || 0}
                      onChange={(e) => setBulkForm({ ...bulkForm, commission_per_gb: parseFloat(e.target.value) })}
                      className="w-full pl-8 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>
              )}

              {bulkForm.commission_structure_type === 'per_referral' && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-1">Amount Per Referral</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="number"
                      step="25"
                      min="0"
                      value={bulkForm.commission_per_referral || 0}
                      onChange={(e) => setBulkForm({ ...bulkForm, commission_per_referral: parseFloat(e.target.value) })}
                      className="w-full pl-8 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[#94A3B8] text-sm mb-1">Effective Date (Optional)</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  <input
                    type="date"
                    value={bulkForm.commission_effective_date || ''}
                    onChange={(e) => setBulkForm({ ...bulkForm, commission_effective_date: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-[#2D3B5F]">
              <button
                onClick={() => { setShowBulkModal(false); setBulkForm({}) }}
                className="px-4 py-2 text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={saveBulkCommission}
                disabled={saving || !bulkForm.commission_structure_type}
                className="flex items-center gap-2 px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 disabled:opacity-50"
              >
                <Users className="w-4 h-4" />
                {saving ? 'Updating...' : `Update ${selectedPartners.size} Partner${selectedPartners.size > 1 ? 's' : ''}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
