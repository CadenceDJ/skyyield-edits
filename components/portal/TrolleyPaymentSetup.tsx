'use client'

import { useState, useEffect, useCallback } from 'react'
import { CreditCard, CheckCircle2, AlertCircle, Loader2, Clock, Shield } from 'lucide-react'

interface Props {
  partnerId: string
  partnerType: 'location_partner' | 'referral_partner' | 'channel_partner' | 'relationship_partner' | 'contractor'
  isPreviewMode?: boolean
}

export default function TrolleyPaymentSetup({ partnerId, partnerType, isPreviewMode = false }: Props) {
  const [status, setStatus] = useState<'loading' | 'pending' | 'complete' | 'error'>('loading')
  const [widgetUrl, setWidgetUrl] = useState<string | null>(null)
  const [showWidget, setShowWidget] = useState(false)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    try {
      setStatus('loading')
      const res = await fetch(`/api/partners/trolley-widget?partnerId=${partnerId}&partnerType=${partnerType}`)
      const data = await res.json()
      if (data.success) {
        setStatus(data.status)
        setWidgetUrl(data.widgetUrl)
      } else {
        setStatus('error')
        setMessage(data.error)
      }
    } catch (err: any) {
      setStatus('error')
      setMessage(err.message)
    }
  }, [partnerId, partnerType])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (!e.origin.includes('trolley.com')) return
      if (e.data?.event === 'module.successful') load()
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [load])

  if (status === 'loading') return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" /></div>

  if (status === 'complete') {
    return (
      <div className="bg-[#10F981]/10 border border-[#10F981]/30 rounded-xl p-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-[#10F981]/20 rounded-lg flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-[#10F981]" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">Payment Setup Complete</h3>
            <p className="text-[#94A3B8] mt-1">Your payment method is configured and ready.</p>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6">
        <div className="flex items-center gap-4">
          <AlertCircle className="w-6 h-6 text-red-400" />
          <div>
            <h3 className="text-lg font-semibold text-white">Error</h3>
            <p className="text-[#94A3B8]">{message}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {!showWidget ? (
        <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-xl p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-[#F59E0B]/20 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-[#F59E0B]" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-white">Payment Setup Required</h3>
              <p className="text-[#94A3B8] mt-1">Complete your payment setup to receive commissions.</p>
              <ul className="mt-3 text-sm text-[#94A3B8] space-y-1">
                <li>1. Add bank account or PayPal</li>
                <li>2. Complete tax form (W-9 for US)</li>
              </ul>
            </div>
          </div>
          <button onClick={() => setShowWidget(true)} disabled={isPreviewMode} className="mt-4 w-full py-3 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 flex items-center justify-center gap-2 disabled:opacity-50">
            <CreditCard className="w-5 h-5" /> Set Up Payment Method
          </button>
        </div>
      ) : (
        <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F]">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-[#0EA5E9]" />
              <span className="text-white font-medium">Secure Payment Setup</span>
            </div>
            <button onClick={() => setShowWidget(false)} className="text-[#94A3B8] hover:text-white text-sm">Close</button>
          </div>
          {widgetUrl && <iframe src={widgetUrl} style={{ width: '100%', minHeight: '600px', border: 'none' }} />}
        </div>
      )}
    </div>
  )
}
