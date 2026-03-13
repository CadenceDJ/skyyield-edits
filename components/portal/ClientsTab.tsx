'use client'

import { useState, useEffect } from 'react'
import { Building2, Users, DollarSign, TrendingUp, MapPin, Calendar, ExternalLink } from 'lucide-react'

interface ClientsTabProps {
  partnerId?: string
  partnerType?: 'channel_partner' | 'relationship_partner'
}

interface Client {
  id: string
  partner_id: string
  company_legal_name: string
  dba_name: string
  city: string
  state: string
  pipeline_stage: string
  venue_count: number
  device_count: number
  monthly_earnings: number
  created_at: string
}

export default function ClientsTab({ partnerId, partnerType = 'channel_partner' }: ClientsTabProps) {
  const [clients, setClients] = useState<Client[]>([])
  const [stats, setStats] = useState({
    totalClients: 0,
    activeClients: 0,
    totalVenues: 0,
    totalDevices: 0,
    monthlyRevenue: 0
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadClients()
  }, [partnerId])

  const loadClients = async () => {
    try {
      const url = partnerId
        ? `/api/portal/clients?partnerId=${partnerId}&partnerType=${partnerType}`
        : `/api/portal/clients?partnerType=${partnerType}`
      const res = await fetch(url)
      const data = await res.json()

      if (data.success) {
        setClients(data.clients || [])
        setStats(data.stats || stats)
      }
    } catch (err) {
      console.error('Failed to load clients:', err)
    } finally {
      setLoading(false)
    }
  }

  const getStageColor = (stage: string) => {
    switch (stage) {
      case 'active': return 'bg-green-500/20 text-green-400'
      case 'trial_active': return 'bg-blue-500/20 text-blue-400'
      default: return 'bg-yellow-500/20 text-yellow-400'
    }
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="w-4 h-4 text-blue-400" />
            <span className="text-[#64748B] text-xs">Total Clients</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.totalClients}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-green-400" />
            <span className="text-[#64748B] text-xs">Active</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.activeClients}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <MapPin className="w-4 h-4 text-purple-400" />
            <span className="text-[#64748B] text-xs">Total Venues</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.totalVenues}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            <span className="text-[#64748B] text-xs">Total Devices</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.totalDevices}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span className="text-[#64748B] text-xs">Monthly Revenue</span>
          </div>
          <div className="text-xl font-bold text-white">${loading ? '...' : stats.monthlyRevenue.toLocaleString()}</div>
        </div>
      </div>

      {/* Clients List */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#2D3B5F]">
          <h3 className="text-lg font-semibold text-white">Your Clients</h3>
          <p className="text-[#64748B] text-sm">Location partners you manage</p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B]">Loading clients...</div>
        ) : clients.length === 0 ? (
          <div className="p-8 text-center">
            <Building2 className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No clients yet</p>
            <p className="text-[#64748B] text-sm">Start building your client portfolio</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0A0F2C]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Client</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Location</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Venues</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Devices</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Monthly</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D3B5F]">
                {clients.map((client) => (
                  <tr key={client.id} className="hover:bg-[#0A0F2C]/50">
                    <td className="px-4 py-3">
                      <p className="text-white font-medium">{client.company_legal_name || client.dba_name}</p>
                      <p className="text-[#64748B] text-xs">{client.partner_id}</p>
                    </td>
                    <td className="px-4 py-3 text-[#94A3B8]">{client.city}, {client.state}</td>
                    <td className="px-4 py-3 text-white">{client.venue_count}</td>
                    <td className="px-4 py-3 text-white">{client.device_count}</td>
                    <td className="px-4 py-3 text-emerald-400">${client.monthly_earnings?.toLocaleString() || 0}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getStageColor(client.pipeline_stage)}`}>
                        {client.pipeline_stage?.replace(/_/g, ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
