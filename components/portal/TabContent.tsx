'use client'

import React from 'react'
import { Construction } from 'lucide-react'

// Import existing tab components
import PartnerSettings from '@/components/portal/PartnerSettings'
import PartnerPaymentsContent from '@/components/portal/PartnerPaymentsContent'
import { MaterialsTab } from '@/components/materials'
import FullCalculator from '@/components/portal/FullCalculator'
import ReferralsTab from '@/components/portal/ReferralsTab'
import ClientsTab from '@/components/portal/ClientsTab'
import JobsTab from '@/components/portal/JobsTab'
import PurchasesTab from '@/components/portal/PurchasesTab'
import PurchaseHistoryTab from '@/components/portal/PurchaseHistoryTab'
import MyDocuments from '@/components/portal/MyDocuments'
import DocumentsLibrary from '@/components/admin/DocumentsLibrary'
import UserSubscription from '@/components/portal/UserSubscription'
import SubscriptionsTab from '@/components/admin/SubscriptionsTab'
import AnalyticsTab from '@/components/admin/AnalyticsTab'
import CRMTab from '@/components/admin/crm/CRMTab'
import AdminPayments from '@/components/admin/AdminPayments'
import CommissionManagement from '@/components/admin/CommissionManagement'
import AdminBlog from '@/components/admin/AdminBlog'
import FollowUpsTab from '@/components/portal/FollowUpsTab'
import AlertSettings from '@/components/admin/AlertSettings'
import { VenuesTab, DevicesTab, FormsTab } from '@/components/admin'
import ActivityLogTab from '@/components/admin/ActivityLogTab'
import DevicePurchasesTab from '@/components/admin/device-purchases/DevicePurchasesTab'
import AdminStoreProducts from '@/components/admin/AdminStoreProducts'

interface TabContentProps {
  tabId: string
  role: string
  portalType: string
  partnerId?: string
  partnerData?: any
  venues?: any[]
  devices?: any[]
  isPreviewMode?: boolean
  canEdit?: (key: string) => boolean
  isAdmin?: boolean
}

// Placeholder component for tabs not yet built
function PlaceholderTab({ tabName }: { tabName: string }) {
  return (
    <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-8 text-center">
      <Construction className="w-12 h-12 mx-auto mb-4 text-[#0EA5E9]" />
      <h3 className="text-xl font-semibold text-white mb-2">{tabName}</h3>
      <p className="text-[#94A3B8]">This feature is coming soon.</p>
    </div>
  )
}

