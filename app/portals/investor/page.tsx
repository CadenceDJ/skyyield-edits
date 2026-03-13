'use client'

import { useUser } from '@clerk/nextjs'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useRef, Suspense } from 'react'
import Link from 'next/link'
import { Wifi, RefreshCw, Eye, TrendingUp, DollarSign, PieChart, ArrowUpRight, ArrowDownRight, Calendar, Building2 } from 'lucide-react'
import { PartnerSettings } from '@/components/portal'
import { useRolePermissions } from '@/hooks/useRolePermissions'
import { getTabsForPortal } from '@/lib/portal-tabs'
import { TabContent } from '@/components/portal/TabContent'
import DraggableTabs, { DraggableTabsRef } from '@/components/portal/DraggableTabs'
import { PortalHeaderActions } from '@/components/portal/PortalHeaderActions'
import PartnerOverviewContent from '@/components/admin/partner-overview/PartnerOverviewContent'

interface Investment {
  id: string
  investment_id: string
  investment_type: string
  investment_name: string
  purchase_amount: number
  ownership_percentage: number
  payment_status: string
  status: string
  total_earned: number
  purchased_at: string
  created_at: string
  venue: { id: string; name: string; city: string; state: string; status: string } | null
  location_partner: { id: string; name: string } | null
  device: { id: string; name: string; type: string; status: string } | null
  term_months: number | null
  start_date: string | null
  end_date: string | null
  expected_roi_percentage: number | null
}

interface Earning {
  id: string
  earning_id: string
  period_start: string
  period_end: string
  gross_revenue: number
  investor_share: number
  net_payout: number
  status: string
  paid_at: string | null
}

interface Payment {
  id: string
  amount: number
  status: string
  paid_at: string
  method: string
}

interface InvestorData {
  id: string
  investor_id: string
  contact_first_name: string
  contact_last_name: string
  contact_email: string
  company_name: string
  entity_type: string
  pipeline_stage: string
  status: string
  accredited_investor: boolean
  total_invested: number
  total_earned: number
  active_investments: number
  trolley_recipient_id: string | null
  trolley_status: string
  agreement_status: string
}

