'use client'

import { useState } from 'react'
import { X, Send, Mail, MessageSquare, Smartphone, Bell } from 'lucide-react'

interface Template {
  id: string
  notification_key: string
  name: string
  email_enabled: boolean
  sms_enabled: boolean
  push_enabled: boolean
  in_app_enabled: boolean
}

interface Props {
  template: Template
  onClose: () => void
}

export function TestNotification({ template, onClose }: Props) {
  const [testEmail, setTestEmail] = useState('')
  const [testPhone, setTestPhone] = useState('')
  const [channels, setChannels] = useState({
    email: template.email_enabled,
    sms: false, // Default off for testing
    push: false,
    inApp: template.in_app_enabled,
  })
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<any>(null)

  const handleSend = async () => {
    setSending(true)
    setResult(null)

    try {
      const res = await fetch('/api/admin/notifications/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: template.id,
          notificationKey: template.notification_key,
          testEmail,
          testPhone,
          channels,
        })
      })

      const data = await res.json()
      setResult(data)
    } catch (err) {
      setResult({ success: false, error: 'Failed to send test' })
    } finally {
      setSending(false)
    }
  }

  const toggleChannel = (channel: keyof typeof channels) => {
    setChannels(c => ({ ...c, [channel]: !c[channel] }))
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <h2 className="text-lg font-semibold text-white">Test Notification</h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          <div>
            <p className="text-sm text-slate-400 mb-1">Template</p>
            <p className="text-white font-medium">{template.name}</p>
            <p className="text-xs text-slate-500 font-mono">{template.notification_key}</p>
          </div>

          {/* Channels */}
          <div>
            <p className="text-sm text-slate-400 mb-2">Channels to test</p>
            <div className="flex gap-2">
              <button
                onClick={() => toggleChannel('email')}
                disabled={!template.email_enabled}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
                  channels.email
                    ? 'bg-sky-500/20 border-sky-500 text-sky-400'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                } disabled:opacity-50`}
              >
                <Mail className="w-4 h-4" />
                Email
              </button>
              <button
                onClick={() => toggleChannel('sms')}
                disabled={!template.sms_enabled}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
                  channels.sms
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                } disabled:opacity-50`}
              >
                <MessageSquare className="w-4 h-4" />
                SMS
              </button>
              <button
                onClick={() => toggleChannel('inApp')}
                disabled={!template.in_app_enabled}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
                  channels.inApp
                    ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                } disabled:opacity-50`}
              >
                <Bell className="w-4 h-4" />
                In-App
              </button>
            </div>
          </div>

          {/* Test Recipients */}
          {channels.email && (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Test Email Address
              </label>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              />
            </div>
          )}

          {channels.sms && (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Test Phone Number
              </label>
              <input
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="+1 (555) 123-4567"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              />
            </div>
          )}

          {/* Result */}
          {result && (
            <div className={`p-3 rounded-lg ${result.success ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
              <p className={`font-medium ${result.success ? 'text-emerald-400' : 'text-red-400'}`}>
                {result.success ? 'Test sent successfully!' : 'Test failed'}
              </p>
              {result.error && (
                <p className="text-sm text-red-300 mt-1">{result.error}</p>
              )}
              {result.channels && (
                <div className="mt-2 text-sm">
                  {Object.entries(result.channels).map(([channel, status]: [string, any]) => (
                    <div key={channel} className="flex items-center gap-2">
                      <span className={status.sent ? 'text-emerald-400' : 'text-red-400'}>
                        {status.sent ? '✓' : '✗'}
                      </span>
                      <span className="text-slate-300 capitalize">{channel}</span>
                      {status.error && <span className="text-slate-500">- {status.error}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-4 border-t border-slate-700">
          <button
            onClick={onClose}
            className="px-4 py-2 text-slate-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSend}
            disabled={sending || (!channels.email && !channels.sms && !channels.inApp)}
            className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-lg transition-colors"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Sending...' : 'Send Test'}
          </button>
        </div>
      </div>
    </div>
  )
}
