'use client'

import { useState, useEffect } from 'react'
import { Bell, Mail, MessageSquare, Smartphone, Moon, Save, Loader2 } from 'lucide-react'

interface Preferences {
  email: string
  phone?: string
  email_transactional: boolean
  sms_transactional: boolean
  push_transactional: boolean
  email_operational: boolean
  sms_operational: boolean
  push_operational: boolean
  email_reminders: boolean
  sms_reminders: boolean
  push_reminders: boolean
  email_marketing: boolean
  sms_marketing: boolean
  push_marketing: boolean
  sms_consent: boolean
  push_enabled: boolean
  quiet_hours_enabled: boolean
  quiet_hours_start: string
  quiet_hours_end: string
  quiet_hours_timezone: string
}

const TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Phoenix', label: 'Arizona (AZ)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii (HT)' },
]

const NOTIFICATION_TYPES = [
  {
    key: 'transactional',
    label: 'Account & Security',
    description: 'Critical updates about your account, documents, and payments',
    required: true,
  },
  {
    key: 'operational',
    label: 'Updates & Activity',
    description: 'Installation updates, device status, and partner activity',
    required: false,
  },
  {
    key: 'reminders',
    label: 'Reminders',
    description: 'Follow-up reminders for pending tasks and actions',
    required: false,
  },
  {
    key: 'marketing',
    label: 'News & Promotions',
    description: 'Product updates, tips, and promotional content',
    required: false,
  },
]

