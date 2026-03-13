'use client'

import { useState } from 'react'
import { X, UserPlus, Loader2, CheckCircle, Send } from 'lucide-react'

interface InviteModalProps {
  isOpen: boolean
  onClose: () => void
  // Inviter details (who is sending the invite)
  inviterId?: string        // Partner UUID (null for admin)
  inviterType?: string      // 'admin', 'location_partner', 'referral_partner', etc.
  inviterEmail?: string
  inviterName?: string
  // Options
  allowedTypes?: string[]   // Which partner types can be invited
  defaultType?: string      // Default selection
  createPartner?: boolean   // Whether to create partner record on invite
  onInviteSent?: (invite: any) => void
}

const USER_TYPES = [
  { value: 'location_partner', label: 'Location Partner' },
  { value: 'referral_partner', label: 'Referral Partner' },
  { value: 'channel_partner', label: 'Channel Partner' },
  { value: 'relationship_partner', label: 'Relationship Partner' },
  { value: 'contractor', label: 'Contractor' },
  { value: 'employee', label: 'Employee' },
]

export default function InviteModal({
  isOpen,
  onClose,
  inviterId,
  inviterType = 'admin',
  inviterEmail,
  inviterName,
  allowedTypes,
  defaultType = 'location_partner',
  createPartner = true,
  onInviteSent,
}: InviteModalProps) {
  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [userType, setUserType] = useState(defaultType)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [success, setSuccess] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [error, setError] = useState('')

  // Filter types if allowedTypes is provided
  const availableTypes = allowedTypes
    ? USER_TYPES.filter(t => allowedTypes.includes(t.value))
    : USER_TYPES

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return

    setSending(true)
    setError('')
    setSuccess(false)

    try {
      const res = await fetch('/api/admin/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          firstName: firstName.trim() || undefined,
          lastName: lastName.trim() || undefined,
          phone: phone.trim() || undefined,
          role: userType,
          createPartner,
          sendInvite: true,
          // Inviter tracking
          inviterId,
          inviterType,
          inviterEmail,
          inviterName,
          message: message.trim() || undefined,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to send invitation')
      }

      // Show detailed success message
      const notifications = []
      if (data.emailSent) notifications.push('email')
      if (data.smsSent) notifications.push('SMS')

      setSuccess(true)
      setSuccessMessage(
        notifications.length > 0
          ? `Invitation sent via ${notifications.join(' and ')}!`
          : 'Partner record created (check notification settings)'
      )
      onInviteSent?.(data.invite)

      // Reset form after delay
      setTimeout(() => {
        setEmail('')
        setFirstName('')
        setLastName('')
        setPhone('')
        setMessage('')
        setSuccess(false)
        setSuccessMessage('')
        onClose()
      }, 2000)
    } catch (err) {
      console.error('Error sending invite:', err)
      setError(err instanceof Error ? err.message : 'Failed to send invitation')
    } finally {
      setSending(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl max-w-md w-full">
        {/* Header */}
        <div className="p-6 border-b border-[#2D3B5F] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#0EA5E9]/20 flex items-center justify-center">
              <UserPlus className="w-5 h-5 text-[#0EA5E9]" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">Invite Partner</h2>
              {inviterName && (
                <p className="text-sm text-[#64748B]">Inviting as {inviterName}</p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#64748B] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Success Message */}
          {success && (
            <div className="flex items-center gap-2 p-3 bg-green-500/20 border border-green-500 rounded-lg text-green-400">
              <CheckCircle className="w-5 h-5" />
              <span>{successMessage || 'Invitation sent successfully!'}</span>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-500/20 border border-red-500 rounded-lg text-red-400">
              {error}
            </div>
          )}

          {/* Partner Type */}
          <div>
            <label className="block text-[#94A3B8] text-sm mb-2">Partner Type</label>
            <select
              value={userType}
              onChange={(e) => setUserType(e.target.value)}
              className="w-full px-4 py-3 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
            >
              {availableTypes.map(type => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          {/* Email */}
          <div>
            <label className="block text-[#94A3B8] text-sm mb-2">Email Address *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@example.com"
              required
              className="w-full px-4 py-3 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
            />
          </div>

          {/* Name Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[#94A3B8] text-sm mb-2">First Name</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="John"
                className="w-full px-4 py-3 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
            <div>
              <label className="block text-[#94A3B8] text-sm mb-2">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Doe"
                className="w-full px-4 py-3 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
          </div>

          {/* Phone Number (Optional) */}
          <div>
            <label className="block text-[#94A3B8] text-sm mb-2">
              Phone Number <span className="text-[#64748B]">(Optional - for SMS alerts)</span>
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(555) 123-4567"
              className="w-full px-4 py-3 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
            />
          </div>

          {/* Message (Optional) */}
          <div>
            <label className="block text-[#94A3B8] text-sm mb-2">Personal Message (Optional)</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Add a personal note to include with the invitation..."
              rows={3}
              className="w-full px-4 py-3 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9] resize-none"
            />
          </div>

          {/* Info about referral association */}
          {inviterId && inviterType !== 'admin' && (
            <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg text-blue-300 text-sm">
              This partner will be associated with you for commission tracking.
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={sending || !email.trim() || success}
            className="w-full py-3 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors font-medium disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {sending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending...
              </>
            ) : success ? (
              <>
                <CheckCircle className="w-4 h-4" />
                Sent!
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Send Application Form
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
