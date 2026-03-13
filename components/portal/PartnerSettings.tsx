'use client'

import { useState, useEffect } from 'react'
import { useUser } from '@clerk/nextjs'
import {
  User, Building2, Mail, Phone, MapPin, Globe,
  Save, Loader2, CheckCircle, Camera, CreditCard,
  Bell, Shield, Key, List, Calendar, GitBranch,
  DollarSign, Percent, HardDrive, Gift
} from 'lucide-react'
import { supabase, isSupabaseAvailable } from '@/lib/supabase/client'
import PushSubscriptionManager from '@/components/portal/PushSubscriptionManager'

interface PersonalInfo {
  firstName: string
  lastName: string
  email: string
  phone: string
  avatar?: string
}

interface CompanyInfo {
  companyName: string
  dbaName: string
  companyWebsite: string
  companyPhone: string
  companyEmail: string
  address: string
  city: string
  state: string
  zipCode: string
  ein?: string
  businessType: string
}

interface NotificationPrefs {
  emailNotifications: boolean
  smsNotifications: boolean
  weeklyDigest: boolean
  paymentAlerts: boolean
  newReferralAlerts: boolean
}

interface PartnerSettingsProps {
  partnerId: string
  partnerType: 'location_partner' | 'referral_partner' | 'channel_partner' | 'relationship_partner' | 'contractor' | 'employee' | 'investor' | 'store_customer' | 'calculator_subscriber'
  showCompanyInfo?: boolean
  showPaymentSettings?: boolean
  showNotifications?: boolean
  readOnly?: boolean
  role?: string // User's role - 'admin' gets additional settings sections
}

// Column name mappings per partner type
const COLUMN_MAPPINGS: Record<string, Record<string, string>> = {
  location_partner: {
    firstName: 'first_name',
    lastName: 'last_name',
    email: 'email',
    phone: 'phone',
    companyName: 'company_legal_name',
    dbaName: 'dba_name',
    partnerType: 'partner_type',
    address: 'address_line_1',
    city: 'city',
    state: 'state',
    zipCode: 'zip',
  },
  referral_partner: {
    firstName: 'first_name',
    lastName: 'last_name',
    email: 'contact_email',
    phone: 'contact_phone',
    companyName: 'company_name',
    dbaName: 'dba_name',
    partnerType: 'partner_type',
    address: 'address_line_1',
    city: 'city',
    state: 'state',
    zipCode: 'zip',
  },
  channel_partner: {
    firstName: 'first_name',
    lastName: 'last_name',
    email: 'contact_email',
    phone: 'contact_phone',
    companyName: 'company_name',
    dbaName: 'dba_name',
    partnerType: 'partner_type',
    address: 'address_line_1',
    city: 'city',
    state: 'state',
    zipCode: 'zip',
  },
  relationship_partner: {
    firstName: 'first_name',
    lastName: 'last_name',
    email: 'contact_email',
    phone: 'contact_phone',
    companyName: 'company_name',
    dbaName: 'dba_name',
    partnerType: 'partner_type',
    address: 'address_line_1',
    city: 'city',
    state: 'state',
    zipCode: 'zip',
  },
  contractor: {
    firstName: 'legal_name',
    lastName: '',
    email: 'contact_email',
    phone: 'contact_phone',
    companyName: 'legal_name',
    dbaName: 'dba_name',
    partnerType: 'partner_type',
    address: 'address_line_1',
    city: 'city',
    state: 'state',
    zipCode: 'zip',
  },
  employee: {
    firstName: 'first_name',
    lastName: 'last_name',
    email: 'email',
    phone: 'phone',
    companyName: '',
    dbaName: '',
    partnerType: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
  },
  investor: {
    firstName: 'contact_first_name',
    lastName: 'contact_last_name',
    email: 'contact_email',
    phone: 'contact_phone',
    companyName: 'company_name',
    dbaName: '',
    partnerType: 'entity_type',
    address: 'address_line_1',
    city: 'city',
    state: 'state',
    zipCode: 'zip',
  },
}

