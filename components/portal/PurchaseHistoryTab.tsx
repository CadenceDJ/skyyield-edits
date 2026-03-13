'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  ShoppingCart, Package, Truck, CheckCircle, Clock, DollarSign,
  Calendar, Search, Filter, Download, X, ChevronDown, Building2
} from 'lucide-react'

interface PurchaseHistoryTabProps {
  partnerId?: string
  isAdmin?: boolean
}

interface Purchase {
  id: string
  request_number: string
  status: string
  source: string
  product_id: string
  product_name: string
  product_sku: string
  quantity: number
  unit_cost: number
  total_cost: number
  location_partner_id: string
  location_partner_name: string
  venue_id: string
  venue_name: string
  venue_location: string
  created_at: string
  approved_at: string | null
  ordered_at: string | null
  shipped_at: string | null
  received_at: string | null
  assigned_at: string | null
  tracking_number: string | null
  order_reference: string | null
  notes: string | null
  ownership: string
}

interface Stats {
  total: number
  pending: number
  approved: number
  ordered: number
  shipped: number
  received: number
  assigned: number
  cancelled: number
  totalValue: number
}

const STATUS_CONFIG: Record<string, { label: string; bgColor: string; textColor: string }> = {
  auto_created: { label: 'Auto-Created', bgColor: 'bg-blue-500/20', textColor: 'text-blue-400' },
  pending_approval: { label: 'Pending Approval', bgColor: 'bg-orange-500/20', textColor: 'text-orange-400' },
  approved: { label: 'Approved', bgColor: 'bg-green-500/20', textColor: 'text-green-400' },
  ordered: { label: 'Ordered', bgColor: 'bg-purple-500/20', textColor: 'text-purple-400' },
  shipped: { label: 'Shipped', bgColor: 'bg-indigo-500/20', textColor: 'text-indigo-400' },
  received: { label: 'Received', bgColor: 'bg-teal-500/20', textColor: 'text-teal-400' },
  assigned: { label: 'Assigned', bgColor: 'bg-emerald-500/20', textColor: 'text-emerald-400' },
  cancelled: { label: 'Cancelled', bgColor: 'bg-gray-500/20', textColor: 'text-gray-400' },
}

