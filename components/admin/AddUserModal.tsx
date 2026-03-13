'use client'

import { useState, useEffect, useCallback } from 'react'
import { X, UserPlus, Mail, Phone, Loader2, Check, Building, Users, Briefcase, Heart, Wrench, TrendingUp, AlertCircle, Info } from 'lucide-react'

interface ExistingUser {
  id: string
  email: string
  firstName: string
  lastName: string
  phone: string
  userType: string
  userRoles: string[]
  userRolesFormatted: string[]
  isAdmin: boolean
  isApproved: boolean
  portalStatus: string
  portals: string[]
}

interface AddUserModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
  prefilledPartnerType?: string
}

const PARTNER_TYPES = [
  { value: 'location_partner', label: 'Location Partner', icon: Building, color: 'text-cyan-400', bgColor: 'bg-cyan-500/20' },
  { value: 'referral_partner', label: 'Referral Partner', icon: Users, color: 'text-purple-400', bgColor: 'bg-purple-500/20' },
  { value: 'channel_partner', label: 'Channel Partner', icon: Briefcase, color: 'text-green-400', bgColor: 'bg-green-500/20' },
  { value: 'relationship_partner', label: 'Relationship Partner', icon: Heart, color: 'text-pink-400', bgColor: 'bg-pink-500/20' },
  { value: 'contractor', label: 'Contractor', icon: Wrench, color: 'text-orange-400', bgColor: 'bg-orange-500/20' },
  { value: 'employee', label: 'Employee', icon: Users, color: 'text-blue-400', bgColor: 'bg-blue-500/20' },
  { value: 'investor', label: 'Investor', icon: TrendingUp, color: 'text-amber-400', bgColor: 'bg-amber-500/20' },
]

