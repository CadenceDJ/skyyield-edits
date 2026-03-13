'use client'

import {
  Users, UserPlus, Briefcase, Wrench, Heart,
  Building, CreditCard, Megaphone, Mail, Zap,
  ChevronRight, BarChart3, Bell, CheckCircle
} from 'lucide-react'

interface NotificationTemplate {
  id: string
  template_id: string
  name: string
  category: string
  trigger_type: string
  trigger_stage?: string
  enabled: boolean
  email_enabled: boolean
  sms_enabled?: boolean
  push_enabled?: boolean
  creates_task: boolean
  clears_task?: boolean
  sort_order?: number
}

interface AllCategoriesSummaryProps {
  templates: NotificationTemplate[]
  onSelectCategory: (category: string) => void
}

const CATEGORY_CONFIG: Record<string, {
  label: string
  icon: any
  color: string
  bgColor: string
  borderColor: string
}> = {
  location_partner: {
    label: 'Location Partners',
    icon: Building,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/20',
    borderColor: 'border-cyan-500/30'
  },
  referral_partner: {
    label: 'Referral Partners',
    icon: UserPlus,
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/20',
    borderColor: 'border-purple-500/30'
  },
  channel_partner: {
    label: 'Channel Partners',
    icon: Briefcase,
    color: 'text-green-400',
    bgColor: 'bg-green-500/20',
    borderColor: 'border-green-500/30'
  },
  contractor: {
    label: 'Contractors',
    icon: Wrench,
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/20',
    borderColor: 'border-orange-500/30'
  },
  relationship_partner: {
    label: 'Relationship Partners',
    icon: Heart,
    color: 'text-pink-400',
    bgColor: 'bg-pink-500/20',
    borderColor: 'border-pink-500/30'
  },
  employee: {
    label: 'Employees',
    icon: Users,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/20',
    borderColor: 'border-blue-500/30'
  },
  payments: {
    label: 'Payments',
    icon: CreditCard,
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/20',
    borderColor: 'border-yellow-500/30'
  },
  marketing: {
    label: 'Marketing',
    icon: Megaphone,
    color: 'text-red-400',
    bgColor: 'bg-red-500/20',
    borderColor: 'border-red-500/30'
  },
}