export default function PartnerSettings({
  partnerId,
  partnerType,
  showCompanyInfo = true,
  showPaymentSettings = true,
  showNotifications = true,
  readOnly = false,
  role,
}: PartnerSettingsProps) {
  const { user } = useUser()

  // Determine if user is admin - check prop first, then fall back to user metadata
  const isAdmin = role === 'admin' || (user?.unsafeMetadata as any)?.role === 'admin'

  const [activeSection, setActiveSection] = useState<'personal' | 'company' | 'notifications' | 'payment' | 'security' | 'emails' | 'dropdowns' | 'calendly' | 'stages' | 'permissions' | 'commission'>('personal')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form states
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  })

  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>({
    companyName: '',
    dbaName: '',
    companyWebsite: '',
    companyPhone: '',
    companyEmail: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    ein: '',
    businessType: 'llc',
  })

  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>({
    emailNotifications: true,
    smsNotifications: false,
    weeklyDigest: true,
    paymentAlerts: true,
    newReferralAlerts: true,
  })

  // Commission structure (read-only for partners)
  const [commissionInfo, setCommissionInfo] = useState<{
    type: string
    percentage: number
    flatFee: number
    perGb: number
    perReferral: number
    oneTimeAmount: number
    oneTimePaid: boolean
    effectiveDate: string | null
    notes: string | null
    hasMinimumGuarantee: boolean
    minimumGuaranteeAmount: number
  } | null>(null)

  // Account type: 'individual' or 'business' - controls which fields are shown
  const [accountType, setAccountType] = useState<'individual' | 'business'>('individual')

  useEffect(() => {
    loadSettings()
  }, [partnerId])

  const getColumnMapping = () => COLUMN_MAPPINGS[partnerType] || COLUMN_MAPPINGS.referral_partner

  const loadSettings = async () => {
    setLoading(true)
    try {
      // Skip DB load if supabase not available (e.g., preview mode)
      if (!isSupabaseAvailable() || !supabase || !partnerId) {
        // Use mock data for preview
        setPersonalInfo({
          firstName: user?.firstName || 'Preview',
          lastName: user?.lastName || 'User',
          email: user?.primaryEmailAddress?.emailAddress || 'preview@example.com',
          phone: '(555) 123-4567',
        })
        setCompanyInfo({
          companyName: 'Preview Company LLC',
          dbaName: '',
          companyWebsite: 'https://example.com',
          companyPhone: '(555) 987-6543',
          companyEmail: 'info@example.com',
          address: '123 Preview Street',
          city: 'Atlanta',
          state: 'GA',
          zipCode: '30301',
          businessType: 'LLC',
        })
        setNotificationPrefs({
          emailNotifications: true,
          smsNotifications: false,
          weeklyDigest: true,
          paymentAlerts: true,
          newReferralAlerts: true,
        })
        setLoading(false)
        return
      }

      // Load from appropriate table based on partner type
      const tableName = getTableName(partnerType)
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .eq('id', partnerId)
        .single()

      if (error) throw error

      const mapping = getColumnMapping()

      if (data) {
        // Handle contact_name field (some tables use combined name)
        let firstName = mapping.firstName ? (data[mapping.firstName] || '') : ''
        let lastName = mapping.lastName ? (data[mapping.lastName] || '') : ''
        
        // If first/last names are empty but contact_name exists, try to split it
        if (!firstName && !lastName && data.contact_name) {
          const parts = data.contact_name.split(' ')
          firstName = parts[0] || ''
          lastName = parts.slice(1).join(' ') || ''
        }

        setPersonalInfo({
          firstName: firstName || user?.firstName || '',
          lastName: lastName || user?.lastName || '',
          email: data[mapping.email] || data.email || user?.primaryEmailAddress?.emailAddress || '',
          phone: data[mapping.phone] || data.phone || '',
        })

        setCompanyInfo({
          companyName: data[mapping.companyName] || data.company_name || '',
          dbaName: data[mapping.dbaName] || data.dba_name || '',
          companyWebsite: data.company_website || data.website || '',
          companyPhone: data.company_phone || '',
          companyEmail: data.company_email || '',
          address: data[mapping.address] || data.address || '',
          city: data[mapping.city] || data.city || '',
          state: data[mapping.state] || data.state || '',
          zipCode: data[mapping.zipCode] || data.zip || '',
          ein: data.ein || '',
          businessType: data.business_type || data.company_type || 'llc',
        })

        if (data.notification_preferences) {
          setNotificationPrefs(data.notification_preferences)
        }

        // Load commission info (read-only for partners)
        if (data.commission_structure_type && data.commission_structure_type !== 'none') {
          setCommissionInfo({
            type: data.commission_structure_type,
            percentage: data.commission_percentage || 0,
            flatFee: data.commission_flat_fee_monthly || 0,
            perGb: data.commission_per_gb || 0,
            perReferral: data.commission_per_referral || 0,
            oneTimeAmount: data.commission_one_time_amount || 0,
            oneTimePaid: data.commission_one_time_paid || false,
            effectiveDate: data.commission_effective_date || null,
            notes: data.commission_notes || null,
            hasMinimumGuarantee: data.has_minimum_guarantee || false,
            minimumGuaranteeAmount: data.minimum_guarantee_amount || 0,
          })
        }

        // Set account type from database partner_type field
        const dbPartnerType = data[mapping.partnerType] || data.partner_type
        if (dbPartnerType === 'business' || dbPartnerType === 'company') {
          setAccountType('business')
        } else {
          setAccountType('individual')
        }
      }
    } catch (err) {
      console.error('Error loading settings:', err)
      // Use Clerk data as fallback
      setPersonalInfo({
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        email: user?.primaryEmailAddress?.emailAddress || '',
        phone: '',
      })
    } finally {
      setLoading(false)
    }
  }

  const getTableName = (type: string): string => {
    switch (type) {
      case 'location_partner': return 'location_partners'
      case 'referral_partner': return 'referral_partners'
      case 'channel_partner': return 'channel_partners'
      case 'relationship_partner': return 'relationship_partners'
      case 'contractor': return 'contractors'
      case 'employee': return 'employees'
      case 'investor': return 'investors'
      default: return 'users'
    }
  }

  const saveSettings = async () => {
    setSaving(true)
    setError(null)
    try {
      // Skip save if supabase not available (e.g., preview mode)
      if (!isSupabaseAvailable() || !supabase || !partnerId) {
        // Just simulate success in preview mode
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
        setSaving(false)
        return
      }

      const tableName = getTableName(partnerType)
      const mapping = getColumnMapping()

      const updateData: any = {
        updated_at: new Date().toISOString(),
      }

      // Map personal info to correct columns
      if (mapping.firstName) updateData[mapping.firstName] = personalInfo.firstName
      if (mapping.lastName) updateData[mapping.lastName] = personalInfo.lastName
      if (mapping.email) updateData[mapping.email] = personalInfo.email
      if (mapping.phone) updateData[mapping.phone] = personalInfo.phone

      // Also update contact_name if it exists (combined name field)
      if (personalInfo.firstName || personalInfo.lastName) {
        updateData.contact_name = `${personalInfo.firstName} ${personalInfo.lastName}`.trim()
      }

      // Save account type (individual vs business) - not for employees
      if (partnerType !== 'employee' && mapping.partnerType) {
        updateData[mapping.partnerType] = accountType
      }

      if (showCompanyInfo) {
        updateData[mapping.companyName] = companyInfo.companyName
        if (mapping.dbaName) updateData[mapping.dbaName] = companyInfo.dbaName
        updateData.company_website = companyInfo.companyWebsite
        updateData.company_phone = companyInfo.companyPhone
        updateData.company_email = companyInfo.companyEmail
        updateData[mapping.address] = companyInfo.address
        updateData[mapping.city] = companyInfo.city
        updateData[mapping.state] = companyInfo.state
        updateData[mapping.zipCode] = companyInfo.zipCode
        if (companyInfo.ein) updateData.ein = companyInfo.ein
        updateData.business_type = companyInfo.businessType
      }

      if (showNotifications) {
        updateData.notification_preferences = notificationPrefs
      }

      const { error } = await supabase
        .from(tableName)
        .update(updateData)
        .eq('id', partnerId)

      if (error) throw error

      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err: any) {
      console.error('Error saving settings:', err)
      setError(err.message || 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  // Build sections based on role
  // Admin users: My Profile + admin sections (Email Templates, Dropdowns, Calendly, Pipeline Stages, Role Permissions)
  // Non-admin users: My Profile + Commission Structure (read-only)
  const partnerSections = [
    { id: 'personal', label: 'My Profile', icon: User },
  ]

  // Add commission section if partner has commission info
  if (commissionInfo) {
    partnerSections.push({ id: 'commission', label: 'Commission', icon: DollarSign })
  }

  const sections = isAdmin
    ? [
        { id: 'personal', label: 'My Profile', icon: User },
        { id: 'emails', label: 'Email Templates', icon: Mail },
        { id: 'dropdowns', label: 'Dropdowns', icon: List },
        { id: 'calendly', label: 'Calendly', icon: Calendar },
        { id: 'stages', label: 'Pipeline Stages', icon: GitBranch },
        { id: 'permissions', label: 'Role Permissions', icon: Shield },
      ]
    : partnerSections

  if (loading) {
    return (
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-8 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
      </div>
    )
  }

  return (
    <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
      <div className="flex">
        {/* Sidebar */}
        <div className="w-56 border-r border-[#2D3B5F] p-4">
          <nav className="space-y-1">
            {sections.map(section => (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id as any)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  activeSection === section.id
                    ? 'bg-[#0EA5E9] text-white'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#0A0F2C]'
                }`}
              >
                <section.icon className="w-4 h-4" />
                {section.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 p-6">
          {/* Personal Info Section */}
          {activeSection === 'personal' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Personal Information</h3>
                <p className="text-[#64748B] text-sm">Update your personal details</p>
              </div>

              {/* Avatar */}
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 bg-[#0A0F2C] rounded-full flex items-center justify-center overflow-hidden">
                  {user?.imageUrl ? (
                    <img src={user.imageUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-8 h-8 text-[#64748B]" />
                  )}
                </div>
                <button className="px-4 py-2 bg-[#0A0F2C] text-[#94A3B8] rounded-lg hover:text-white hover:bg-[#2D3B5F] transition-colors text-sm">
                  Change Photo
                </button>
              </div>

              {/* Account Type Toggle - not shown for employees */}
              {partnerType !== 'employee' && (
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">Are you registering as:</label>
                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => setAccountType('individual')}
                      className={`flex-1 px-4 py-3 rounded-lg border transition-colors ${
                        accountType === 'individual'
                          ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-white'
                          : 'bg-[#0A0F2C] border-[#2D3B5F] text-[#94A3B8] hover:border-[#0EA5E9]/50'
                      }`}
                    >
                      <User className="w-5 h-5 mx-auto mb-1" />
                      <span className="block text-sm">Individual</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAccountType('business')}
                      className={`flex-1 px-4 py-3 rounded-lg border transition-colors ${
                        accountType === 'business'
                          ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-white'
                          : 'bg-[#0A0F2C] border-[#2D3B5F] text-[#94A3B8] hover:border-[#0EA5E9]/50'
                      }`}
                    >
                      <Building2 className="w-5 h-5 mx-auto mb-1" />
                      <span className="block text-sm">Business</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Business Info - shown FIRST for business entities */}
              {accountType === 'business' && partnerType !== 'employee' && (
                <div className="space-y-4 pt-2">
                  <div>
                    <label className="block text-[#94A3B8] text-sm mb-2">Legal Business Name</label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                      <input
                        type="text"
                        value={companyInfo.companyName}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, companyName: e.target.value })}
                        className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                        placeholder="Company LLC"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#94A3B8] text-sm mb-2">DBA (Doing Business As)</label>
                    <input
                      type="text"
                      value={companyInfo.dbaName}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, dbaName: e.target.value })}
                      className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      placeholder="Optional - if different from legal name"
                    />
                  </div>

                  <div>
                    <label className="block text-[#94A3B8] text-sm mb-2">EIN (Employer Identification Number)</label>
                    <input
                      type="text"
                      value={companyInfo.ein}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, ein: e.target.value })}
                      className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      placeholder="XX-XXXXXXX"
                    />
                  </div>
                </div>
              )}

              {/* Primary Contact header - only for business */}
              {accountType === 'business' && partnerType !== 'employee' && (
                <div className="border-t border-[#2D3B5F] pt-6">
                  <h4 className="text-white font-medium mb-4">Primary Contact</h4>
                </div>
              )}

              {/* Contact/Personal Info - shown for both, but with header only for business */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">First Name</label>
                  <input
                    type="text"
                    value={personalInfo.firstName}
                    onChange={(e) => setPersonalInfo({ ...personalInfo, firstName: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">Last Name</label>
                  <input
                    type="text"
                    value={personalInfo.lastName}
                    onChange={(e) => setPersonalInfo({ ...personalInfo, lastName: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#94A3B8] text-sm mb-2">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  <input
                    type="email"
                    value={personalInfo.email}
                    onChange={(e) => setPersonalInfo({ ...personalInfo, email: e.target.value })}
                    className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#94A3B8] text-sm mb-2">Phone</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  <input
                    type="tel"
                    value={personalInfo.phone}
                    onChange={(e) => setPersonalInfo({ ...personalInfo, phone: e.target.value })}
                    className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    placeholder="(555) 555-5555"
                  />
                </div>
              </div>

              {/* Address field */}
              <div>
                <label className="block text-[#94A3B8] text-sm mb-2">Address</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  <input
                    type="text"
                    value={companyInfo.address}
                    onChange={(e) => setCompanyInfo({ ...companyInfo, address: e.target.value })}
                    className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    placeholder="123 Main St"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Company Info Section */}
          {activeSection === 'company' && showCompanyInfo && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Company Information</h3>
                <p className="text-[#64748B] text-sm">Update your business details</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-[#94A3B8] text-sm mb-2">Company Name</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="text"
                      value={companyInfo.companyName}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, companyName: e.target.value })}
                      className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </div>
                </div>

                <div className="col-span-2">
                  <label className="block text-[#94A3B8] text-sm mb-2">DBA Name (if different)</label>
                  <input
                    type="text"
                    value={companyInfo.dbaName}
                    onChange={(e) => setCompanyInfo({ ...companyInfo, dbaName: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    placeholder="Doing Business As..."
                  />
                </div>

                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">Business Type</label>
                  <select
                    value={companyInfo.businessType}
                    onChange={(e) => setCompanyInfo({ ...companyInfo, businessType: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                  >
                    <option value="sole_proprietor">Sole Proprietor</option>
                    <option value="llc">LLC</option>
                    <option value="corporation">Corporation</option>
                    <option value="partnership">Partnership</option>
                    <option value="nonprofit">Non-Profit</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">EIN (Optional)</label>
                  <input
                    type="text"
                    value={companyInfo.ein}
                    onChange={(e) => setCompanyInfo({ ...companyInfo, ein: e.target.value })}
                    className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    placeholder="XX-XXXXXXX"
                  />
                </div>

                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">Company Website</label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="url"
                      value={companyInfo.companyWebsite}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, companyWebsite: e.target.value })}
                      className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      placeholder="https://"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#94A3B8] text-sm mb-2">Company Phone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                      type="tel"
                      value={companyInfo.companyPhone}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, companyPhone: e.target.value })}
                      className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-[#2D3B5F] pt-6">
                <h4 className="text-white font-medium mb-4">Address</h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-[#94A3B8] text-sm mb-2">Street Address</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                      <input
                        type="text"
                        value={companyInfo.address}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, address: e.target.value })}
                        className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[#94A3B8] text-sm mb-2">City</label>
                      <input
                        type="text"
                        value={companyInfo.city}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, city: e.target.value })}
                        className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#94A3B8] text-sm mb-2">State</label>
                      <input
                        type="text"
                        value={companyInfo.state}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, state: e.target.value })}
                        className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                        maxLength={2}
                        placeholder="GA"
                      />
                    </div>
                    <div>
                      <label className="block text-[#94A3B8] text-sm mb-2">ZIP Code</label>
                      <input
                        type="text"
                        value={companyInfo.zipCode}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, zipCode: e.target.value })}
                        className="w-full px-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                        maxLength={10}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Commission Section (Read-Only for Partners) */}
          {activeSection === 'commission' && commissionInfo && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Commission Structure</h3>
                <p className="text-[#64748B] text-sm">Your current commission arrangement with SkyYield</p>
              </div>

              {/* Commission Type Card */}
              <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-xl p-6">
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                    commissionInfo.type === 'percentage' ? 'bg-blue-500/20' :
                    commissionInfo.type === 'flat_fee' ? 'bg-green-500/20' :
                    commissionInfo.type === 'per_gb' ? 'bg-orange-500/20' :
                    commissionInfo.type === 'per_referral' ? 'bg-purple-500/20' :
                    commissionInfo.type === 'one_time' ? 'bg-pink-500/20' :
                    'bg-cyan-500/20'
                  }`}>
                    {commissionInfo.type === 'percentage' && <Percent className="w-6 h-6 text-blue-400" />}
                    {commissionInfo.type === 'flat_fee' && <DollarSign className="w-6 h-6 text-green-400" />}
                    {commissionInfo.type === 'per_gb' && <HardDrive className="w-6 h-6 text-orange-400" />}
                    {commissionInfo.type === 'per_referral' && <User className="w-6 h-6 text-purple-400" />}
                    {commissionInfo.type === 'one_time' && <Gift className="w-6 h-6 text-pink-400" />}
                    {commissionInfo.type === 'hybrid' && <DollarSign className="w-6 h-6 text-cyan-400" />}
                  </div>
                  <div className="flex-1">
                    <h4 className="text-white font-medium text-lg">
                      {commissionInfo.type === 'percentage' && 'Percentage of Revenue'}
                      {commissionInfo.type === 'flat_fee' && 'Monthly Flat Fee'}
                      {commissionInfo.type === 'per_gb' && 'Per GB Offloaded'}
                      {commissionInfo.type === 'per_referral' && 'Per Referral'}
                      {commissionInfo.type === 'one_time' && 'One-Time Payment'}
                      {commissionInfo.type === 'hybrid' && 'Hybrid (Flat + Percentage)'}
                    </h4>
                    <div className="text-[#10F981] text-2xl font-bold mt-1">
                      {commissionInfo.type === 'percentage' && `${commissionInfo.percentage}% of monthly revenue`}
                      {commissionInfo.type === 'flat_fee' && `$${commissionInfo.flatFee.toLocaleString()}/month`}
                      {commissionInfo.type === 'per_gb' && `$${commissionInfo.perGb}/GB offloaded`}
                      {commissionInfo.type === 'per_referral' && `$${commissionInfo.perReferral}/referral`}
                      {commissionInfo.type === 'one_time' && `$${commissionInfo.oneTimeAmount.toLocaleString()}${commissionInfo.oneTimePaid ? ' (Paid)' : ' (Pending)'}`}
                      {commissionInfo.type === 'hybrid' && `$${commissionInfo.flatFee}/mo + ${commissionInfo.percentage}%`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Minimum Guarantee Banner */}
              {commissionInfo.hasMinimumGuarantee && commissionInfo.minimumGuaranteeAmount > 0 && (
                <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 flex items-start gap-3">
                  <Shield className="w-5 h-5 text-green-400 mt-0.5" />
                  <div>
                    <h4 className="text-green-400 font-medium">Minimum Guarantee</h4>
                    <p className="text-green-300 text-lg font-bold">${commissionInfo.minimumGuaranteeAmount.toLocaleString()}/month</p>
                    <p className="text-green-300/70 text-sm">You are guaranteed to receive at least this amount, even if your calculated earnings are lower.</p>
                  </div>
                </div>
              )}

              {/* Calculation Details */}
              <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-xl p-4">
                <h4 className="text-white font-medium mb-3">How Your Commission is Calculated</h4>
                <div className="text-[#94A3B8] text-sm space-y-2">
                  {commissionInfo.type === 'percentage' && (
                    <>
                      <p>Your commission is calculated monthly based on your network revenue:</p>
                      <p className="text-[#0EA5E9] font-mono">SUM(monthly_rewards) x 30-day avg price x {commissionInfo.percentage}%</p>
                    </>
                  )}
                  {commissionInfo.type === 'flat_fee' && (
                    <p>You receive a fixed monthly payment of ${commissionInfo.flatFee.toLocaleString()} regardless of network performance.</p>
                  )}
                  {commissionInfo.type === 'per_gb' && (
                    <>
                      <p>Your commission is calculated based on data offloaded:</p>
                      <p className="text-[#0EA5E9] font-mono">SUM(data_gb) x ${commissionInfo.perGb}/GB</p>
                    </>
                  )}
                  {commissionInfo.type === 'per_referral' && (
                    <p>You receive ${commissionInfo.perReferral.toLocaleString()} for each successfully converted referral that becomes an active partner.</p>
                  )}
                  {commissionInfo.type === 'one_time' && (
                    <p>This is a one-time payment arrangement. {commissionInfo.oneTimePaid ? 'This payment has already been processed.' : 'This payment is pending processing.'}</p>
                  )}
                  {commissionInfo.type === 'hybrid' && (
                    <>
                      <p>Your commission combines a fixed fee with a percentage of revenue:</p>
                      <p className="text-[#0EA5E9] font-mono">${commissionInfo.flatFee}/month + (revenue x {commissionInfo.percentage}%)</p>
                    </>
                  )}
                </div>
              </div>

              {/* Effective Date */}
              {commissionInfo.effectiveDate && (
                <div className="flex items-center gap-2 text-[#94A3B8] text-sm">
                  <Calendar className="w-4 h-4" />
                  <span>Effective since: {new Date(commissionInfo.effectiveDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                </div>
              )}

              {/* Notes */}
              {commissionInfo.notes && (
                <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-xl p-4">
                  <h4 className="text-white font-medium mb-2">Additional Notes</h4>
                  <p className="text-[#94A3B8] text-sm">{commissionInfo.notes}</p>
                </div>
              )}

              {/* Contact Info */}
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4">
                <p className="text-blue-300 text-sm">
                  Questions about your commission structure? Contact your SkyYield account manager or email partners@skyyield.com
                </p>
              </div>
            </div>
          )}

          {/* Notifications Section */}
          {activeSection === 'notifications' && showNotifications && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Notification Preferences</h3>
                <p className="text-[#64748B] text-sm">Manage how you receive updates</p>
              </div>

              <div className="space-y-4">
                {[
                  { key: 'emailNotifications', label: 'Email Notifications', desc: 'Receive updates via email' },
                  { key: 'smsNotifications', label: 'SMS Notifications', desc: 'Receive text message alerts' },
                  { key: 'weeklyDigest', label: 'Weekly Digest', desc: 'Summary of your activity each week' },
                  { key: 'paymentAlerts', label: 'Payment Alerts', desc: 'Get notified when payments are processed' },
                  { key: 'newReferralAlerts', label: 'New Referral Alerts', desc: 'Know when new referrals sign up' },
                ].map(pref => (
                  <div key={pref.key} className="flex items-center justify-between p-4 bg-[#0A0F2C] rounded-lg">
                    <div>
                      <div className="text-white font-medium">{pref.label}</div>
                      <div className="text-[#64748B] text-sm">{pref.desc}</div>
                    </div>
                    <button
                      onClick={() => setNotificationPrefs({
                        ...notificationPrefs,
                        [pref.key]: !notificationPrefs[pref.key as keyof NotificationPrefs]
                      })}
                      className={`w-12 h-6 rounded-full transition-colors ${
                        notificationPrefs[pref.key as keyof NotificationPrefs]
                          ? 'bg-[#0EA5E9]'
                          : 'bg-[#2D3B5F]'
                      }`}
                    >
                      <div className={`w-5 h-5 bg-white rounded-full transform transition-transform ${
                        notificationPrefs[pref.key as keyof NotificationPrefs]
                          ? 'translate-x-6'
                          : 'translate-x-0.5'
                      }`} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Push Notifications */}
              <div className="border-t border-[#2D3B5F] pt-6">
                <h4 className="text-white font-medium mb-4">Push Notifications</h4>
                <PushSubscriptionManager />
              </div>
            </div>
          )}

          {/* Payment Settings Section */}
          {activeSection === 'payment' && showPaymentSettings && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Payment Settings</h3>
                <p className="text-[#64748B] text-sm">Manage your payment preferences</p>
              </div>

              <div className="bg-[#0A0F2C] rounded-lg p-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center">
                    <CreditCard className="w-6 h-6 text-green-400" />
                  </div>
                  <div>
                    <div className="text-white font-medium">Trolley Payment Portal</div>
                    <div className="text-[#64748B] text-sm">Manage your payment method and view history</div>
                  </div>
                </div>
                <button
                  onClick={() => window.open('https://app.trolley.com', '_blank')}
                  className="px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors text-sm"
                >
                  Open Payment Portal
                </button>
              </div>
            </div>
          )}

          {/* Security Section */}
          {activeSection === 'security' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Security Settings</h3>
                <p className="text-[#64748B] text-sm">Manage your account security</p>
              </div>

              <div className="space-y-4">
                <div className="bg-[#0A0F2C] rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <Key className="w-5 h-5 text-[#64748B]" />
                      <div>
                        <div className="text-white font-medium">Password</div>
                        <div className="text-[#64748B] text-sm">Change your password</div>
                      </div>
                    </div>
                    <button className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors text-sm">
                      Update
                    </button>
                  </div>
                </div>

                <div className="bg-[#0A0F2C] rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <Shield className="w-5 h-5 text-[#64748B]" />
                      <div>
                        <div className="text-white font-medium">Two-Factor Authentication</div>
                        <div className="text-[#64748B] text-sm">Add extra security to your account</div>
                      </div>
                    </div>
                    <button className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors text-sm">
                      Configure
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Admin-only sections */}
          {/* Email Templates Section */}
          {activeSection === 'emails' && isAdmin && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Email Templates</h3>
                <p className="text-[#64748B] text-sm">Configure automated email templates for partner communications</p>
              </div>
              <div className="bg-[#0A0F2C] rounded-lg p-6 text-center">
                <Mail className="w-12 h-12 text-[#64748B] mx-auto mb-4" />
                <p className="text-[#94A3B8] mb-4">Email template management is available in the Admin Portal.</p>
                <a
                  href="/portals/admin?tab=settings&section=emails"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  Open in Admin Portal
                </a>
              </div>
            </div>
          )}

          {/* Dropdowns Section */}
          {activeSection === 'dropdowns' && isAdmin && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Dropdown Options</h3>
                <p className="text-[#64748B] text-sm">Manage dropdown options used throughout the portal</p>
              </div>
              <div className="bg-[#0A0F2C] rounded-lg p-6 text-center">
                <List className="w-12 h-12 text-[#64748B] mx-auto mb-4" />
                <p className="text-[#94A3B8] mb-4">Dropdown management is available in the Admin Portal.</p>
                <a
                  href="/portals/admin?tab=settings&section=dropdowns"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
                >
                  <List className="w-4 h-4" />
                  Open in Admin Portal
                </a>
              </div>
            </div>
          )}

          {/* Calendly Section */}
          {activeSection === 'calendly' && isAdmin && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Calendly Integration</h3>
                <p className="text-[#64748B] text-sm">Configure Calendly links for scheduling</p>
              </div>
              <div className="bg-[#0A0F2C] rounded-lg p-6 text-center">
                <Calendar className="w-12 h-12 text-[#64748B] mx-auto mb-4" />
                <p className="text-[#94A3B8] mb-4">Calendly settings are available in the Admin Portal.</p>
                <a
                  href="/portals/admin?tab=settings&section=calendly"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  Open in Admin Portal
                </a>
              </div>
            </div>
          )}

          {/* Pipeline Stages Section */}
          {activeSection === 'stages' && isAdmin && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Pipeline Stages</h3>
                <p className="text-[#64748B] text-sm">Configure pipeline stages for partner onboarding</p>
              </div>
              <div className="bg-[#0A0F2C] rounded-lg p-6 text-center">
                <GitBranch className="w-12 h-12 text-[#64748B] mx-auto mb-4" />
                <p className="text-[#94A3B8] mb-4">Pipeline stage configuration is available in the Admin Portal.</p>
                <a
                  href="/portals/admin?tab=settings&section=stages"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
                >
                  <GitBranch className="w-4 h-4" />
                  Open in Admin Portal
                </a>
              </div>
            </div>
          )}

          {/* Role Permissions Section */}
          {activeSection === 'permissions' && isAdmin && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-1">Role Permissions</h3>
                <p className="text-[#64748B] text-sm">Manage what each role can view and edit</p>
              </div>
              <div className="bg-[#0A0F2C] rounded-lg p-6 text-center">
                <Shield className="w-12 h-12 text-[#64748B] mx-auto mb-4" />
                <p className="text-[#94A3B8] mb-4">Role permission management is available in the Admin Portal.</p>
                <a
                  href="/portals/admin?tab=settings&section=permissions"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
                >
                  <Shield className="w-4 h-4" />
                  Open in Admin Portal
                </a>
              </div>
            </div>
          )}

          {/* Save Button */}
          {(activeSection === 'personal' || activeSection === 'company' || activeSection === 'notifications') && (
            <div className="mt-8 pt-6 border-t border-[#2D3B5F] flex items-center justify-between">
              {error && (
                <div className="text-red-400 text-sm">{error}</div>
              )}
              {saved && (
                <div className="flex items-center gap-2 text-green-400 text-sm">
                  <CheckCircle className="w-4 h-4" />
                  Settings saved successfully
                </div>
              )}
              {readOnly ? (
                <div className="ml-auto flex items-center gap-2 px-4 py-2 bg-[#2D3B5F]/50 text-[#94A3B8] rounded-lg">
                  <Shield className="w-4 h-4" />
                  View Only - Contact admin to make changes
                </div>
              ) : (
                <button
                  onClick={saveSettings}
                  disabled={saving}
                  className="ml-auto flex items-center gap-2 px-6 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
