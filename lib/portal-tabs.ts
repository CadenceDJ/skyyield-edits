import { LucideIcon } from 'lucide-react'
import {
  Building2, Users, Handshake, Wrench, UserCircle, MapPin, Cpu,
  DollarSign, FolderOpen, GitBranch, UserCog,
  Bell, Wallet, ClipboardList, BarChart3, ShoppingCart, Package,
  CheckCircle, FileText, Calculator, Settings, TrendingUp, PieChart, Receipt
} from 'lucide-react'

export interface PortalTab {
  id: string
  label: string
  icon: LucideIcon
  permKey: string
  section: 'overview' | 'partner' | 'admin' | 'tools'
}

/**
 * MASTER TAB LIST - 27 Tabs Total
 *
 * The `section` field is for grouping in the Role Permissions UI.
 * The `permKey` field must match the `tab_id` in the database.
 *
 * IMPORTANT: Visibility is controlled ONLY by the database permissions.
 * If a tab is not in role_tab_permissions with can_view=true, it won't show.
 *
 * DO NOT add tabs here without also adding them to the Role Permissions UI
 * and seeding them in the database.
 */
export const PORTAL_TABS: PortalTab[] = [
  // ============================================
  // OVERVIEW (6 tabs) - Portal-specific overviews
  // ============================================
  { id: 'lp_overview', label: 'Location Overview', icon: Building2, permKey: 'lp_overview', section: 'overview' },
  { id: 'rp_overview', label: 'Referral Overview', icon: Users, permKey: 'rp_overview', section: 'overview' },
  { id: 'cp_overview', label: 'Channel Overview', icon: Building2, permKey: 'cp_overview', section: 'overview' },
  { id: 'relp_overview', label: 'Relationship Overview', icon: Handshake, permKey: 'relp_overview', section: 'overview' },
  { id: 'con_overview', label: 'Contractor Overview', icon: Wrench, permKey: 'con_overview', section: 'overview' },
  { id: 'emp_overview', label: 'Employee Overview', icon: UserCircle, permKey: 'emp_overview', section: 'overview' },
  { id: 'inv_overview', label: 'Investor Overview', icon: TrendingUp, permKey: 'inv_overview', section: 'overview' },

  // ============================================
  // PARTNER (10 tabs) - Partner data management
  // ============================================
  { id: 'venues', label: 'Venues', icon: MapPin, permKey: 'venues', section: 'partner' },
  { id: 'devices', label: 'Devices', icon: Cpu, permKey: 'devices', section: 'partner' },
  { id: 'referrals', label: 'Referrals', icon: Users, permKey: 'referrals', section: 'partner' },
  { id: 'clients', label: 'Clients', icon: Building2, permKey: 'clients', section: 'partner' },
  { id: 'jobs', label: 'Jobs & Schedule', icon: Wrench, permKey: 'jobs', section: 'partner' },
  { id: 'payments', label: 'Payments', icon: DollarSign, permKey: 'payments', section: 'partner' },
  { id: 'materials', label: 'Materials', icon: FolderOpen, permKey: 'materials', section: 'partner' },
  { id: 'investments', label: 'Investments', icon: PieChart, permKey: 'investments', section: 'partner' },
  { id: 'earnings', label: 'Earnings', icon: Receipt, permKey: 'earnings', section: 'partner' },
  { id: 'inv_settings', label: 'Settings', icon: Settings, permKey: 'inv_settings', section: 'partner' },

  // ============================================
  // ADMIN (10 tabs) - Administrative functions
  // ============================================
  { id: 'pipeline', label: 'Pipeline', icon: GitBranch, permKey: 'pipeline', section: 'admin' },
  { id: 'crm', label: 'CRM', icon: UserCog, permKey: 'crm', section: 'admin' },
  { id: 'users', label: 'Users', icon: Users, permKey: 'users', section: 'admin' },
  { id: 'follow_ups', label: 'Follow-Ups', icon: Bell, permKey: 'follow_ups', section: 'admin' },
  { id: 'commissions', label: 'Commissions', icon: Wallet, permKey: 'commissions', section: 'admin' },
  { id: 'forms', label: 'Forms', icon: ClipboardList, permKey: 'forms', section: 'admin' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, permKey: 'analytics', section: 'admin' },
  { id: 'device_purchases', label: 'Device Purchases', icon: ShoppingCart, permKey: 'device_purchases', section: 'admin' },
  { id: 'store_products', label: 'Store Products', icon: Package, permKey: 'store_products', section: 'admin' },
  { id: 'approved_products', label: 'Approved Products', icon: CheckCircle, permKey: 'approved_products', section: 'admin' },

  // ============================================
  // TOOLS (4 tabs) - Utility features
  // ============================================
  { id: 'blog', label: 'Blog', icon: FileText, permKey: 'blog', section: 'tools' },
  { id: 'calculators', label: 'Calculators', icon: Calculator, permKey: 'calculators', section: 'tools' },
  { id: 'purchases', label: 'Purchases', icon: ShoppingCart, permKey: 'purchases', section: 'tools' },
  { id: 'settings', label: 'Settings', icon: Settings, permKey: 'settings', section: 'tools' },
]

/**
 * Get the overview tab ID for a specific portal type
 */
export function getOverviewTabId(portalType: string): string {
  const overviewMap: Record<string, string> = {
    location: 'lp_overview',
    referral: 'rp_overview',
    channel: 'cp_overview',
    relationship: 'relp_overview',
    contractor: 'con_overview',
    employee: 'emp_overview',
    investor: 'inv_overview',
  }
  return overviewMap[portalType] || 'lp_overview'
}

/**
 * Get all tabs available for a portal type
 * This returns all non-overview tabs + the correct overview for this portal
 * Actual visibility is controlled by permissions in the database
 */
export function getTabsForPortal(portalType: string): PortalTab[] {
  const overviewTabId = getOverviewTabId(portalType)

  // Return the correct overview tab for this portal + all non-overview tabs
  return PORTAL_TABS.filter(tab => {
    // Include this portal's overview tab
    if (tab.id === overviewTabId) return true
    // Exclude other portal's overview tabs
    if (tab.section === 'overview') return false
    // Include all other tabs (visibility controlled by permissions)
    return true
  })
}

/**
 * Get a single tab by ID
 */
export function getTabById(tabId: string): PortalTab | undefined {
  return PORTAL_TABS.find(tab => tab.id === tabId)
}

/**
 * Get tabs grouped by section (for Role Permissions UI)
 */
export function getTabsBySection(): Record<string, PortalTab[]> {
  const sections: Record<string, PortalTab[]> = {
    overview: [],
    partner: [],
    admin: [],
    tools: [],
  }

  PORTAL_TABS.forEach(tab => {
    sections[tab.section].push(tab)
  })

  return sections
}

/**
 * Get all tab IDs (for database seeding)
 */
export function getAllTabIds(): string[] {
  return PORTAL_TABS.map(tab => tab.id)
}