export default function AllCategoriesSummary({
  templates,
  onSelectCategory
}: AllCategoriesSummaryProps) {

  // Calculate summaries by category
  const summaries = Object.entries(CATEGORY_CONFIG)
    .map(([category, config]) => {
      const categoryTemplates = templates.filter(t => t.category === category)
      return {
        category,
        ...config,
        total: categoryTemplates.length,
        enabled: categoryTemplates.filter(t => t.enabled).length,
        emailEnabled: categoryTemplates.filter(t => t.email_enabled).length,
        createsTask: categoryTemplates.filter(t => t.creates_task).length,
      }
    })
    .filter(s => s.total > 0)
    .sort((a, b) => b.total - a.total)

  // Overall stats
  const totalTemplates = templates.length
  const totalEnabled = templates.filter(t => t.enabled).length
  const totalEmailEnabled = templates.filter(t => t.email_enabled).length
  const totalWithTasks = templates.filter(t => t.creates_task).length

  // Trigger type breakdown
  const triggerCounts = templates.reduce((acc, t) => {
    acc[t.trigger_type] = (acc[t.trigger_type] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  return (
    <div className="space-y-6">
      {/* Overall Stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-lg flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-[#0EA5E9]" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{totalTemplates}</p>
              <p className="text-[#64748B] text-sm">Total Templates</p>
            </div>
          </div>
        </div>

        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-green-400">{totalEnabled}</p>
              <p className="text-[#64748B] text-sm">Active</p>
            </div>
          </div>
        </div>

        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-lg flex items-center justify-center">
              <Mail className="w-5 h-5 text-[#0EA5E9]" />
            </div>
            <div>
              <p className="text-2xl font-bold text-[#0EA5E9]">{totalEmailEnabled}</p>
              <p className="text-[#64748B] text-sm">Email Enabled</p>
            </div>
          </div>
        </div>

        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-500/20 rounded-lg flex items-center justify-center">
              <Zap className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-orange-400">{totalWithTasks}</p>
              <p className="text-[#64748B] text-sm">Creates Task</p>
            </div>
          </div>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-[#0EA5E9]/10 border border-[#0EA5E9]/30 rounded-xl p-4 flex items-start gap-3">
        <Bell className="w-5 h-5 text-[#0EA5E9] mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-white font-medium">Flowchart View</p>
          <p className="text-[#94A3B8] text-sm mt-1">
            Select a specific category below to see the visual flowchart showing templates organized by pipeline stage.
            Each category has different pipeline stages, so the flowchart view works best when viewing one category at a time.
          </p>
        </div>
      </div>

      {/* Trigger Type Breakdown */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
        <h3 className="text-white font-medium mb-3">Trigger Types</h3>
        <div className="flex flex-wrap gap-3">
          {Object.entries(triggerCounts).map(([type, count]) => {
            const colors: Record<string, string> = {
              manual: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
              stage_change: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
              webhook: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
              scheduled: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
              action: 'bg-green-500/20 text-green-400 border-green-500/30',
              system: 'bg-red-500/20 text-red-400 border-red-500/30',
            }
            return (
              <div
                key={type}
                className={`px-3 py-1.5 rounded-lg border ${colors[type] || 'bg-gray-500/20 text-gray-400 border-gray-500/30'}`}
              >
                <span className="font-medium">{count}</span>
                <span className="ml-1.5 text-sm opacity-80 capitalize">{type.replace('_', ' ')}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Category Cards */}
      <div>
        <h3 className="text-white font-medium mb-3">Categories</h3>
        <div className="grid grid-cols-2 gap-4">
          {summaries.map((summary) => {
            const Icon = summary.icon
            return (
              <button
                key={summary.category}
                onClick={() => onSelectCategory(summary.category)}
                className={`bg-[#1A1F3A] border ${summary.borderColor} rounded-xl p-4 hover:border-[#0EA5E9] transition-all text-left group hover:shadow-lg hover:shadow-[#0EA5E9]/10`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 ${summary.bgColor} rounded-xl flex items-center justify-center`}>
                      <Icon className={`w-6 h-6 ${summary.color}`} />
                    </div>
                    <div>
                      <h3 className="text-white font-semibold group-hover:text-[#0EA5E9] transition-colors">
                        {summary.label}
                      </h3>
                      <p className="text-[#64748B] text-sm">{summary.total} templates</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#64748B] group-hover:text-[#0EA5E9] group-hover:translate-x-1 transition-all" />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="bg-[#0A0F2C] rounded-lg p-2 text-center">
                    <p className="text-lg font-bold text-green-400">{summary.enabled}</p>
                    <p className="text-[#64748B] text-xs">Enabled</p>
                  </div>
                  <div className="bg-[#0A0F2C] rounded-lg p-2 text-center">
                    <p className="text-lg font-bold text-[#0EA5E9]">{summary.emailEnabled}</p>
                    <p className="text-[#64748B] text-xs">Email</p>
                  </div>
                  <div className="bg-[#0A0F2C] rounded-lg p-2 text-center">
                    <p className="text-lg font-bold text-orange-400">{summary.createsTask}</p>
                    <p className="text-[#64748B] text-xs">Tasks</p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-3">
                  <div className="h-1.5 bg-[#0A0F2C] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-green-500 to-[#0EA5E9] rounded-full transition-all"
                      style={{ width: `${summary.total > 0 ? (summary.enabled / summary.total) * 100 : 0}%` }}
                    />
                  </div>
                  <p className="text-[#64748B] text-xs mt-1">
                    {summary.total > 0 ? Math.round((summary.enabled / summary.total) * 100) : 0}% active
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