export function TabContent({
  tabId,
  role,
  portalType,
  partnerId,
  partnerData,
  venues,
  devices,
  isPreviewMode,
  canEdit,
  isAdmin = false
}: TabContentProps) {

  // Settings tab - shows full settings for admin, profile only for others
  if (tabId === 'settings') {
    // Map portal type to partner type for PartnerSettings
    const partnerTypeMap: Record<string, 'location_partner' | 'referral_partner' | 'channel_partner' | 'relationship_partner' | 'contractor' | 'employee' | 'store_customer' | 'calculator_subscriber'> = {
      location: 'location_partner',
      referral: 'referral_partner',
      channel: 'channel_partner',
      relationship: 'relationship_partner',
      contractor: 'contractor',
      employee: 'employee',
      store: 'store_customer',
      calculator: 'calculator_subscriber',
    }
    const mappedPartnerType = partnerTypeMap[portalType] || 'location_partner'
    return (
      <PartnerSettings
        partnerType={mappedPartnerType}
        partnerId={partnerId || ''}
        readOnly={canEdit ? !canEdit('settings') : false}
      />
    )
  }

  // Overview tabs - these will be portal-specific, pass to placeholder for now
  // Each portal will render its own overview content inline (too complex to extract)
  if (tabId.endsWith('_overview')) {
    return null // Signal to portal page to render its own overview
  }

  // Analytics tab - use existing AnalyticsTab component with partnerId filter
  if (tabId === 'analytics') {
    return <AnalyticsTab partnerId={partnerId} />
  }

  if (tabId === 'crm') {
    return <CRMTab partnerId={partnerId} />
  }

  if (tabId === 'venues') {
    return <VenuesTab partnerId={partnerId} isAdmin={isAdmin} />
  }

  if (tabId === 'devices') {
    return <DevicesTab partnerId={partnerId} isAdmin={isAdmin} />
  }

  if (tabId === 'follow_ups') {
    return <FollowUpsTab partnerId={partnerId} partnerType={portalType} isAdmin={isAdmin} />
  }

  if (tabId === 'payments') {
    // Use AdminPayments for admin portal (shows all payees)
    // Use PartnerPaymentsContent for partner portals (shows their payments with Trolley integration)
    if (portalType === 'admin') {
      return <AdminPayments />
    }
    const partnerTypeMap: Record<string, 'location_partner' | 'referral_partner' | 'channel_partner' | 'relationship_partner' | 'contractor'> = {
      'location': 'location_partner',
      'referral': 'referral_partner',
      'channel': 'channel_partner',
      'relationship': 'relationship_partner',
      'contractor': 'contractor'
    }
    return (
      <PartnerPaymentsContent
        partnerId={partnerId || ''}
        partnerType={partnerTypeMap[portalType] || 'location_partner'}
        isPreviewMode={isPreviewMode}
      />
    )
  }

  if (tabId === 'commissions') {
    return <CommissionManagement partnerId={partnerId} />
  }

  if (tabId === 'forms') {
    return <FormsTab partnerId={partnerId} />
  }

  if (tabId === 'blog') {
    return <AdminBlog partnerId={partnerId} />
  }

  if (tabId === 'materials') {
    return <MaterialsTab isAdmin={portalType === 'admin'} partnerType={portalType} />
  }

  // Referrals tab - for referral/channel/relationship partners
  if (tabId === 'referrals') {
    const partnerTypeMap: Record<string, 'referral_partner' | 'channel_partner' | 'relationship_partner'> = {
      referral: 'referral_partner',
      channel: 'channel_partner',
      relationship: 'relationship_partner',
    }
    return <ReferralsTab partnerId={partnerId} partnerType={partnerTypeMap[portalType] || 'referral_partner'} />
  }

  // Clients tab - for channel/relationship partners
  if (tabId === 'clients') {
    const partnerTypeMap: Record<string, 'channel_partner' | 'relationship_partner'> = {
      channel: 'channel_partner',
      relationship: 'relationship_partner',
    }
    return <ClientsTab partnerId={partnerId} partnerType={partnerTypeMap[portalType] || 'channel_partner'} />
  }

  // Jobs tab - for contractors
  if (tabId === 'jobs') {
    return <JobsTab partnerId={partnerId} />
  }

  // Purchase History tab - Admin sees ALL, Partners see referred customers
  if (tabId === 'purchase_history') {
    return <PurchaseHistoryTab partnerId={partnerId} isAdmin={isAdmin} />
  }

  // Legacy purchases tab - keep for backwards compatibility
  if (tabId === 'purchases') {
    return <PurchasesTab partnerId={partnerId} />
  }

  // Calculators tab - earnings calculator tool
  if (tabId === 'calculators') {
    return <FullCalculator />
  }

  // Documents tab - Admin sees ALL, Partners see only their documents
  if (tabId === 'documents') {
    const partnerPortals = ['location', 'referral', 'channel', 'relationship', 'contractor', 'employee']
    if (isAdmin || !partnerPortals.includes(portalType)) {
      return <DocumentsLibrary partnerId={partnerId} isAdmin={isAdmin} />
    }
    const partnerTypeMap: Record<string, string> = {
      location: 'location_partner',
      referral: 'referral_partner',
      channel: 'channel_partner',
      relationship: 'relationship_partner',
      contractor: 'contractor',
      employee: 'employee',
    }
    return <MyDocuments partnerId={partnerId} partnerType={partnerTypeMap[portalType]} />
  }

  // Subscriptions tab - Admin sees ALL subscribers, Users see only their subscription
  if (tabId === 'subscriptions') {
    if (isAdmin) {
      return <SubscriptionsTab />
    }
    // For non-admin users, show their own subscription
    return <UserSubscription userId={partnerId} />
  }

  // Alerts tab - Admin only for configuring system alerts
  if (tabId === 'alerts') {
    if (isAdmin) {
      return <AlertSettings />
    }
    return null
  }

  // Activity Log tab - unified activity logging
  if (tabId === 'activity_log') {
    return <ActivityLogTab partnerId={partnerId} />
  }

  // Device Purchases tab
  if (tabId === 'device_purchases') {
    return <DevicePurchasesTab />
  }

  // Store Products tab
  if (tabId === 'store_products') {
    return <AdminStoreProducts />
  }

  // Approved Products tab - same as store products for now
  if (tabId === 'approved_products') {
    return <AdminStoreProducts />
  }

  // Placeholder tabs - features to be built
  const placeholderTabs: Record<string, string> = {
    'pipeline': 'Pipeline',
    'users': 'Users',
  }

  if (placeholderTabs[tabId]) {
    return <PlaceholderTab tabName={placeholderTabs[tabId]} />
  }

  // Fallback
  return <PlaceholderTab tabName={tabId} />
}