function InvestorPortalContent() {
  const { user, isLoaded } = useUser()
  const router = useRouter()
  const searchParams = useSearchParams()
  const isPreviewMode = searchParams.get('preview') === 'true'
  const previewPartnerId = searchParams.get('partnerId')

  // Get tabs from centralized config
  const portalTabs = getTabsForPortal('investor')
  const [activeTab, setActiveTab] = useState(portalTabs[0]?.id || 'inv_overview')
  const draggableTabsRef = useRef<DraggableTabsRef>(null)

  const [loading, setLoading] = useState(true)
  const [investorData, setInvestorData] = useState<InvestorData | null>(null)
  const [investments, setInvestments] = useState<Investment[]>([])
  const [earnings, setEarnings] = useState<Earning[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [stats, setStats] = useState<any>(null)

  // Role permissions
  const { canView, canEdit } = useRolePermissions({ roleOverride: isPreviewMode ? 'investor' : undefined })

  // Filter tabs based on permissions
  const visibleTabs = portalTabs.filter(tab => canView(tab.permKey))

  useEffect(() => {
    if (!isLoaded) return

    if (isPreviewMode && previewPartnerId) {
      loadData()
      return
    }

    if (!user) {
      router.push('/sign-in')
      return
    }
    loadData()
  }, [isLoaded, user, router, isPreviewMode, previewPartnerId])

  const loadData = async () => {
    setLoading(true)
    try {
      const apiUrl = isPreviewMode && previewPartnerId
        ? `/api/portal/investor?partnerId=${previewPartnerId}`
        : '/api/portal/investor'

      const res = await fetch(apiUrl, { credentials: 'include' })
      const data = await res.json()

      if (data.success) {
        setInvestorData(data.investor)
        setInvestments(data.investments || [])
        setEarnings(data.earnings || [])
        setPayments(data.payments || [])
        setStats(data.stats)
      }
    } catch (err) {
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  if (!isLoaded || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0A0F2C] to-[#0B0E28] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#2D3B5F] border-t-[#0EA5E9] rounded-full animate-spin" />
      </div>
    )
  }

  const firstName = investorData?.contact_first_name || user?.firstName || 'Investor'
  const companyName = investorData?.company_name || `${firstName}'s Portfolio`

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  // Tabs that are handled inline (investor-specific content)
  const inlineTabs = ['inv_overview', 'investments', 'earnings', 'inv_settings']

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0A0F2C] to-[#0B0E28]">
      {/* Header */}
      <header className="bg-[#0A0F2C]/80 backdrop-blur-sm border-b border-[#2D3B5F] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Link href="/" className="flex items-center gap-2">
                <Wifi className="w-8 h-8 text-[#0EA5E9]" />
                <span className="text-xl font-bold text-white">SkyYield</span>
              </Link>
              <span className="text-[#64748B]">|</span>
              <span className="text-[#94A3B8]">Investor Portal</span>
            </div>
            <div className="flex items-center gap-2">
              <PortalHeaderActions
                portalType="investor"
                draggableTabsRef={draggableTabsRef}
                showInviteUser={false}
                isPreviewMode={isPreviewMode}
              />
              <button onClick={loadData} className="p-2 text-[#64748B] hover:text-white">
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Preview Mode Banner */}
        {isPreviewMode && (
          <div className="bg-yellow-500/20 border border-yellow-500 text-yellow-200 px-4 py-2 rounded-lg mb-4 flex items-center gap-2">
            <Eye className="w-4 h-4" />
            <span>Preview Mode - Viewing as Investor</span>
          </div>
        )}

        {/* Welcome Section */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-white">Welcome back, {firstName}!</h1>
          <p className="text-[#94A3B8] mt-1">{companyName}</p>
        </div>

        {/* Tabs - Draggable */}
        <div className="mb-8">
          <DraggableTabs
            ref={draggableTabsRef}
            tabs={visibleTabs}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            portalType="investor"
            userId={user?.id}
            useApi={true}
            showFolderButton={false}
          />
        </div>

        {/* Overview Tab */}
        {activeTab === 'inv_overview' && (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[#64748B] text-sm">Total Invested</span>
                  <PieChart className="w-5 h-5 text-[#0EA5E9]" />
                </div>
                <p className="text-2xl font-bold text-white">{formatCurrency(stats?.totalInvested || 0)}</p>
                <p className="text-xs text-[#64748B] mt-1">{stats?.activeInvestments || 0} active investments</p>
              </div>

              <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[#64748B] text-sm">Total Earned</span>
                  <DollarSign className="w-5 h-5 text-[#10F981]" />
                </div>
                <p className="text-2xl font-bold text-[#10F981]">{formatCurrency(stats?.totalEarned || 0)}</p>
                <p className="text-xs text-[#64748B] mt-1">Lifetime earnings</p>
              </div>

              <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[#64748B] text-sm">Pending Earnings</span>
                  <Calendar className="w-5 h-5 text-amber-400" />
                </div>
                <p className="text-2xl font-bold text-amber-400">{formatCurrency(stats?.pendingEarnings || 0)}</p>
                <p className="text-xs text-[#64748B] mt-1">Awaiting payout</p>
              </div>

              <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[#64748B] text-sm">ROI</span>
                  <TrendingUp className="w-5 h-5 text-purple-400" />
                </div>
                <p className="text-2xl font-bold text-purple-400">
                  {stats?.totalInvested > 0
                    ? `${((stats?.totalEarned / stats?.totalInvested) * 100).toFixed(1)}%`
                    : '0%'
                  }
                </p>
                <p className="text-xs text-[#64748B] mt-1">Return on investment</p>
              </div>
            </div>

            {/* Recent Investments */}
            <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white">Recent Investments</h2>
                <button
                  onClick={() => setActiveTab('investments')}
                  className="text-[#0EA5E9] text-sm hover:underline"
                >
                  View All
                </button>
              </div>

              {investments.length === 0 ? (
                <p className="text-[#64748B] text-center py-8">No investments yet</p>
              ) : (
                <div className="space-y-3">
                  {investments.slice(0, 5).map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between p-3 bg-[#1A1F3A] rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-lg flex items-center justify-center">
                          <PieChart className="w-5 h-5 text-[#0EA5E9]" />
                        </div>
                        <div>
                          <p className="text-white font-medium">{inv.investment_name}</p>
                          <p className="text-[#64748B] text-sm">
                            {inv.ownership_percentage}% ownership
                            {inv.venue && ` - ${inv.venue.city}, ${inv.venue.state}`}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-white font-medium">{formatCurrency(inv.purchase_amount)}</p>
                        <p className={`text-sm ${inv.status === 'active' ? 'text-[#10F981]' : 'text-amber-400'}`}>
                          {inv.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Earnings */}
            <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white">Recent Earnings</h2>
                <button
                  onClick={() => setActiveTab('earnings')}
                  className="text-[#0EA5E9] text-sm hover:underline"
                >
                  View All
                </button>
              </div>

              {earnings.length === 0 ? (
                <p className="text-[#64748B] text-center py-8">No earnings recorded yet</p>
              ) : (
                <div className="space-y-3">
                  {earnings.slice(0, 5).map((earning) => (
                    <div key={earning.id} className="flex items-center justify-between p-3 bg-[#1A1F3A] rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          earning.status === 'paid' ? 'bg-[#10F981]/20' : 'bg-amber-500/20'
                        }`}>
                          {earning.status === 'paid' ? (
                            <ArrowUpRight className="w-5 h-5 text-[#10F981]" />
                          ) : (
                            <ArrowDownRight className="w-5 h-5 text-amber-400" />
                          )}
                        </div>
                        <div>
                          <p className="text-white font-medium">
                            {formatDate(earning.period_start)} - {formatDate(earning.period_end)}
                          </p>
                          <p className="text-[#64748B] text-sm capitalize">{earning.status}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-medium ${earning.status === 'paid' ? 'text-[#10F981]' : 'text-amber-400'}`}>
                          {formatCurrency(earning.net_payout)}
                        </p>
                        {earning.paid_at && (
                          <p className="text-[#64748B] text-sm">Paid {formatDate(earning.paid_at)}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Investments Tab */}
        {activeTab === 'investments' && (
          <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl overflow-hidden">
            <div className="p-6 border-b border-[#2D3B5F]">
              <h2 className="text-lg font-semibold text-white">Your Investments</h2>
              <p className="text-[#64748B] text-sm mt-1">Manage and track your investment portfolio</p>
            </div>

            {investments.length === 0 ? (
              <div className="p-8 text-center">
                <PieChart className="w-12 h-12 text-[#64748B] mx-auto mb-4" />
                <p className="text-[#64748B]">No investments yet</p>
                <p className="text-[#64748B] text-sm mt-1">Your investments will appear here</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#1A1F3A]">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Investment</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Type</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Amount</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Ownership</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Earned</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-[#64748B] uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2D3B5F]">
                    {investments.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#1A1F3A]/50">
                        <td className="px-6 py-4">
                          <div>
                            <p className="text-white font-medium">{inv.investment_name}</p>
                            {inv.venue && (
                              <p className="text-[#64748B] text-sm">{inv.venue.city}, {inv.venue.state}</p>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-[#94A3B8] capitalize">{inv.investment_type}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-white font-medium">{formatCurrency(inv.purchase_amount)}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-[#0EA5E9]">{inv.ownership_percentage}%</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-[#10F981]">{formatCurrency(inv.total_earned)}</span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            inv.status === 'active'
                              ? 'bg-[#10F981]/20 text-[#10F981]'
                              : inv.status === 'pending'
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-[#64748B]/20 text-[#64748B]'
                          }`}>
                            {inv.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Earnings Tab */}
        {activeTab === 'earnings' && (
          <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl overflow-hidden">
            <div className="p-6 border-b border-[#2D3B5F]">
              <h2 className="text-lg font-semibold text-white">Earnings History</h2>
              <p className="text-[#64748B] text-sm mt-1">View your earnings and payment history</p>
            </div>

            {earnings.length === 0 ? (
              <div className="p-8 text-center">
                <DollarSign className="w-12 h-12 text-[#64748B] mx-auto mb-4" />
                <p className="text-[#64748B]">No earnings recorded yet</p>
                <p className="text-[#64748B] text-sm mt-1">Your earnings will appear here as your investments generate returns</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#1A1F3A]">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#64748B] uppercase">Period</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Gross Revenue</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Your Share</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-[#64748B] uppercase">Net Payout</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-[#64748B] uppercase">Status</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-[#64748B] uppercase">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2D3B5F]">
                    {earnings.map((earning) => (
                      <tr key={earning.id} className="hover:bg-[#1A1F3A]/50">
                        <td className="px-6 py-4">
                          <span className="text-white">
                            {formatDate(earning.period_start)} - {formatDate(earning.period_end)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-[#94A3B8]">{formatCurrency(earning.gross_revenue)}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-[#0EA5E9]">{formatCurrency(earning.investor_share)}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-[#10F981] font-medium">{formatCurrency(earning.net_payout)}</span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            earning.status === 'paid'
                              ? 'bg-[#10F981]/20 text-[#10F981]'
                              : earning.status === 'approved'
                              ? 'bg-[#0EA5E9]/20 text-[#0EA5E9]'
                              : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {earning.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="text-[#64748B] text-sm">
                            {earning.paid_at ? formatDate(earning.paid_at) : '-'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'inv_settings' && (
          <PartnerSettings
            partnerId={investorData?.id || ''}
            partnerType="investor"
            showCompanyInfo={true}
            showPaymentSettings={true}
            showNotifications={true}
            readOnly={!canEdit('inv_settings')}
          />
        )}

        {/* All other tabs - Uses TabContent */}
        {!inlineTabs.includes(activeTab) && (
          <TabContent
            tabId={activeTab}
            role="investor"
            portalType="investor"
            partnerId={investorData?.id ?? undefined}
            partnerData={investorData}
            isPreviewMode={isPreviewMode}
            canEdit={canEdit}
          />
        )}
      </div>
    </div>
  )
}

export default function InvestorPortal() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-[#0A0F2C] to-[#0B0E28] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#2D3B5F] border-t-[#0EA5E9] rounded-full animate-spin" />
      </div>
    }>
      <InvestorPortalContent />
    </Suspense>
  )
}
