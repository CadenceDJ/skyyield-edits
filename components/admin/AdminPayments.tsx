'use client'

import { useState, useEffect } from 'react'
import { DollarSign, Users, CheckCircle2, Clock, Loader2, ExternalLink, Send, RefreshCw } from 'lucide-react'
import TrolleyTest from '@/components/admin/TrolleyTest'

export default function AdminPayments() {
  const [partners, setPartners] = useState<any[]>([])
  const [summary, setSummary] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'overview' | 'pending'>('overview')

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/payments/status')
      const data = await res.json()
      if (data.success) {
        setPartners(data.partners || [])
        setSummary(data.summary || {})
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const sendInvite = async (partner: any) => {
    try {
      await fetch('/api/admin/payments/invite', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partnerId: partner.partner_id, partnerType: partner.partner_type })
      })
      load()
    } catch (err) {
      console.error(err)
    }
  }

  const pendingPartners = partners.filter(p => !p.payment_setup_complete)
  const totalSetup = partners.filter(p => p.payment_setup_complete).length
  const totalPending = pendingPartners.length

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" /></div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2"><DollarSign className="w-6 h-6 text-[#0EA5E9]" /> Payments</h2>
          <p className="text-[#64748B] text-sm">Trolley payment integration</p>
        </div>
        <div className="flex gap-3">
          <a href="https://dashboard.trolley.com" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] text-white rounded-lg hover:bg-[#2D3B5F]">
            <ExternalLink className="w-4 h-4" /> Trolley
          </a>
          <button onClick={load} className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><CheckCircle2 className="w-4 h-4" /> Setup Complete</div>
          <div className="text-2xl font-bold text-[#10F981]">{totalSetup}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><Clock className="w-4 h-4" /> Pending Setup</div>
          <div className="text-2xl font-bold text-[#F59E0B]">{totalPending}</div>
        </div>
      </div>

      <div className="flex gap-2 border-b border-[#2D3B5F]">
        <button onClick={() => setTab('overview')} className={`px-4 py-3 ${tab === 'overview' ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9]' : 'text-[#94A3B8]'}`}>Overview</button>
        <button onClick={() => setTab('pending')} className={`px-4 py-3 ${tab === 'pending' ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9]' : 'text-[#94A3B8]'}`}>Pending Setup ({totalPending})</button>
      </div>

      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
        {tab === 'overview' && (
          <div className="space-y-4">
            {Object.entries(summary).map(([type, stats]: [string, any]) => (
              <div key={type} className="flex items-center justify-between p-4 bg-[#0A0F2C] rounded-lg">
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-[#0EA5E9]" />
                  <span className="text-white font-medium capitalize">{type.replace('_', ' ')}</span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-[#10F981]">{stats.setupComplete} ready</span>
                  <span className="text-[#F59E0B]">{stats.setupPending} pending</span>
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === 'pending' && (
          <div className="space-y-3">
            {pendingPartners.length === 0 ? (
              <div className="text-center py-12 text-[#64748B]"><CheckCircle2 className="w-12 h-12 mx-auto mb-4 opacity-50" />All partners have completed setup!</div>
            ) : pendingPartners.map(p => (
              <div key={`${p.partner_type}-${p.partner_id}`} className="flex items-center justify-between p-4 bg-[#0A0F2C] rounded-lg">
                <div>
                  <div className="text-white font-medium">{p.partner_name || p.partner_id}</div>
                  <div className="text-[#64748B] text-sm">{p.email}</div>
                </div>
                <button onClick={() => sendInvite(p)} className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80">
                  <Send className="w-4 h-4" /> Send Invite
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Trolley Connection Test */}
      <TrolleyTest />
    </div>
  )
}
