'use client'

import { useState, useEffect } from 'react'
import { Wifi, Plus, Search, Edit2, X, Loader2, TrendingUp, DollarSign, Calendar, Target } from 'lucide-react'
import { FormModal } from './DynamicForm'

interface DevicesTabProps {
  partnerId?: string
  isAdmin?: boolean
}

interface Venue {
  id: string
  venue_id: string
  venue_name: string
  city: string
  state: string
  location_partner_id: string
  location_partners?: { company_legal_name: string }
  helium_gateway_name?: string
}

interface Device {
  id: string
  device_id: string
  device_name: string
  device_type: string
  serial_number: string
  mac_address: string
  status: string
  venue_id: string
  purchase_date: string | null
  purchase_cost: number
  installed_date: string | null
  cumulative_earnings_usd: number
  xnet_earnings: number
  helium_earnings: number
  days_since_purchase: number | null
  roi_percentage: number
  breakeven_hit: boolean
  breakeven_date: string | null
  venues?: {
    id: string
    venue_id: string
    venue_name: string
    city: string
    state: string
    location_partner_id: string
    location_partners?: { company_legal_name: string }
    helium_gateway_name?: string
  }
}

interface Stats {
  total: number
  totalCost: number
  totalEarnings: number
  breakevenCount: number
  avgROI: number
}

