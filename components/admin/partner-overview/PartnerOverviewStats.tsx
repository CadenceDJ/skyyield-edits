'use client'

import { Building2, Cpu, DollarSign, Users, Database, TrendingUp, Briefcase, Star } from 'lucide-react'

interface Stat {
  id: string
  label: string
  value: string | number
  icon: string
  color: string
  tabId?: string
  change?: number
}

interface PartnerOverviewStatsProps {
  stats: Stat[]
  visibleTabs: string[]
  onStatClick?: (tabId: string) => void
}

const ICONS: Record<string, any> = {
  Building2, Cpu, DollarSign, Users, Database, TrendingUp, Briefcase, Star
}

export default function PartnerOverviewStats({ stats, visibleTabs, onStatClick }: PartnerOverviewStatsProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      {stats.map(stat => {
        const Icon = ICONS[stat.icon] || Building2
        const isClickable = stat.tabId && visibleTabs.includes(stat.tabId)

        return (
          <div
            key={stat.id}
            onClick={() => isClickable && onStatClick?.(stat.tabId!)}
            className={`bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4 ${isClickable ? 'cursor-pointer hover:border-[#0EA5E9] transition-colors' : ''}`}
          >
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${stat.color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-[#64748B] text-xs mb-1">{stat.label}</p>
            <div className="flex items-end justify-between">
              <span className="text-2xl font-bold text-white">{stat.value}</span>
              {stat.change !== undefined && (
                <span className={`text-xs ${stat.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {stat.change >= 0 ? '+' : ''}{stat.change}%
                </span>
              )}
            </div>
            {isClickable && <p className="text-[#0EA5E9] text-xs mt-2">View details →</p>}
          </div>
        )
      })}
    </div>
  )
}
