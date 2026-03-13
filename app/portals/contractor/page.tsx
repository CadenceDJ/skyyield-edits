'use client'

import { useUser } from '@clerk/nextjs'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useRef, Suspense } from 'react'
import Link from 'next/link'
import { Wifi, RefreshCw, Eye, AlertCircle } from 'lucide-react'
import InviteModal from '@/components/portal/InviteModal'
import { useRolePermissions } from '@/hooks/useRolePermissions'
import { getTabsForPortal } from '@/lib/portal-tabs'
import { TabContent } from '@/components/portal/TabContent'
import DraggableTabs, { DraggableTabsRef } from '@/components/portal/DraggableTabs'
import { PortalHeaderActions } from '@/components/portal/PortalHeaderActions'
import PartnerOverviewContent from '@/components/admin/partner-overview/PartnerOverviewContent'

function ContractorPortalContent() {
  const { user, isLoaded } = useUser()
  const router = useRouter()
  const searchParams = useSearchParams()
  const isPreviewMode = searchParams.get('preview') === 'true'
  const previewPartnerId = searchParams.get('partnerId')

  // Get tabs from centralized config
  const portalTabs = getTabsForPortal('contractor')
  const [activeTab, setActiveTab] = useState(portalTabs[0]?.id || 'con_overview')
  const draggableTabsRef = useRef<DraggableTabsRef>(null)

  const [loading, setLoading] = useState(true)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [partnerId, setPartnerId] = useState<string | null>(null)
  const [partnerData, setPartnerData] = useState<any>(null)

  // Role permissions - use contractor role in preview mode
  const { canView, canEdit } = useRolePermissions({ roleOverride: isPreviewMode ? 'contractor' : undefined })

  // Filter tabs based on permissions
  const visibleTabs = portalTabs.filter(tab => canView(tab.permKey))

  useEffect(() => {
    if (!isLoaded) return

    if (isPreviewMode && previewPartnerId) {
      setPartnerId(previewPartnerId)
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
    setError(null)
    try {
      const apiUrl = isPreviewMode && previewPartnerId
        ? `/api/portal/contractor?partnerId=${previewPartnerId}`
        : '/api/portal/contractor'

      const res = await fetch(apiUrl, { credentials: 'include' })
      const data = await res.json()

      if (data.success) {
        setPartnerData(data.contractor)
        setPartnerId(data.contractor?.id || null)
      } else {
        setError(data.error || 'Failed to load data')
      }
    } catch (err) {
      console.error('Error loading data:', err)
      setError('Failed to connect to server')
    } finally {
      setLoading(false)
    }
  }

  if (!isLoaded || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0A0F2C] to-[#0B0E28] flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-[#0EA5E9] mx-auto mb-4" />
          <p className="text-[#94A3B8]">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0A0F2C] to-[#0B0E28] flex items-center justify-center p-4">
        <div className="bg-[#1A1F3A] border border-red-500/50 rounded-xl p-8 max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Access Error</h2>
          <p className="text-[#94A3B8] mb-4">{error}</p>
          <button onClick={loadData} className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80">
            Try Again
          </button>
        </div>
      </div>
    )
  }

  const firstName = partnerData?.contact_first_name || partnerData?.legal_name?.split(' ')[0] || user?.firstName || 'Contractor'
  const companyName = partnerData?.dba_name || partnerData?.legal_name || 'Your Company'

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
              <span className="text-[#94A3B8]">Contractor Portal</span>
            </div>
            <div className="flex items-center gap-2">
              <PortalHeaderActions
                portalType="contractor"
                draggableTabsRef={draggableTabsRef}
                onInviteUser={() => setShowInviteModal(true)}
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
            <span>Preview Mode - Viewing as Contractor</span>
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
            portalType="contractor"
            userId={user?.id}
            useApi={true}
            showFolderButton={false}
          />
        </div>

        {/* Overview Tab - Uses PartnerOverviewContent */}
        {activeTab === 'con_overview' && (
          <PartnerOverviewContent
            partnerId={partnerId}
            partnerType="contractor"
            onTabChange={setActiveTab}
          />
        )}

        {/* All other tabs - Uses TabContent */}
        {activeTab !== 'con_overview' && (
          <TabContent
            tabId={activeTab}
            role="contractor"
            portalType="contractor"
            partnerId={partnerId ?? undefined}
            partnerData={partnerData}
            isPreviewMode={isPreviewMode}
            canEdit={canEdit}
          />
        )}
      </div>

      <InviteModal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        inviterId={partnerId ?? undefined}
        inviterType="contractor"
        inviterEmail={user?.primaryEmailAddress?.emailAddress}
        inviterName={firstName}
        defaultType="contractor"
      />
    </div>
  )
}

export default function ContractorPortal() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-[#0A0F2C] to-[#0B0E28] flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-[#0EA5E9] mx-auto mb-4" />
          <p className="text-[#94A3B8]">Loading...</p>
        </div>
      </div>
    }>
      <ContractorPortalContent />
    </Suspense>
  )
}
