'use client'

import { useState, useEffect, useCallback } from 'react'
import { DollarSign, TrendingUp, Clock, CheckCircle2, Calendar, Loader2, CreditCard } from 'lucide-react'
import TrolleyPaymentSetup from './TrolleyPaymentSetup'

interface Props {
  partnerId: string
  partnerType: 'location_partner' | 'referral_partner' | 'channel_partner' | 'relationship_partner' | 'contractor'
  isPreviewMode?: boolean
}

export default function PartnerPaymentsContent({ partnerId, partnerType, isPreviewMode = false }: Props) {
  const [tab, setTab] = useState<'overview' | 'commissions' | 'setup'>('overview')
  const [commissions, setCommissions] = useState<any[]>([])
  const [summary, setSummary] = useState({ totalEarned: 0, totalPaid: 0, pendingPayment: 0 })
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/portal/payments?partnerId=${partnerId}&partnerType=${partnerType}`)
      const data = await res.json()
      if (data.success) {
        setCommissions(data.commissions || [])
        setSummary(data.summary || { totalEarned: 0, totalPaid: 0, pendingPayment: 0 })
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [partnerId, partnerType])

  useEffect(() => { load() }, [load])

  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
  const fmtPeriod = (p: string) => { const [y, m] = p.split('-'); return new Date(+y, +m - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" /></div>

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-white">Payments & Earnings</h2>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><TrendingUp className="w-4 h-4" /> Total Earned</div>
          <div className="text-2xl font-bold text-white">{fmt(summary.totalEarned)}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><CheckCircle2 className="w-4 h-4" /> Total Paid</div>
          <div className="text-2xl font-bold text-[#10F981]">{fmt(summary.totalPaid)}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 text-[#64748B] text-sm mb-2"><Clock className="w-4 h-4" /> Pending</div>
          <div className="text-2xl font-bold text-[#F59E0B]">{fmt(summary.pendingPayment)}</div>
        </div>
      </div>

      <div className="flex gap-2 border-b border-[#2D3B5F]">
        {[{ id: 'overview', label: 'Overview', icon: TrendingUp }, { id: 'commissions', label: 'Commissions', icon: DollarSign }, { id: 'setup', label: 'Payment Setup', icon: CreditCard }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id as any)} className={`flex items-center gap-2 px-4 py-3 ${tab === t.id ? 'text-[#0EA5E9] border-b-2 border-[#0EA5E9]' : 'text-[#94A3B8]'}`}>
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
        {tab === 'overview' && (
          <div className="space-y-3">
            {commissions.length === 0 ? (
              <div className="text-center py-12 text-[#64748B]">No commission activity yet</div>
            ) : commissions.slice(0, 5).map(c => (
              <div key={c.id} className="flex items-center justify-between p-4 bg-[#0A0F2C] rounded-lg">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${c.status === 'paid' ? 'bg-[#10F981]/20' : 'bg-[#0EA5E9]/20'}`}>
                    {c.status === 'paid' ? <CheckCircle2 className="w-5 h-5 text-[#10F981]" /> : <DollarSign className="w-5 h-5 text-[#0EA5E9]" />}
                  </div>
                  <div>
                    <div className="text-white font-medium">{fmtPeriod(c.period)}</div>
                    <div className="text-[#64748B] text-sm">{c.commission_rate}% commission</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-white font-medium">{fmt(c.net_amount)}</div>
                  <span className={`text-xs px-2 py-1 rounded-full ${c.status === 'paid' ? 'bg-green-500/10 text-green-400' : 'bg-yellow-500/10 text-yellow-400'}`}>{c.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === 'commissions' && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="text-left text-[#64748B] text-sm border-b border-[#2D3B5F]">
                <th className="pb-3">Period</th><th className="pb-3">Gross</th><th className="pb-3">Rate</th><th className="pb-3">Net</th><th className="pb-3">Status</th>
              </tr></thead>
              <tbody>
                {commissions.map(c => (
                  <tr key={c.id} className="border-b border-[#2D3B5F]/50">
                    <td className="py-4 text-white">{fmtPeriod(c.period)}</td>
                    <td className="py-4 text-[#94A3B8]">{fmt(c.gross_amount)}</td>
                    <td className="py-4 text-[#94A3B8]">{c.commission_rate}%</td>
                    <td className="py-4 text-white font-medium">{fmt(c.net_amount)}</td>
                    <td className="py-4"><span className={`text-xs px-2 py-1 rounded-full ${c.status === 'paid' ? 'bg-green-500/10 text-green-400' : 'bg-yellow-500/10 text-yellow-400'}`}>{c.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'setup' && <TrolleyPaymentSetup partnerId={partnerId} partnerType={partnerType} isPreviewMode={isPreviewMode} />}
      </div>
    </div>
  )
}
