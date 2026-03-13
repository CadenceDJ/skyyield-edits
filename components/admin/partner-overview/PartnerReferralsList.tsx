'use client'

import { Building2, CheckCircle, Clock, XCircle, DollarSign, ChevronRight, AlertTriangle } from 'lucide-react'

interface Referral {
  id: string
  partner_id: string
  name: string
  pipeline_stage: string
  venue_count: number
  device_count: number
  your_commission: number
  needs_followup: boolean
}

interface PartnerReferralsListProps {
  referrals: Referral[]
  onReferralClick?: (referral: Referral) => void
  onFollowUpClick?: (referral: Referral) => void
}

const STAGE_CONFIG: Record<string, { color: string; icon: any }> = {
  active: { color: 'bg-green-500/20 text-green-400', icon: CheckCircle },
  trial_active: { color: 'bg-blue-500/20 text-blue-400', icon: Clock },
  loi_signed: { color: 'bg-teal-500/20 text-teal-400', icon: CheckCircle },
  inactive: { color: 'bg-red-500/20 text-red-400', icon: XCircle },
  default: { color: 'bg-gray-500/20 text-gray-400', icon: Clock },
}

export default function PartnerReferralsList({ referrals, onReferralClick, onFollowUpClick }: PartnerReferralsListProps) {
  const activeCount = referrals.filter(r => r.pipeline_stage === 'active').length
  const needsFollowupCount = referrals.filter(r => r.needs_followup).length
  const totalCommission = referrals.reduce((sum, r) => sum + (r.your_commission || 0), 0)

  return (
    <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
      <div className="p-4 border-b border-[#2D3B5F]">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold text-white">Your Referrals</h3>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-[#64748B]">{referrals.length} total</span>
            <span className="text-green-400">{activeCount} active</span>
            {needsFollowupCount > 0 && <span className="text-orange-400 flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{needsFollowupCount} need follow-up</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-emerald-400" />
          <span className="text-emerald-400 font-medium">${totalCommission.toLocaleString()}</span>
          <span className="text-[#64748B] text-sm">total commission earned</span>
        </div>
      </div>

      {referrals.length === 0 ? (
        <div className="p-8 text-center">
          <Building2 className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
          <p className="text-white font-medium">No referrals yet</p>
          <p className="text-[#64748B] text-sm">Use Invite User to start earning</p>
        </div>
      ) : (
        <div className="divide-y divide-[#2D3B5F]">
          {referrals.slice(0, 5).map(ref => {
            const config = STAGE_CONFIG[ref.pipeline_stage] || STAGE_CONFIG.default
            return (
              <div key={ref.id} className="p-4 hover:bg-[#0A0F2C]/50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1 cursor-pointer" onClick={() => onReferralClick?.(ref)}>
                    <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-lg flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-[#0EA5E9]" />
                    </div>
                    <div>
                      <p className="text-white font-medium">{ref.name}</p>
                      <p className="text-[#64748B] text-sm">{ref.partner_id} • {ref.venue_count} venues • {ref.device_count} devices</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-emerald-400 font-medium">${ref.your_commission.toLocaleString()}</p>
                      <p className="text-[#64748B] text-xs">commission</p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${config.color}`}>{ref.pipeline_stage.replace(/_/g, ' ')}</span>
                    {ref.needs_followup && <button onClick={(e) => { e.stopPropagation(); onFollowUpClick?.(ref) }} className="px-3 py-1 bg-orange-500/20 text-orange-400 rounded text-xs font-medium hover:bg-orange-500/30">Follow Up</button>}
                    <ChevronRight className="w-5 h-5 text-[#64748B]" />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