export default function AddUserModal({ isOpen, onClose, onSuccess, prefilledPartnerType }: AddUserModalProps) {
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [checkingEmail, setCheckingEmail] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [existingUser, setExistingUser] = useState<ExistingUser | null>(null)

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
    partnerTypes: [] as string[],
    sendInvite: true,
    notes: '',
    grantAdminAccess: false
  })

  // Debounced email check
  const checkExistingUser = useCallback(async (email: string) => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setExistingUser(null)
      return
    }

    setCheckingEmail(true)
    try {
      const res = await fetch(`/api/admin/users/check?email=${encodeURIComponent(email)}`)
      const data = await res.json()

      if (data.exists && data.user) {
        setExistingUser(data.user)
        // Pre-fill name fields if not already set
        setFormData(prev => ({
          ...prev,
          firstName: prev.firstName || data.user.firstName || '',
          lastName: prev.lastName || data.user.lastName || '',
          phone: prev.phone || data.user.phone || '',
          // Don't send invite for existing approved users
          sendInvite: !(data.user.isApproved || data.user.portalStatus === 'account_active'),
        }))
      } else {
        setExistingUser(null)
      }
    } catch (err) {
      console.error('Failed to check existing user:', err)
      setExistingUser(null)
    } finally {
      setCheckingEmail(false)
    }
  }, [])

  // Debounce email check
  useEffect(() => {
    const timer = setTimeout(() => {
      if (formData.email) {
        checkExistingUser(formData.email)
      }
    }, 500)

    return () => clearTimeout(timer)
  }, [formData.email, checkExistingUser])

  // Reset form when modal opens/closes or prefilledPartnerType changes
  useEffect(() => {
    if (isOpen) {
      setStep(1)
      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        company: '',
        partnerTypes: prefilledPartnerType ? [prefilledPartnerType] : [],
        sendInvite: true,
        notes: '',
        grantAdminAccess: false
      })
      setError(null)
      setSuccess(false)
      setSuccessMessage('')
      setExistingUser(null)
    }
  }, [isOpen, prefilledPartnerType])

  const handleClose = () => {
    if (!loading) {
      onClose()
    }
  }

  const togglePartnerType = (type: string) => {
    setFormData(prev => ({
      ...prev,
      partnerTypes: prev.partnerTypes.includes(type)
        ? prev.partnerTypes.filter(t => t !== type)
        : [...prev.partnerTypes, type]
    }))
  }

  const handleSubmit = async () => {
    if (!formData.firstName || !formData.email || formData.partnerTypes.length === 0) {
      setError('Please fill in all required fields')
      return
    }

    // Basic email validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError('Please enter a valid email address')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/admin/users/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to add user')
      }

      // Use the message from the API
      setSuccessMessage(data.message || 'User added successfully!')
      setSuccess(true)
      setTimeout(() => {
        onSuccess?.()
        handleClose()
      }, 2000)

    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Check if user already has the selected role
  const userAlreadyHasRole = (type: string) => {
    return existingUser?.userRoles?.includes(type)
  }

  // Check if existing user is approved
  const isExistingApprovedUser = existingUser?.isApproved || existingUser?.portalStatus === 'account_active'

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F] shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {existingUser ? 'Add Portal Access' : 'Add New User'}
            </h2>
            <p className="text-[#64748B] text-sm">Step {step} of 2</p>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="px-4 pt-4 shrink-0">
          <div className="flex gap-2">
            <div className={`flex-1 h-1 rounded-full transition-colors ${step >= 1 ? 'bg-[#0EA5E9]' : 'bg-[#2D3B5F]'}`} />
            <div className={`flex-1 h-1 rounded-full transition-colors ${step >= 2 ? 'bg-[#0EA5E9]' : 'bg-[#2D3B5F]'}`} />
          </div>
        </div>

        {/* Existing User Notice */}
        {existingUser && !success && (
          <div className="mx-4 mt-4 p-3 bg-[#0EA5E9]/10 border border-[#0EA5E9]/30 rounded-lg shrink-0">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-[#0EA5E9] mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[#0EA5E9] font-medium text-sm">Existing User Detected</p>
                <p className="text-[#94A3B8] text-xs mt-1">
                  {existingUser.firstName} {existingUser.lastName} already has access to: {existingUser.portals.join(', ') || 'No portals yet'}
                </p>
                <p className="text-[#64748B] text-xs mt-1">
                  Adding a new role will give them access to additional portal(s).
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mx-4 mt-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400 text-sm shrink-0 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Success Message */}
        {success && (
          <div className={`mx-4 mt-4 p-3 rounded-lg text-sm flex items-center gap-2 shrink-0 ${
            successMessage?.includes('already')
              ? 'bg-amber-500/20 border border-amber-500/50 text-amber-400'
              : 'bg-green-500/20 border border-green-500/50 text-green-400'
          }`}>
            <Check className="w-4 h-4" />
            {successMessage}
          </div>
        )}

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-[#94A3B8] text-sm">Enter user's basic information</p>

              <div>
                <label className="block text-[#94A3B8] text-xs mb-1.5">Email *</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full pl-10 pr-10 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] transition-colors"
                    placeholder="john@example.com"
                    disabled={loading || success}
                  />
                  {checkingEmail && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] animate-spin" />
                  )}
                  {existingUser && !checkingEmail && (
                    <Check className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0EA5E9]" />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#94A3B8] text-xs mb-1.5">First Name *</label>
                  <input
                    type="text"
                    value={formData.firstName}
                    onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] transition-colors"
                    placeholder="John"
                    disabled={loading || success}
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8] text-xs mb-1.5">Last Name</label>
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] transition-colors"
                    placeholder="Doe"
                    disabled={loading || success}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#94A3B8] text-xs mb-1.5">Phone</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full pl-10 pr-3 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] transition-colors"
                    placeholder="+1 (555) 000-0000"
                    disabled={loading || success}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#94A3B8] text-xs mb-1.5">Company</label>
                <input
                  type="text"
                  value={formData.company}
                  onChange={(e) => setFormData(prev => ({ ...prev, company: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] transition-colors"
                  placeholder="Company name"
                  disabled={loading || success}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-[#94A3B8] text-sm">
                {existingUser
                  ? 'Select additional role(s) to grant access'
                  : 'Select partner type(s) for this user'}
              </p>

              <div className="grid grid-cols-2 gap-2">
                {PARTNER_TYPES.map((type) => {
                  const Icon = type.icon
                  const isSelected = formData.partnerTypes.includes(type.value)
                  const alreadyHas = userAlreadyHasRole(type.value)

                  return (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => !alreadyHas && togglePartnerType(type.value)}
                      disabled={loading || success || alreadyHas}
                      className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                        alreadyHas
                          ? 'bg-[#1A1F3A]/50 border-[#2D3B5F] opacity-50 cursor-not-allowed'
                          : isSelected
                            ? 'bg-[#0EA5E9]/20 border-[#0EA5E9]'
                            : 'bg-[#1A1F3A] border-[#2D3B5F] hover:border-[#64748B]'
                      }`}
                    >
                      <div className={`w-8 h-8 ${type.bgColor} rounded-lg flex items-center justify-center`}>
                        <Icon className={`w-4 h-4 ${type.color}`} />
                      </div>
                      <span className="text-white text-sm text-left flex-1">{type.label}</span>
                      {alreadyHas ? (
                        <span className="text-xs text-[#64748B]">Has</span>
                      ) : isSelected ? (
                        <Check className="w-4 h-4 text-[#0EA5E9]" />
                      ) : null}
                    </button>
                  )
                })}
              </div>

              {/* Admin Access Toggle - Only for Employees */}
              {formData.partnerTypes.includes('employee') && (
                <div className="p-4 bg-[#1A1F3A]/50 border border-[#2D3B5F] rounded-lg">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.grantAdminAccess}
                      onChange={(e) => setFormData(prev => ({ ...prev, grantAdminAccess: e.target.checked }))}
                      disabled={loading || success || existingUser?.isAdmin}
                      className="w-5 h-5 rounded border-[#2D3B5F] bg-[#1A1F3A] text-[#0EA5E9] focus:ring-[#0EA5E9] focus:ring-offset-0"
                    />
                    <div>
                      <span className="text-white font-medium">
                        {existingUser?.isAdmin ? 'Already Has Admin Access' : 'Grant Admin Access'}
                      </span>
                      <p className="text-[#64748B] text-xs">Employee will have access to the Admin Portal</p>
                    </div>
                  </label>
                </div>
              )}

              {/* Send Invite Checkbox - Only for new users or non-approved existing users */}
              {!isExistingApprovedUser && (
                <div className="pt-4 border-t border-[#2D3B5F]">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.sendInvite}
                      onChange={(e) => setFormData(prev => ({ ...prev, sendInvite: e.target.checked }))}
                      disabled={loading || success}
                      className="w-4 h-4 rounded border-[#2D3B5F] bg-[#1A1F3A] text-[#0EA5E9] focus:ring-[#0EA5E9] focus:ring-offset-0"
                    />
                    <div>
                      <span className="text-white text-sm">Send invitation email</span>
                      <p className="text-[#64748B] text-xs">User will receive login credentials</p>
                    </div>
                  </label>
                </div>
              )}

              {/* Message for existing approved users */}
              {isExistingApprovedUser && (
                <div className="pt-4 border-t border-[#2D3B5F]">
                  <p className="text-[#94A3B8] text-sm flex items-center gap-2">
                    <Info className="w-4 h-4" />
                    User already has an account. No invitation needed.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-[#94A3B8] text-xs mb-1.5">Notes (optional)</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  disabled={loading || success}
                  className="w-full px-3 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9] transition-colors resize-none"
                  placeholder="Any additional notes about this user..."
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-[#2D3B5F] shrink-0">
          <button
            type="button"
            onClick={() => step === 1 ? handleClose() : setStep(1)}
            disabled={loading || success}
            className="px-4 py-2 text-[#94A3B8] hover:text-white transition-colors disabled:opacity-50"
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>

          {step === 1 ? (
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!formData.firstName || !formData.email || checkingEmail}
              className="px-6 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || success || formData.partnerTypes.length === 0}
              className="px-6 py-2 bg-[#10F981] text-[#0A0F2C] rounded-lg hover:bg-[#10F981]/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 font-medium"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> {existingUser ? 'Adding Role...' : 'Adding...'}</>
              ) : success ? (
                <><Check className="w-4 h-4" /> {existingUser ? 'Role Added!' : 'Added!'}</>
              ) : (
                <><UserPlus className="w-4 h-4" /> {existingUser ? 'Add Role' : 'Add User'}</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
