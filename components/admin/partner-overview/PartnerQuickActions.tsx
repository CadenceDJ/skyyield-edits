'use client'

import { useState } from 'react'
import { UserPlus, Calendar, ExternalLink, Plus } from 'lucide-react'
import AddUserModal from '@/components/admin/AddUserModal'

interface PartnerQuickActionsProps {
  partnerId: string
  partnerType: 'location' | 'referral' | 'channel' | 'relationship' | 'contractor' | 'employee' | 'investor'
  isAdmin?: boolean
  onInviteUser?: () => void
  onUserAdded?: () => void
}

// Map short type to full partner_type for the database
const PARTNER_TYPE_MAP: Record<string, string> = {
  location: 'location_partner',
  referral: 'referral_partner',
  channel: 'channel_partner',
  relationship: 'relationship_partner',
  contractor: 'contractor',
  employee: 'employee',
  investor: 'investor'
}

// Map to application URLs for invites
const APPLY_URL_MAP: Record<string, string> = {
  location: '/apply/location-partner',
  referral: '/apply/referral-partner',
  channel: '/apply/channel-partner',
  relationship: '/apply/relationship-partner',
  contractor: '/apply/contractor',
  employee: '/apply/employee',
  investor: '/apply/investor'
}

// Labels for the Add button
const PARTNER_LABEL_MAP: Record<string, string> = {
  location: 'Location Partner',
  referral: 'Referral Partner',
  channel: 'Channel Partner',
  relationship: 'Relationship Partner',
  contractor: 'Contractor',
  employee: 'Employee',
  investor: 'Investor'
}

export default function PartnerQuickActions({
  partnerId,
  partnerType,
  isAdmin = true,
  onInviteUser,
  onUserAdded
}: PartnerQuickActionsProps) {
  const [showAddUserModal, setShowAddUserModal] = useState(false)

  const handleInviteUser = () => {
    if (onInviteUser) {
      onInviteUser()
    } else {
      const applyUrl = APPLY_URL_MAP[partnerType] || '/apply/location-partner'
      window.open(`${applyUrl}?ref=${partnerId}`, '_blank')
    }
  }

  const handleScheduleCall = () => {
    window.open('https://calendly.com/skyyield/support', '_blank')
  }

  // Show invite button for partner types that can refer others
  const showInviteButton = ['referral', 'channel', 'relationship'].includes(partnerType)

  return (
    <>
      <div className="flex items-center gap-3">
        {/* Add User - Admin Only */}
        {isAdmin && (
          <button
            onClick={() => setShowAddUserModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#10F981] text-[#0A0F2C] rounded-lg hover:bg-[#10F981]/80 transition-colors font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>Add {PARTNER_LABEL_MAP[partnerType] || 'Partner'}</span>
          </button>
        )}

        {/* Invite User - For partners who can refer */}
        {showInviteButton && (
          <button
            onClick={handleInviteUser}
            className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite User</span>
          </button>
        )}

        {/* Schedule Support Call */}
        <button
          onClick={handleScheduleCall}
          className="flex items-center gap-2 px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] text-white rounded-lg hover:border-[#0EA5E9] transition-colors"
        >
          <Calendar className="w-4 h-4" />
          <span>Schedule Call</span>
          <ExternalLink className="w-3 h-3 text-[#64748B]" />
        </button>
      </div>

      {/* Add User Modal */}
      <AddUserModal
        isOpen={showAddUserModal}
        onClose={() => setShowAddUserModal(false)}
        onSuccess={() => {
          setShowAddUserModal(false)
          onUserAdded?.()
        }}
        prefilledPartnerType={PARTNER_TYPE_MAP[partnerType]}
      />
    </>
  )
}
