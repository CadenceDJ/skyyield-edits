'use client'

import { useState, useEffect } from 'react'
import { ShoppingCart, Package, Truck, CheckCircle, Clock, DollarSign, Calendar, ExternalLink } from 'lucide-react'

interface PurchasesTabProps {
  partnerId?: string
}

interface Order {
  id: string
  order_number: string
  status: string
  total: number
  created_at: string
  shipped_at?: string
  delivered_at?: string
  tracking_number?: string
  carrier?: string
  items: {
    product_name: string
    quantity: number
    unit_price: number
  }[]
}

export default function PurchasesTab({ partnerId }: PurchasesTabProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalSpent: 0,
    pendingOrders: 0,
    deliveredOrders: 0
  })
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)

  useEffect(() => {
    loadOrders()
  }, [partnerId])

  const loadOrders = async () => {
    try {
      const url = partnerId
        ? `/api/portal/purchases?partnerId=${partnerId}`
        : '/api/portal/purchases'
      const res = await fetch(url)
      const data = await res.json()

      if (data.success) {
        setOrders(data.orders || [])
        setStats(data.stats || stats)
      }
    } catch (err) {
      console.error('Failed to load orders:', err)
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered': return 'bg-green-500/20 text-green-400'
      case 'shipped': return 'bg-blue-500/20 text-blue-400'
      case 'processing': return 'bg-yellow-500/20 text-yellow-400'
      case 'pending': return 'bg-orange-500/20 text-orange-400'
      case 'cancelled': return 'bg-red-500/20 text-red-400'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'delivered': return <CheckCircle className="w-5 h-5 text-green-400" />
      case 'shipped': return <Truck className="w-5 h-5 text-blue-400" />
      case 'processing': return <Package className="w-5 h-5 text-yellow-400" />
      default: return <Clock className="w-5 h-5 text-orange-400" />
    }
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <ShoppingCart className="w-4 h-4 text-blue-400" />
            <span className="text-[#64748B] text-xs">Total Orders</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.totalOrders}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span className="text-[#64748B] text-xs">Total Spent</span>
          </div>
          <div className="text-xl font-bold text-white">${loading ? '...' : stats.totalSpent.toLocaleString()}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-yellow-400" />
            <span className="text-[#64748B] text-xs">Pending</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.pendingOrders}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="w-4 h-4 text-green-400" />
            <span className="text-[#64748B] text-xs">Delivered</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.deliveredOrders}</div>
        </div>
      </div>

      {/* Orders List */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#2D3B5F] flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Order History</h3>
            <p className="text-[#64748B] text-sm">Your equipment purchases</p>
          </div>
          <a href="/store" className="text-[#0EA5E9] text-sm hover:underline flex items-center gap-1">
            Visit Store <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B]">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center">
            <ShoppingCart className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No orders yet</p>
            <p className="text-[#64748B] text-sm">Visit the store to purchase equipment</p>
          </div>
        ) : (
          <div className="divide-y divide-[#2D3B5F]">
            {orders.map((order) => (
              <div
                key={order.id}
                className="p-4 hover:bg-[#0A0F2C]/50 transition-colors cursor-pointer"
                onClick={() => setSelectedOrder(order)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {getStatusIcon(order.status)}
                    <div>
                      <p className="text-white font-medium">{order.order_number}</p>
                      <p className="text-[#64748B] text-sm">
                        {order.items?.length || 0} item{order.items?.length !== 1 ? 's' : ''} • {new Date(order.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-white font-medium">${order.total?.toLocaleString()}</p>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(order.status)}`}>
                        {order.status}
                      </span>
                    </div>
                  </div>
                </div>

                {order.tracking_number && (
                  <div className="mt-2 flex items-center gap-2 text-[#64748B] text-sm">
                    <Truck className="w-4 h-4" />
                    <span>{order.carrier}: {order.tracking_number}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setSelectedOrder(null)}>
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-[#2D3B5F]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">Order {selectedOrder.order_number}</h3>
                  <p className="text-[#64748B] text-sm">{new Date(selectedOrder.created_at).toLocaleDateString()}</p>
                </div>
                <span className={`px-3 py-1 rounded text-sm font-medium ${getStatusColor(selectedOrder.status)}`}>
                  {selectedOrder.status}
                </span>
              </div>
            </div>

            <div className="p-6">
              <h4 className="text-white font-medium mb-3">Items</h4>
              <div className="space-y-2">
                {selectedOrder.items?.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-[#0A0F2C] rounded-lg">
                    <div>
                      <p className="text-white">{item.product_name}</p>
                      <p className="text-[#64748B] text-sm">Qty: {item.quantity}</p>
                    </div>
                    <p className="text-white">${(item.unit_price * item.quantity).toLocaleString()}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-4 border-t border-[#2D3B5F] flex items-center justify-between">
                <span className="text-[#64748B]">Total</span>
                <span className="text-xl font-bold text-white">${selectedOrder.total?.toLocaleString()}</span>
              </div>

              {selectedOrder.tracking_number && (
                <div className="mt-4 p-3 bg-[#0A0F2C] rounded-lg">
                  <p className="text-[#64748B] text-xs mb-1">Tracking</p>
                  <p className="text-white">{selectedOrder.carrier}: {selectedOrder.tracking_number}</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-[#2D3B5F]">
              <button
                onClick={() => setSelectedOrder(null)}
                className="w-full px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]"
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