export function NotificationPreferences() {
  const [preferences, setPreferences] = useState<Preferences | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [showSmsConsent, setShowSmsConsent] = useState(false)

  useEffect(() => {
    fetchPreferences()
  }, [])

  const fetchPreferences = async () => {
    try {
      const res = await fetch('/api/notifications/preferences')
      const data = await res.json()
      setPreferences(data.preferences)
    } catch (err) {
      console.error('Failed to fetch preferences:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!preferences) return
    setSaving(true)
    setSaved(false)

    try {
      const res = await fetch('/api/notifications/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preferences)
      })

      if (res.ok) {
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      }
    } catch (err) {
      console.error('Failed to save preferences:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = (type: string, channel: 'email' | 'sms' | 'push') => {
    if (!preferences) return

    const key = `${channel}_${type}` as keyof Preferences

    // Check SMS consent before enabling SMS
    if (channel === 'sms' && !preferences.sms_consent && !preferences[key]) {
      setShowSmsConsent(true)
      return
    }

    setPreferences({
      ...preferences,
      [key]: !preferences[key]
    })
  }

  const handleSmsConsent = async (consent: boolean) => {
    if (!preferences) return

    try {
      await fetch('/api/notifications/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'sms', consent })
      })

      setPreferences({
        ...preferences,
        sms_consent: consent,
        sms_transactional: consent,
        sms_operational: consent,
        sms_reminders: consent,
      })
    } catch (err) {
      console.error('Failed to record consent:', err)
    } finally {
      setShowSmsConsent(false)
    }
  }

  if (loading || !preferences) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 text-sky-400 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-sky-500/20 rounded-lg">
            <Bell className="w-6 h-6 text-sky-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Notification Preferences</h2>
            <p className="text-sm text-slate-400">Choose how you want to receive notifications</p>
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-lg transition-colors"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : saved ? (
            <>
              <Save className="w-4 h-4" />
              Saved!
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Save Changes
            </>
          )}
        </button>
      </div>

      {/* Contact Info */}
      <div className="bg-slate-800/50 rounded-lg p-4">
        <h3 className="font-medium text-white mb-4">Contact Information</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Email Address</label>
            <input
              type="email"
              value={preferences.email}
              onChange={(e) => setPreferences({ ...preferences, email: e.target.value })}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Phone Number (for SMS)</label>
            <input
              type="tel"
              value={preferences.phone || ''}
              onChange={(e) => setPreferences({ ...preferences, phone: e.target.value })}
              placeholder="+1 (555) 123-4567"
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
            />
          </div>
        </div>
      </div>

      {/* Channel Headers */}
      <div className="bg-slate-800/50 rounded-lg overflow-hidden">
        <div className="grid grid-cols-4 gap-4 p-4 border-b border-slate-700">
          <div className="col-span-1"></div>
          <div className="flex items-center justify-center gap-2 text-sky-400">
            <Mail className="w-4 h-4" />
            <span className="text-sm font-medium">Email</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-emerald-400">
            <MessageSquare className="w-4 h-4" />
            <span className="text-sm font-medium">SMS</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-purple-400">
            <Smartphone className="w-4 h-4" />
            <span className="text-sm font-medium">Push</span>
          </div>
        </div>

        {/* Notification Types */}
        {NOTIFICATION_TYPES.map((type) => (
          <div key={type.key} className="grid grid-cols-4 gap-4 p-4 border-b border-slate-700/50 last:border-0">
            <div>
              <p className="font-medium text-white">{type.label}</p>
              <p className="text-sm text-slate-400">{type.description}</p>
              {type.required && (
                <span className="text-xs text-amber-400">Required</span>
              )}
            </div>

            {/* Email Toggle */}
            <div className="flex justify-center">
              <button
                onClick={() => handleToggle(type.key, 'email')}
                disabled={type.required && type.key === 'transactional'}
                className={`relative w-12 h-6 rounded-full transition-colors ${
                  preferences[`email_${type.key}` as keyof Preferences]
                    ? 'bg-sky-500'
                    : 'bg-slate-600'
                } disabled:opacity-50`}
              >
                <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                  preferences[`email_${type.key}` as keyof Preferences] ? 'left-7' : 'left-1'
                }`} />
              </button>
            </div>

            {/* SMS Toggle */}
            <div className="flex justify-center">
              <button
                onClick={() => handleToggle(type.key, 'sms')}
                disabled={!preferences.phone}
                className={`relative w-12 h-6 rounded-full transition-colors ${
                  preferences[`sms_${type.key}` as keyof Preferences]
                    ? 'bg-emerald-500'
                    : 'bg-slate-600'
                } disabled:opacity-50`}
              >
                <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                  preferences[`sms_${type.key}` as keyof Preferences] ? 'left-7' : 'left-1'
                }`} />
              </button>
            </div>

            {/* Push Toggle */}
            <div className="flex justify-center">
              <button
                onClick={() => handleToggle(type.key, 'push')}
                disabled={!preferences.push_enabled}
                className={`relative w-12 h-6 rounded-full transition-colors ${
                  preferences[`push_${type.key}` as keyof Preferences]
                    ? 'bg-purple-500'
                    : 'bg-slate-600'
                } disabled:opacity-50`}
              >
                <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                  preferences[`push_${type.key}` as keyof Preferences] ? 'left-7' : 'left-1'
                }`} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Push Notifications Enable */}
      {!preferences.push_enabled && (
        <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-purple-400" />
              <div>
                <p className="font-medium text-white">Enable Push Notifications</p>
                <p className="text-sm text-slate-400">Get instant notifications in your browser</p>
              </div>
            </div>
            <button
              onClick={async () => {
                // Request push permission
                if ('Notification' in window) {
                  const permission = await Notification.requestPermission()
                  if (permission === 'granted') {
                    // Register service worker and get subscription
                    // This would be handled by a separate function
                    setPreferences({ ...preferences, push_enabled: true })
                  }
                }
              }}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition-colors"
            >
              Enable
            </button>
          </div>
        </div>
      )}

      {/* Quiet Hours */}
      <div className="bg-slate-800/50 rounded-lg p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Moon className="w-5 h-5 text-slate-400" />
            <div>
              <p className="font-medium text-white">Quiet Hours</p>
              <p className="text-sm text-slate-400">Pause SMS and push notifications during these hours</p>
            </div>
          </div>
          <button
            onClick={() => setPreferences({ ...preferences, quiet_hours_enabled: !preferences.quiet_hours_enabled })}
            className={`relative w-12 h-6 rounded-full transition-colors ${
              preferences.quiet_hours_enabled ? 'bg-sky-500' : 'bg-slate-600'
            }`}
          >
            <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
              preferences.quiet_hours_enabled ? 'left-7' : 'left-1'
            }`} />
          </button>
        </div>

        {preferences.quiet_hours_enabled && (
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-700">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Start Time</label>
              <input
                type="time"
                value={preferences.quiet_hours_start}
                onChange={(e) => setPreferences({ ...preferences, quiet_hours_start: e.target.value })}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">End Time</label>
              <input
                type="time"
                value={preferences.quiet_hours_end}
                onChange={(e) => setPreferences({ ...preferences, quiet_hours_end: e.target.value })}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Timezone</label>
              <select
                value={preferences.quiet_hours_timezone}
                onChange={(e) => setPreferences({ ...preferences, quiet_hours_timezone: e.target.value })}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              >
                {TIMEZONES.map(tz => (
                  <option key={tz.value} value={tz.value}>{tz.label}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* SMS Consent Modal */}
      {showSmsConsent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-white mb-4">SMS Consent</h3>
            <p className="text-slate-300 mb-4">
              By enabling SMS notifications, you consent to receive text messages from SkyYield
              regarding your account, including notifications about documents, scheduling, and payments.
            </p>
            <p className="text-sm text-slate-400 mb-6">
              Message frequency varies. Message and data rates may apply.
              Reply STOP to unsubscribe at any time. Reply HELP for help.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowSmsConsent(false)}
                className="flex-1 px-4 py-2 text-slate-400 hover:text-white border border-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => handleSmsConsent(true)}
                className="flex-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
              >
                I Agree
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
