'use client'

import { useState, useEffect } from 'react'
import { Building2, Plus, Search, Edit2, X, Loader2, TrendingUp, DollarSign, Target } from 'lucide-react'
import { FormModal } from './DynamicForm'

interface VenuesTabProps {
  partnerId?: string
  isAdmin?: boolean
}

interface LocationPartner {
  company_legal_name: string
}

interface Venue {
  id: string
  venue_id: string
  venue_name: string
  city: string
  state: string
  status: string
  device_count: number
  location_partner_id: string
  location_partners?: LocationPartner
  helium_gateway_name: string | null
  helium_nas_id: string | null
  total_device_cost: number
  cumulative_return_usd: number
  xnet_earnings_tokens: number
  helium_earnings_tokens: number
  roi_percentage: number
  breakeven_status: 'hit' | 'approaching' | 'not_hit'
  breakeven_hit: boolean
}

interface Stats {
  total: number
  totalCost: number
  totalEarnings: number
  breakevenCount: number
  approachingCount: number
  avgROI: number
}

export default function VenuesTab({ partnerId, isAdmin = false }: VenuesTabProps) {
  const [venues, setVenues] = useState<Venue[]>([])
  const [partners, setPartners] = useState<any[]>([])
  const [stats, setStats] = useState<Stats>({ total: 0, totalCost: 0, totalEarnings: 0, breakevenCount: 0, approachingCount: 0, avgROI: 0 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showFormModal, setShowFormModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    venue_name: '',
    city: '',
    state: '',
    status: 'pending',
    location_partner_id: '',
    helium_gateway_name: '',
    helium_nas_id: '',
  })

  useEffect(() => {
    fetchVenues()
    fetchPartners()
  }, [partnerId])

  const fetchVenues = async () => {
    setLoading(true)
    try {
      const url = partnerId ? `/api/admin/venues?partnerId=${partnerId}` : '/api/admin/venues'
      const res = await fetch(url)
      const data = await res.json()
      if (data.venues) setVenues(data.venues)
      if (data.stats) setStats(data.stats)
    } catch (err) {
      console.error('Failed to fetch venues:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchPartners = async () => {
    try {
      const res = await fetch('/api/admin/partners')
      const data = await res.json()
      if (data.partners) setPartners(data.partners)
    } catch (err) {
      console.error('Failed to fetch partners:', err)
    }
  }

  const venueStats = {
    total: venues.length,
    active: venues.filter(v => v.status === 'active').length,
    trial: venues.filter(v => v.status === 'trial').length,
    pending: venues.filter(v => v.status === 'pending').length,
    withHelium: venues.filter(v => v.helium_gateway_name).length,
  }

  const filteredVenues = venues.filter(v =>
    v.venue_name?.toLowerCase().includes(search.toLowerCase()) ||
    v.venue_id?.toLowerCase().includes(search.toLowerCase()) ||
    v.city?.toLowerCase().includes(search.toLowerCase()) ||
    v.helium_gateway_name?.toLowerCase().includes(search.toLowerCase()) ||
    v.location_partners?.company_legal_name?.toLowerCase().includes(search.toLowerCase())
  )

  const openEditModal = (venue: Venue) => {
    setEditingVenue(venue)
    setFormData({
      venue_name: venue.venue_name || '',
      city: venue.city || '',
      state: venue.state || '',
      status: venue.status || 'pending',
      location_partner_id: venue.location_partner_id || '',
      helium_gateway_name: venue.helium_gateway_name || '',
      helium_nas_id: venue.helium_nas_id || '',
    })
    setShowEditModal(true)
  }

  const handleEditSave = async () => {
    if (!editingVenue) return
    setSaving(true)
    try {
      const res = await fetch('/api/admin/venues', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingVenue.id, ...formData })
      })
      if (res.ok) {
        setShowEditModal(false)
        fetchVenues()
      }
    } catch (err) {
      console.error('Save failed:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleFormSuccess = () => {
    setShowFormModal(false)
    fetchVenues()
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-400'
      case 'trial': return 'bg-blue-500/20 text-blue-400'
      case 'pending': return 'bg-yellow-500/20 text-yellow-400'
      case 'inactive': return 'bg-gray-500/20 text-gray-400'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const getROIColor = (roi: number, breakeven: boolean) => {
    if (breakeven) return 'text-green-400'
    if (roi >= 75) return 'text-yellow-400'
    if (roi > 0) return 'text-orange-400'
    return 'text-red-400'
  }

  const getROIBgColor = (roi: number, breakeven: boolean) => {
    if (breakeven) return 'bg-green-500/20'
    if (roi >= 75) return 'bg-yellow-500/20'
    if (roi > 0) return 'bg-orange-500/20'
    return 'bg-red-500/20'
  }

  const getBreakevenBadge = (status: string, roi: number, cost: number) => {
    if (status === 'hit') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs">
          <Target className="w-3 h-3" /> Hit
        </span>
      )
    }
    if (status === 'approaching') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded text-xs">
          <TrendingUp className="w-3 h-3" /> Close
        </span>
      )
    }
    return (
      <span className="px-2 py-1 bg-[#2D3B5F] text-[#94A3B8] rounded text-xs">
        {cost > 0 ? `${(100 - roi).toFixed(0)}% to go` : 'No cost'}
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Venues</h2>
          <p className="text-[#94A3B8] text-sm">Manage partner locations with ROI tracking</p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowFormModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80">
            <Plus className="w-4 h-4" />Add Venue
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="text-2xl font-bold text-white">{venueStats.total}</div>
          <div className="text-[#64748B] text-sm">Total Venues</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="text-2xl font-bold text-green-400">{venueStats.active}</div>
          <div className="text-[#64748B] text-sm">Active</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="text-2xl font-bold text-[#0EA5E9]">${stats.totalCost.toLocaleString()}</div>
          <div className="text-[#64748B] text-sm">Total Investment</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="text-2xl font-bold text-green-400">${stats.totalEarnings.toLocaleString()}</div>
          <div className="text-[#64748B] text-sm">Total Return</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className={`text-2xl font-bold ${getROIColor(stats.avgROI, stats.avgROI >= 100)}`}>{stats.avgROI.toFixed(1)}%</div>
          <div className="text-[#64748B] text-sm">Avg ROI</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="text-2xl font-bold text-green-400">{stats.breakevenCount}</div>
          <div className="text-[#64748B] text-sm">Breakeven Hit</div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#64748B]" />
        <input
          type="text"
          placeholder="Search venues, gateway names, partners..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
        />
      </div>

      {/* Venues Table */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#0A0F2C]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Venue</th>
                {isAdmin && <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Partner</th>}
                <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Location</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-[#64748B] uppercase">Devices</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Investment</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Return</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-[#64748B] uppercase">ROI</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-[#64748B] uppercase">Breakeven</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 10 : 9} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin mx-auto" />
                  </td>
                </tr>
              ) : filteredVenues.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 10 : 9} className="px-6 py-12 text-center text-[#64748B]">
                    No venues found
                  </td>
                </tr>
              ) : (
                filteredVenues.map((venue) => (
                  <tr key={venue.id} className="border-b border-[#2D3B5F] hover:bg-[#0A0F2C]/50">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-blue-400" />
                        </div>
                        <div>
                          <div className="text-white font-medium">{venue.venue_name}</div>
                          <div className="text-[#64748B] text-xs">{venue.venue_id}</div>
                        </div>
                      </div>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-4 text-[#94A3B8] text-sm">{venue.location_partners?.company_legal_name || 'N/A'}</td>
                    )}
                    <td className="px-4 py-4 text-[#94A3B8] text-sm">{venue.city}, {venue.state}</td>
                    <td className="px-4 py-4 text-center">
                      <span className="px-2 py-1 bg-purple-500/20 text-purple-400 rounded text-sm font-medium">
                        {venue.device_count || 0}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="text-white font-medium">${(venue.total_device_cost || 0).toLocaleString()}</div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="text-green-400 font-medium">${(venue.cumulative_return_usd || 0).toLocaleString()}</div>
                      <div className="text-[#64748B] text-xs">
                        {venue.xnet_earnings_tokens > 0 && <span className="text-orange-400">{venue.xnet_earnings_tokens} SYX</span>}
                        {venue.xnet_earnings_tokens > 0 && venue.helium_earnings_tokens > 0 && ' / '}
                        {venue.helium_earnings_tokens > 0 && <span className="text-purple-400">{venue.helium_earnings_tokens} HNT</span>}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className={`px-2 py-1 rounded text-sm font-bold ${getROIBgColor(venue.roi_percentage, venue.breakeven_hit)} ${getROIColor(venue.roi_percentage, venue.breakeven_hit)}`}>
                        {(venue.roi_percentage || 0).toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      {getBreakevenBadge(venue.breakeven_status, venue.roi_percentage, venue.total_device_cost)}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(venue.status)}`}>
                        {venue.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <button onClick={() => openEditModal(venue)} className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded">
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Venue Modal */}
      <FormModal slug="venue-onboarding" isOpen={showFormModal} onClose={() => setShowFormModal(false)} onSuccess={handleFormSuccess} />

      {/* Edit Venue Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white">Edit Venue</h3>
              <button onClick={() => setShowEditModal(false)} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm text-[#94A3B8] mb-1">Venue Name</label>
                <input
                  type="text"
                  value={formData.venue_name}
                  onChange={(e) => setFormData({ ...formData, venue_name: e.target.value })}
                  className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
              <div>
                <label className="block text-sm text-[#94A3B8] mb-1">Location Partner</label>
                <select
                  value={formData.location_partner_id}
                  onChange={(e) => setFormData({ ...formData, location_partner_id: e.target.value })}
                  className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                >
                  <option value="">Select Partner</option>
                  {partners.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.company_legal_name || p.dba_name || `${p.contact_first_name} ${p.contact_last_name}`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">City</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">State</label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>
              <div className="p-4 bg-purple-500/10 border border-purple-500/30 rounded-lg space-y-4">
                <div className="text-purple-400 text-sm font-medium">Helium (SYH) Configuration</div>
                <p className="text-[#64748B] text-xs">If this venue uses Helium, add the 3-word gateway name to link earnings.</p>
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">3-Word Gateway Name</label>
                  <input
                    type="text"
                    value={formData.helium_gateway_name}
                    onChange={(e) => setFormData({ ...formData, helium_gateway_name: e.target.value })}
                    placeholder="e.g., Quaint Lilac Cougar"
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-purple-500/50 rounded-lg text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Helium NAS ID (Optional)</label>
                  <input
                    type="text"
                    value={formData.helium_nas_id}
                    onChange={(e) => setFormData({ ...formData, helium_nas_id: e.target.value })}
                    placeholder="e.g., 0c:ea:14:fc:3f:d9"
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white font-mono focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm text-[#94A3B8] mb-1">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                >
                  <option value="pending">Pending</option>
                  <option value="trial">Trial</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              {/* ROI Summary (read-only) */}
              {editingVenue && editingVenue.total_device_cost > 0 && (
                <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg p-4">
                  <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-green-400" /> ROI Summary
                  </h4>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-[#64748B] text-xs">Investment</div>
                      <div className="text-white font-bold">${editingVenue.total_device_cost}</div>
                    </div>
                    <div>
                      <div className="text-[#64748B] text-xs">Return</div>
                      <div className="text-green-400 font-bold">${editingVenue.cumulative_return_usd}</div>
                    </div>
                    <div>
                      <div className="text-[#64748B] text-xs">ROI</div>
                      <div className={`font-bold ${getROIColor(editingVenue.roi_percentage, editingVenue.breakeven_hit)}`}>
                        {editingVenue.roi_percentage.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-3 p-6 border-t border-[#2D3B5F]">
              <button onClick={() => setShowEditModal(false)} className="px-4 py-2 text-[#94A3B8] hover:text-white">
                Cancel
              </button>
              <button
                onClick={handleEditSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