export default function DevicesTab({ partnerId, isAdmin = false }: DevicesTabProps) {
  const [devices, setDevices] = useState<Device[]>([])
  const [venues, setVenues] = useState<Venue[]>([])
  const [stats, setStats] = useState<Stats>({ total: 0, totalCost: 0, totalEarnings: 0, breakevenCount: 0, avgROI: 0 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showFormModal, setShowFormModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingDevice, setEditingDevice] = useState<Device | null>(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    device_name: '',
    device_type: 'access_point',
    serial_number: '',
    mac_address: '',
    venue_id: '',
    status: 'pending',
    purchase_date: '',
    purchase_cost: ''
  })

  useEffect(() => {
    fetchDevices()
    fetchVenues()
  }, [partnerId])

  const fetchDevices = async () => {
    setLoading(true)
    try {
      const url = partnerId ? `/api/admin/devices?partnerId=${partnerId}` : '/api/admin/devices'
      const res = await fetch(url)
      const data = await res.json()
      if (data.devices) setDevices(data.devices)
      if (data.stats) setStats(data.stats)
    } catch (err) {
      console.error('Failed to fetch devices:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchVenues = async () => {
    try {
      const url = partnerId ? `/api/admin/venues?partnerId=${partnerId}` : '/api/admin/venues'
      const res = await fetch(url)
      const data = await res.json()
      if (data.venues) setVenues(data.venues)
    } catch (err) {
      console.error('Failed to fetch venues:', err)
    }
  }

  const deviceStats = {
    total: devices.length,
    online: devices.filter(d => d.status === 'online' || d.status === 'active').length,
    offline: devices.filter(d => d.status === 'offline').length,
    pending: devices.filter(d => d.status === 'pending').length,
    unassigned: devices.filter(d => !d.venue_id).length,
  }

  const filteredDevices = devices.filter(d =>
    d.device_name?.toLowerCase().includes(search.toLowerCase()) ||
    d.device_id?.toLowerCase().includes(search.toLowerCase()) ||
    d.serial_number?.toLowerCase().includes(search.toLowerCase()) ||
    d.mac_address?.toLowerCase().includes(search.toLowerCase()) ||
    d.venues?.venue_name?.toLowerCase().includes(search.toLowerCase()) ||
    d.venues?.location_partners?.company_legal_name?.toLowerCase().includes(search.toLowerCase())
  )

  const openAddModal = () => setShowFormModal(true)

  const openEditModal = (device: Device) => {
    setEditingDevice(device)
    setFormData({
      device_name: device.device_name || '',
      device_type: device.device_type || 'access_point',
      serial_number: device.serial_number || '',
      mac_address: device.mac_address || '',
      venue_id: device.venue_id || '',
      status: device.status || 'pending',
      purchase_date: device.purchase_date || '',
      purchase_cost: device.purchase_cost?.toString() || ''
    })
    setShowEditModal(true)
  }

  const handleEditSave = async () => {
    if (!editingDevice) return
    setSaving(true)
    try {
      const res = await fetch('/api/admin/devices', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingDevice.id,
          ...formData,
          purchase_cost: formData.purchase_cost ? parseFloat(formData.purchase_cost) : 0
        })
      })
      if (res.ok) {
        setShowEditModal(false)
        fetchDevices()
      }
    } catch (err) {
      console.error('Save failed:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleFormSuccess = () => {
    setShowFormModal(false)
    fetchDevices()
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
      case 'active':
        return 'bg-green-500/20 text-green-400'
      case 'offline':
        return 'bg-red-500/20 text-red-400'
      case 'pending':
        return 'bg-yellow-500/20 text-yellow-400'
      default:
        return 'bg-gray-500/20 text-gray-400'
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Devices</h2>
          <p className="text-[#94A3B8] text-sm">Manage deployed network devices with ROI tracking</p>
        </div>
        {isAdmin && (
          <button onClick={openAddModal} className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80">
            <Plus className="w-4 h-4" />Add Device
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-4">
          <div className="text-2xl font-bold text-white">{deviceStats.total}</div>
          <div className="text-[#64748B] text-sm">Total Devices</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-4">
          <div className="text-2xl font-bold text-green-400">{deviceStats.online}</div>
          <div className="text-[#64748B] text-sm">Online</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-4">
          <div className="text-2xl font-bold text-[#0EA5E9]">${stats.totalCost.toLocaleString()}</div>
          <div className="text-[#64748B] text-sm">Total Investment</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-4">
          <div className="text-2xl font-bold text-green-400">${stats.totalEarnings.toLocaleString()}</div>
          <div className="text-[#64748B] text-sm">Total Earnings</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg p-4">
          <div className={`text-2xl font-bold ${getROIColor(stats.avgROI, stats.avgROI >= 100)}`}>{stats.avgROI.toFixed(1)}%</div>
          <div className="text-[#64748B] text-sm">Avg ROI</div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#64748B]" />
        <input
          type="text"
          placeholder="Search devices, venues, or partners..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
        />
      </div>

      {/* Devices Table */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#2D3B5F]">
                <th className="text-left px-4 py-4 text-[#64748B] text-sm font-medium">Device</th>
                <th className="text-left px-4 py-4 text-[#64748B] text-sm font-medium">Venue</th>
                {isAdmin && <th className="text-left px-4 py-4 text-[#64748B] text-sm font-medium">Partner</th>}
                <th className="text-left px-4 py-4 text-[#64748B] text-sm font-medium">Status</th>
                <th className="text-right px-4 py-4 text-[#64748B] text-sm font-medium">Cost</th>
                <th className="text-right px-4 py-4 text-[#64748B] text-sm font-medium">Earnings</th>
                <th className="text-right px-4 py-4 text-[#64748B] text-sm font-medium">ROI</th>
                <th className="text-center px-4 py-4 text-[#64748B] text-sm font-medium">Breakeven</th>
                <th className="text-right px-4 py-4 text-[#64748B] text-sm font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin mx-auto" />
                  </td>
                </tr>
              ) : filteredDevices.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="px-6 py-12 text-center text-[#64748B]">
                    No devices found
                  </td>
                </tr>
              ) : (
                filteredDevices.map((device) => (
                  <tr key={device.id} className="border-b border-[#2D3B5F] hover:bg-[#0A0F2C]/50">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center">
                          <Wifi className="w-5 h-5 text-purple-400" />
                        </div>
                        <div>
                          <div className="text-white font-medium">{device.device_name || device.device_type}</div>
                          <div className="text-[#64748B] text-xs">{device.device_id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[#94A3B8] text-sm">{device.venues?.venue_name || 'Unassigned'}</td>
                    {isAdmin && (
                      <td className="px-4 py-4 text-[#94A3B8] text-sm">{device.venues?.location_partners?.company_legal_name || 'N/A'}</td>
                    )}
                    <td className="px-4 py-4">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(device.status)}`}>
                        {device.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="text-white font-medium">${(device.purchase_cost || 0).toLocaleString()}</div>
                      {device.days_since_purchase && (
                        <div className="text-[#64748B] text-xs">{device.days_since_purchase}d ago</div>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="text-green-400 font-medium">${(device.cumulative_earnings_usd || 0).toLocaleString()}</div>
                      <div className="text-[#64748B] text-xs">
                        {device.xnet_earnings > 0 && <span className="text-orange-400">{device.xnet_earnings} SYX</span>}
                        {device.xnet_earnings > 0 && device.helium_earnings > 0 && ' / '}
                        {device.helium_earnings > 0 && <span className="text-purple-400">{device.helium_earnings} HNT</span>}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className={`px-2 py-1 rounded text-sm font-bold ${getROIBgColor(device.roi_percentage, device.breakeven_hit)} ${getROIColor(device.roi_percentage, device.breakeven_hit)}`}>
                        {device.roi_percentage.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      {device.breakeven_hit ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs">
                          <Target className="w-3 h-3" /> Hit
                        </span>
                      ) : device.roi_percentage >= 75 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded text-xs">
                          <TrendingUp className="w-3 h-3" /> Close
                        </span>
                      ) : (
                        <span className="px-2 py-1 bg-[#2D3B5F] text-[#94A3B8] rounded text-xs">
                          {device.purchase_cost > 0 ? `${(100 - device.roi_percentage).toFixed(0)}% to go` : 'No cost'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <button
                        onClick={() => openEditModal(device)}
                        className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded"
                      >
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

      {/* Add Device Modal */}
      <FormModal slug="device-onboarding" isOpen={showFormModal} onClose={() => setShowFormModal(false)} onSuccess={handleFormSuccess} />

      {/* Edit Device Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white">Edit Device</h3>
              <button onClick={() => setShowEditModal(false)} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm text-[#94A3B8] mb-1">Assign to Venue</label>
                <select
                  value={formData.venue_id}
                  onChange={(e) => setFormData({ ...formData, venue_id: e.target.value })}
                  className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                >
                  <option value="">Unassigned</option>
                  {venues.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.venue_name} - {v.location_partners?.company_legal_name || 'No Partner'} ({v.city}, {v.state})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-[#94A3B8] mb-1">Device Name</label>
                <input
                  type="text"
                  value={formData.device_name}
                  onChange={(e) => setFormData({ ...formData, device_name: e.target.value })}
                  placeholder="e.g., Lobby AP, Main Gateway"
                  className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Serial Number</label>
                  <input
                    type="text"
                    value={formData.serial_number}
                    onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">MAC Address</label>
                  <input
                    type="text"
                    value={formData.mac_address}
                    onChange={(e) => setFormData({ ...formData, mac_address: e.target.value })}
                    placeholder="AA:BB:CC:DD:EE:FF"
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white font-mono focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Device Type</label>
                  <select
                    value={formData.device_type}
                    onChange={(e) => setFormData({ ...formData, device_type: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    <option value="access_point">Access Point</option>
                    <option value="gateway">Gateway</option>
                    <option value="switch">Switch</option>
                    <option value="router">Router</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[#94A3B8] mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    <option value="pending">Pending</option>
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                    <option value="active">Active</option>
                  </select>
                </div>
              </div>

              {/* ROI Fields */}
              <div className="border-t border-[#2D3B5F] pt-4">
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-green-400" /> Investment Tracking
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-[#94A3B8] mb-1">Purchase Date</label>
                    <input
                      type="date"
                      value={formData.purchase_date}
                      onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                      className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-[#94A3B8] mb-1">Purchase Cost ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.purchase_cost}
                      onChange={(e) => setFormData({ ...formData, purchase_cost: e.target.value })}
                      placeholder="0.00"
                      className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </div>
                </div>
              </div>

              {/* Current ROI Display (read-only) */}
              {editingDevice && editingDevice.purchase_cost > 0 && (
                <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg p-4">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-[#64748B] text-xs">Days Active</div>
                      <div className="text-white font-bold">{editingDevice.days_since_purchase || '-'}</div>
                    </div>
                    <div>
                      <div className="text-[#64748B] text-xs">Earnings</div>
                      <div className="text-green-400 font-bold">${editingDevice.cumulative_earnings_usd}</div>
                    </div>
                    <div>
                      <div className="text-[#64748B] text-xs">ROI</div>
                      <div className={`font-bold ${getROIColor(editingDevice.roi_percentage, editingDevice.breakeven_hit)}`}>
                        {editingDevice.roi_percentage.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-[#2D3B5F]">
              <button onClick={() => setShowEditModal(false)} className="px-4 py-2 text-[#94A3B8] hover:text-white">
                Cancel
              </button>
              <button
                onClick={handleEditSave}
                disabled={saving}
                className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
