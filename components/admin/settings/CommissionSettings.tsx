'use client'

import { useState, useEffect } from 'react'
import { Calculator, Calendar, Bell, DollarSign, Percent, Play, Save, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'

interface Settings {
  auto_calculate_enabled: boolean
  calculation_day: number
  skip_if_run_exists: boolean
  notify_admins_on_calculation: boolean
  notify_partners_on_approval: boolean
  notify_partners_on_payment: boolean
  require_approval: boolean
  auto_approve_under_amount: number
  default_location_rate: number
  default_referral_rate: number
  default_channel_rate: number
  default_relationship_rate: number
  minimum_payout_amount: number
  payout_fee_type: string
  last_calculation_at?: string
}

export default function CommissionSettings() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [calculating, setCalculating] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => { loadSettings() }, [])

  const loadSettings = async () => {
    try {
      const res = await fetch('/api/admin/settings/commission')
      const data = await res.json()
      if (data.success) setSettings(data.settings)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const saveSettings = async () => {
    if (!settings) return
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/settings/commission', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings)
      })
      const data = await res.json()
      if (data.success) {
        setSettings(data.settings)
        setMessage({ type: 'success', text: 'Settings saved!' })
      } else {
        setMessage({ type: 'error', text: data.error })
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  const runNow = async () => {
    setCalculating(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/settings/commission', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'calculate' })
      })
      const data = await res.json()
      setMessage({ type: data.success ? 'success' : 'error', text: data.message || data.error })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setCalculating(false)
    }
  }

  const update = (key: keyof Settings, value: any) => {
    if (settings) setSettings({ ...settings, [key]: value })
  }

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" /></div>
  if (!settings) return <div className="text-center py-12 text-[#94A3B8]">Failed to load settings</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Calculator className="w-6 h-6 text-[#0EA5E9]" /> Commission Settings
          </h2>
          <p className="text-[#64748B] text-sm mt-1">Configure automatic calculations and payout rules</p>
        </div>
        <div className="flex gap-3">
          <button onClick={runNow} disabled={calculating} className="flex items-center gap-2 px-4 py-2 bg-[#10F981]/10 border border-[#10F981]/30 text-[#10F981] rounded-lg hover:bg-[#10F981]/20 disabled:opacity-50">
            {calculating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Run Now
          </button>
          <button onClick={saveSettings} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
          </button>
        </div>
      </div>

      {message && (
        <div className={`flex items-center gap-2 p-3 rounded-lg ${message.type === 'success' ? 'bg-[#10F981]/10 text-[#10F981]' : 'bg-red-500/10 text-red-400'}`}>
          {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          {message.text}
        </div>
      )}

      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6 space-y-6">
        <h3 className="text-lg font-medium text-white">Schedule</h3>
        
        <div className="flex items-center justify-between p-4 bg-[#0A0F2C] rounded-lg">
          <div><div className="text-white font-medium">Auto-Calculate</div><div className="text-[#64748B] text-sm">Run monthly calculations automatically</div></div>
          <label className="relative inline-flex cursor-pointer">
            <input type="checkbox" checked={settings.auto_calculate_enabled} onChange={e => update('auto_calculate_enabled', e.target.checked)} className="sr-only peer" />
            <div className="w-11 h-6 bg-[#2D3B5F] rounded-full peer peer-checked:bg-[#0EA5E9] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full"></div>
          </label>
        </div>

        <div className="p-4 bg-[#0A0F2C] rounded-lg">
          <div className="text-white font-medium mb-2">Calculation Day</div>
          <div className="flex items-center gap-4">
            <input type="number" min="1" max="28" value={settings.calculation_day} onChange={e => update('calculation_day', parseInt(e.target.value) || 1)} className="w-24 px-3 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white" />
            <span className="text-[#94A3B8]">of each month</span>
          </div>
        </div>

        <h3 className="text-lg font-medium text-white pt-4">Default Rates</h3>
        <div className="grid grid-cols-2 gap-4">
          {[
            { key: 'default_location_rate', label: 'Location Partners' },
            { key: 'default_referral_rate', label: 'Referral Partners' },
            { key: 'default_channel_rate', label: 'Channel Partners' },
            { key: 'default_relationship_rate', label: 'Relationship Partners' }
          ].map(({ key, label }) => (
            <div key={key} className="p-4 bg-[#0A0F2C] rounded-lg">
              <div className="text-white font-medium mb-2">{label}</div>
              <div className="relative">
                <input type="number" min="0" max="100" step="0.5" value={(settings as any)[key]} onChange={e => update(key as keyof Settings, parseFloat(e.target.value) || 0)} className="w-full px-3 py-2 pr-8 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white" />
                <Percent className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
              </div>
            </div>
          ))}
        </div>

        <h3 className="text-lg font-medium text-white pt-4">Payout Rules</h3>
        <div className="p-4 bg-[#0A0F2C] rounded-lg">
          <div className="text-white font-medium mb-2">Minimum Payout</div>
          <div className="relative w-40">
            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <input type="number" min="0" step="5" value={settings.minimum_payout_amount} onChange={e => update('minimum_payout_amount', parseFloat(e.target.value) || 0)} className="w-full px-3 py-2 pl-8 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white" />
          </div>
        </div>
      </div>
    </div>
  )
}
