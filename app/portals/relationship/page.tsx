'use client'

import { useUser } from '@clerk/nextjs'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useRef, Suspense } from 'react'
import Link from 'next/link'
import { Wifi, RefreshCw, Eye } from 'lucide-react'
import { PartnerSettings } from '@/components/portal'
import InviteModal from '@/components/portal/InviteModal'
import { useRolePermissions } from '@/hooks/useRolePermissions'
import { getTabsForPortal } from '@/lib/portal-tabs'
import { TabContent } from '@/components/portal/TabContent'
import DraggableTabs, { DraggableTabsRef } from '@/components/portal/DraggableTabs'
import { PortalHeaderActions } from '@/components/portal/PortalHeaderActions'
import PartnerOverviewContent from '@/components/admin/partner-overview/PartnerOverviewContent'

function RelationshipPartnerPortalContent() {
  const { user, isLoaded } = useUser()
  const router = useRouter()
  const searchParams = useSearchParams()
  const isPreviewMode = searchParams.get('preview') === 'true'
  const previewPartnerId = searchParams.get('partnerId')

  // Get tabs from centralized config
  const portalTabs = getTabsForPortal('relationship')
  const [activeTab, setActiveTab] = useState(portalTabs[0]?.id || 'relp_overview')
  const draggableTabsRef = useRef<DraggableTabsRef>(null)

  const [loading, setLoading] = useState(true)
  const [partnerId, setPartnerId] = useState<string | null>(null)
  const [partnerData, setPartnerData] = useState<any>(null)
  const [showInviteModal, setShowInviteModal] = useState(false)

  // Role permissions - use partner role in preview mode
  const { canView, canEdit } = useRolePermissions({ roleOverride: isPreviewMode ? 'relationship_partner' : undefined })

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
    try {
      const apiUrl = isPreviewMode && previewPartnerId
        ? `/api/portal/relationship-partner?partnerId=${previewPartnerId}`
        : '/api/portal/relationship-partner'

      const res = await fetch(apiUrl, { credentials: 'include' })
      const data = await res.json()

      if (data.success) {
        setPartnerData(data.partner)
        setPartnerId(data.partner?.id || null)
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
        <div className="w-12 h-12 border-4 border-[#2D3B5F] border-t-pink-400 rounded-full animate-spin" />
      </div>
    )
  }

  const firstName = partnerData?.contact_name?.split(' ')[0] || user?.firstName || 'Partner'
  const companyName = partnerData?.company_name || 'Your Company'

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0A0F2C] to-[#0B0E28]">
      {/* Header */}
      <header className="bg-[#0A0F2C]/80 backdrop-blur-sm border-b border-[#2D3B5F] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Link href="/" className="flex items-center gap-2">
                <Wifi className="w-8 h-8 text-pink-400" />
                <span className="text-xl font-bold text-white">SkyYield</span>
              </Link>
              <span className="text-[#64748B]">|</span>
              <span className="text-[#94A3B8]">Relationship Partner Portal</span>
            </div>
            <div className="flex items-center gap-2">
              <PortalHeaderActions
                portalType="relationship_partner"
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
            <span>Preview Mode - Viewing as Relationship Partner</span>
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
            portalType="relationship"
            userId={user?.id}
            useApi={true}
            showFolderButton={false}
          />
        </div>

        {/* Overview Tab - Uses PartnerOverviewContent */}
        {activeTab === 'relp_overview' && (
          <PartnerOverviewContent
            partnerId={partnerId}
            partnerType="relationship"
            onTabChange={setActiveTab}
          />
        )}

        {/* Settings Tab - Uses PartnerSettings */}
        {activeTab === 'relp_settings' && (
          <PartnerSettings
            partnerId={partnerId || ''}
            partnerType="relationship_partner"
            showCompanyInfo={true}
            showPaymentSettings={true}
            showNotifications={true}
            readOnly={!canEdit('relp_settings')}
          />
        )}

        {/* All other tabs - Uses TabContent */}
        {activeTab !== 'relp_overview' && activeTab !== 'relp_settings' && (
          <TabContent
            tabId={activeTab}
            role="relationship_partner"
            portalType="relationship"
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
        inviterType="relationship_partner"
        inviterEmail={user?.primaryEmailAddress?.emailAddress}
        inviterName={firstName}
        defaultType="relationship_partner"
      />
    </div>
  )
}

export default function RelationshipPartnerPortal() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-[#0A0F2C] to-[#0B0E28] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#2D3B5F] border-t-pink-400 rounded-full animate-spin" />
      </div>
    }>
      <RelationshipPartnerPortalContent />
    </Suspense>
  )
}
