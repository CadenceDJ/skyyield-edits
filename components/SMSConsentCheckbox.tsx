'use client'

import Link from 'next/link'
import { MessageSquare } from 'lucide-react'

interface SMSConsentCheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  error?: string
  className?: string
}

export default function SMSConsentCheckbox({
  checked,
  onChange,
  disabled = false,
  error,
  className = ''
}: SMSConsentCheckboxProps) {
  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-start space-x-3">
        <div className="flex items-center h-6">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            disabled={disabled}
            className="w-5 h-5 rounded border-[#2D3B5F] bg-[#1A1F3A] text-[#0EA5E9] focus:ring-[#0EA5E9] focus:ring-offset-0 focus:ring-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            aria-describedby="sms-consent-description"
          />
        </div>
        <div className="flex-1">
          <label className="flex items-start cursor-pointer">
            <div>
              <div className="flex items-center space-x-2 mb-1">
                <MessageSquare className="w-4 h-4 text-[#10F981]" />
                <span className="text-sm font-medium text-white">
                  SMS/Text Message Consent
                </span>
                <span className="text-xs text-[#64748B]">(Optional)</span>
              </div>
              <p id="sms-consent-description" className="text-sm text-[#94A3B8] leading-relaxed">
                I agree to receive automated SMS/text messages from SkyYield at the phone number provided for account updates,
                verification codes, payment notifications, and service alerts. I understand that:
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* SMS Terms Details */}
      <div className="ml-8 pl-3 border-l-2 border-[#2D3B5F]">
        <ul className="text-xs text-[#94A3B8] space-y-1.5">
          <li className="flex items-start">
            <span className="text-[#10F981] mr-2">•</span>
            <span>Message frequency varies based on account activity</span>
          </li>
          <li className="flex items-start">
            <span className="text-[#10F981] mr-2">•</span>
            <span>Message and data rates may apply</span>
          </li>
          <li className="flex items-start">
            <span className="text-[#10F981] mr-2">•</span>
            <span>
              Reply <span className="font-mono font-semibold text-[#10F981]">STOP</span> to opt out at any time
            </span>
          </li>
          <li className="flex items-start">
            <span className="text-[#10F981] mr-2">•</span>
            <span>
              Reply <span className="font-mono font-semibold text-[#0EA5E9]">HELP</span> for assistance
            </span>
          </li>
          <li className="flex items-start">
            <span className="text-[#10F981] mr-2">•</span>
            <span className="font-medium text-[#CBD5E1]">
              SMS consent is not required to become a partner
            </span>
          </li>
        </ul>

        <p className="text-xs text-[#94A3B8] mt-3">
          By checking this box, I agree to the{' '}
          <Link
            href="/privacy-policy"
            target="_blank"
            className="text-[#0EA5E9] hover:underline"
          >
            Privacy Policy
          </Link>
          {' '}and{' '}
          <Link
            href="/terms-of-service"
            target="_blank"
            className="text-[#0EA5E9] hover:underline"
          >
            Terms of Service
          </Link>
          {' '}including the SMS messaging terms.
        </p>
      </div>

      {error && (
        <p className="ml-8 text-sm text-red-400">{error}</p>
      )}
    </div>
  )
}

// Compact version for inline forms
export function SMSConsentCheckboxCompact({
  checked,
  onChange,
  disabled = false,
  error,
  className = ''
}: SMSConsentCheckboxProps) {
  return (
    <div className={`space-y-1 ${className}`}>
      <label className="flex items-start space-x-3 cursor-pointer">
        <div className="flex items-center h-5 mt-0.5">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            disabled={disabled}
            className="w-4 h-4 rounded border-[#2D3B5F] bg-[#1A1F3A] text-[#0EA5E9] focus:ring-[#0EA5E9] focus:ring-offset-0 focus:ring-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>
        <div className="text-xs text-[#94A3B8] leading-relaxed">
          <span className="text-white font-medium">Receive SMS updates</span>
          {' '}— I agree to receive SMS messages from SkyYield. Message frequency varies.
          Msg & data rates may apply. Reply STOP to opt out, HELP for help.
          SMS consent is not required to become a partner. See{' '}
          <Link href="/privacy-policy" target="_blank" className="text-[#0EA5E9] hover:underline">
            Privacy
          </Link>
          {' '}&{' '}
          <Link href="/terms-of-service" target="_blank" className="text-[#0EA5E9] hover:underline">
            Terms
          </Link>.
        </div>
      </label>
      {error && (
        <p className="ml-7 text-xs text-red-400">{error}</p>
      )}
    </div>
  )
}