export default function PurchaseHistoryTab({ partnerId, isAdmin = false }: PurchaseHistoryTabProps) {
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [stats, setStats] = useState<Stats>({
    total: 0, pending: 0, approved: 0, ordered: 0, shipped: 0,
    received: 0, assigned: 0, cancelled: 0, totalValue: 0
  })
  const [loading, setLoading] = useState(true)
  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    loadPurchases()
  }, [partnerId, isAdmin, statusFilter, dateFrom, dateTo])

  const loadPurchases = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()

      if (partnerId) params.append('partnerId', partnerId)
      if (isAdmin) params.append('isAdmin', 'true')
      if (statusFilter) params.append('status', statusFilter)
      if (dateFrom) params.append('dateFrom', dateFrom)
      if (dateTo) params.append('dateTo', dateTo)

      const res = await fetch(`/api/portal/purchase-history?${params.toString()}`)
      const data = await res.json()

      if (data.success) {
        setPurchases(data.purchases || [])
        setStats(data.stats || stats)
      }
    } catch (err) {
      console.error('Failed to load purchase history:', err)
    } finally {
      setLoading(false)
    }
  }

  // Client-side search filter
  const filteredPurchases = useMemo(() => {
    if (!searchTerm) return purchases
    const term = searchTerm.toLowerCase()
    return purchases.filter(p =>
      p.request_number?.toLowerCase().includes(term) ||
      p.product_name?.toLowerCase().includes(term) ||
      p.location_partner_name?.toLowerCase().includes(term) ||
      p.venue_name?.toLowerCase().includes(term)
    )
  }, [purchases, searchTerm])

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'assigned':
      case 'received': return <CheckCircle className="w-5 h-5 text-emerald-400" />
      case 'shipped': return <Truck className="w-5 h-5 text-indigo-400" />
      case 'ordered': return <Package className="w-5 h-5 text-purple-400" />
      case 'approved': return <CheckCircle className="w-5 h-5 text-green-400" />
      default: return <Clock className="w-5 h-5 text-orange-400" />
    }
  }

  const getStatusBadge = (status: string) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending_approval
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${config.bgColor} ${config.textColor}`}>
        {config.label}
      </span>
    )
  }

  const exportToCSV = () => {
    const headers = ['Request #', 'Date', 'Product', 'Quantity', 'Cost', 'Partner', 'Venue', 'Status']
    const rows = filteredPurchases.map(p => [
      p.request_number,
      new Date(p.created_at).toLocaleDateString(),
      p.product_name,
      p.quantity,
      `$${p.total_cost?.toFixed(2)}`,
      p.location_partner_name,
      p.venue_name,
      STATUS_CONFIG[p.status]?.label || p.status
    ])

    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `purchase-history-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <ShoppingCart className="w-4 h-4 text-blue-400" />
            <span className="text-[#64748B] text-xs">Total Purchases</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.total}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span className="text-[#64748B] text-xs">Total Value</span>
          </div>
          <div className="text-xl font-bold text-white">${loading ? '...' : stats.totalValue.toLocaleString()}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-yellow-400" />
            <span className="text-[#64748B] text-xs">In Progress</span>
          </div>
          <div className="text-xl font-bold text-white">
            {loading ? '...' : stats.pending + stats.approved + stats.ordered + stats.shipped}
          </div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="w-4 h-4 text-green-400" />
            <span className="text-[#64748B] text-xs">Completed</span>
          </div>
          <div className="text-xl font-bold text-white">
            {loading ? '...' : stats.received + stats.assigned}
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
              placeholder="Search by request #, product, partner, venue..."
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
          <div className="mt-4 pt-4 border-t border-[#2D3B5F] grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Status Filter */}
            <div>
              <label className="block text-[#64748B] text-xs mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                <option value="">All Statuses</option>
                <option value="auto_created">Auto-Created</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="approved">Approved</option>
                <option value="ordered">Ordered</option>
                <option value="shipped">Shipped</option>
                <option value="received">Received</option>
                <option value="assigned">Assigned</option>
                <option value="cancelled">Cancelled</option>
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

      {/* Purchase History Table */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#2D3B5F]">
          <h3 className="text-lg font-semibold text-white">Purchase History</h3>
          <p className="text-[#64748B] text-sm">
            {isAdmin ? 'All device purchases across customers' : 'Purchases from customers you referred'}
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B]">Loading purchase history...</div>
        ) : filteredPurchases.length === 0 ? (
          <div className="p-8 text-center">
            <ShoppingCart className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No purchases found</p>
            <p className="text-[#64748B] text-sm">
              {searchTerm || statusFilter || dateFrom || dateTo
                ? 'Try adjusting your filters'
                : isAdmin
                ? 'No purchase requests have been created yet'
                : 'Purchases from your referred customers will appear here'
              }
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-[#0A0F2C]">
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Request #</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Date</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Product</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Qty</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Cost</th>
                  {isAdmin && (
                    <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Partner</th>
                  )}
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Venue</th>
                  <th className="text-left text-[#64748B] text-xs font-medium px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D3B5F]">
                {filteredPurchases.map((purchase) => (
                  <tr
                    key={purchase.id}
                    className="hover:bg-[#0A0F2C]/50 transition-colors cursor-pointer"
                    onClick={() => setSelectedPurchase(purchase)}
                  >
                    <td className="px-4 py-3">
                      <span className="text-white font-medium">{purchase.request_number}</span>
                    </td>
                    <td className="px-4 py-3 text-[#64748B] text-sm">
                      {new Date(purchase.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-white text-sm">{purchase.product_name}</p>
                        {purchase.product_sku && (
                          <p className="text-[#64748B] text-xs">{purchase.product_sku}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-white text-sm">{purchase.quantity}</td>
                    <td className="px-4 py-3 text-white text-sm">${purchase.total_cost?.toLocaleString()}</td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-[#64748B] text-sm">{purchase.location_partner_name || '-'}</td>
                    )}
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-white text-sm">{purchase.venue_name || '-'}</p>
                        {purchase.venue_location && (
                          <p className="text-[#64748B] text-xs">{purchase.venue_location}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(purchase.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Purchase Detail Modal */}
      {selectedPurchase && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setSelectedPurchase(null)}>
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-[#2D3B5F] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">{selectedPurchase.request_number}</h3>
                <p className="text-[#64748B] text-sm">{new Date(selectedPurchase.created_at).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-3">
                {getStatusBadge(selectedPurchase.status)}
                <button onClick={() => setSelectedPurchase(null)} className="text-[#64748B] hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {/* Product Details */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#0EA5E9]" />
                  Product Details
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[#64748B]">Product</p>
                    <p className="text-white">{selectedPurchase.product_name}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">SKU</p>
                    <p className="text-white">{selectedPurchase.product_sku || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Quantity</p>
                    <p className="text-white">{selectedPurchase.quantity}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Total Cost</p>
                    <p className="text-white font-medium">${selectedPurchase.total_cost?.toLocaleString()}</p>
                  </div>
                </div>
              </div>

              {/* Location Details */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#0EA5E9]" />
                  Location Details
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[#64748B]">Partner</p>
                    <p className="text-white">{selectedPurchase.location_partner_name || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Venue</p>
                    <p className="text-white">{selectedPurchase.venue_name || '-'}</p>
                  </div>
                  {selectedPurchase.venue_location && (
                    <div className="col-span-2">
                      <p className="text-[#64748B]">Location</p>
                      <p className="text-white">{selectedPurchase.venue_location}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Timeline */}
              <div className="bg-[#0A0F2C] rounded-lg p-4">
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0EA5E9]" />
                  Timeline
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Created</span>
                    <span className="text-white">{new Date(selectedPurchase.created_at).toLocaleString()}</span>
                  </div>
                  {selectedPurchase.approved_at && (
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Approved</span>
                      <span className="text-white">{new Date(selectedPurchase.approved_at).toLocaleString()}</span>
                    </div>
                  )}
                  {selectedPurchase.ordered_at && (
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Ordered</span>
                      <span className="text-white">{new Date(selectedPurchase.ordered_at).toLocaleString()}</span>
                    </div>
                  )}
                  {selectedPurchase.shipped_at && (
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Shipped</span>
                      <span className="text-white">{new Date(selectedPurchase.shipped_at).toLocaleString()}</span>
                    </div>
                  )}
                  {selectedPurchase.received_at && (
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Received</span>
                      <span className="text-white">{new Date(selectedPurchase.received_at).toLocaleString()}</span>
                    </div>
                  )}
                  {selectedPurchase.assigned_at && (
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Assigned</span>
                      <span className="text-white">{new Date(selectedPurchase.assigned_at).toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Tracking Info */}
              {(selectedPurchase.tracking_number || selectedPurchase.order_reference) && (
                <div className="bg-[#0A0F2C] rounded-lg p-4">
                  <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#0EA5E9]" />
                    Tracking Info
                  </h4>
                  <div className="space-y-2 text-sm">
                    {selectedPurchase.order_reference && (
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Order Reference</span>
                        <span className="text-white">{selectedPurchase.order_reference}</span>
                      </div>
                    )}
                    {selectedPurchase.tracking_number && (
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Tracking Number</span>
                        <span className="text-white">{selectedPurchase.tracking_number}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Notes */}
              {selectedPurchase.notes && (
                <div className="bg-[#0A0F2C] rounded-lg p-4">
                  <h4 className="text-white font-medium mb-2">Notes</h4>
                  <p className="text-[#64748B] text-sm">{selectedPurchase.notes}</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-[#2D3B5F]">
              <button
                onClick={() => setSelectedPurchase(null)}
                className="w-full px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
