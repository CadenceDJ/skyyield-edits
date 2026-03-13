'use client'

import { useState, useEffect } from 'react'
import { Bell, BellOff, Loader2, CheckCircle, AlertTriangle, Smartphone } from 'lucide-react'

interface PushSubscriptionManagerProps {
  className?: string
}

export default function PushSubscriptionManager({ className = '' }: PushSubscriptionManagerProps) {
  const [isSupported, setIsSupported] = useState(false)
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)

  useEffect(() => {
    checkSupport()
  }, [])

  const checkSupport = async () => {
    setIsLoading(true)
    setError(null)

    try {
      // Check if iOS
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
      setIsIOS(ios)

      // Check if running as standalone PWA
      const standalone = window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true
      setIsStandalone(standalone)

      // Check browser support
      if (!('serviceWorker' in navigator)) {
        setIsSupported(false)
        setIsLoading(false)
        return
      }

      if (!('PushManager' in window)) {
        setIsSupported(false)
        setIsLoading(false)
        return
      }

      if (!('Notification' in window)) {
        setIsSupported(false)
        setIsLoading(false)
        return
      }

      setIsSupported(true)

      // Register service worker
      const reg = await navigator.serviceWorker.register('/sw.js')
      setRegistration(reg)

      // Check existing subscription
      const subscription = await reg.pushManager.getSubscription()
      setIsSubscribed(!!subscription)
    } catch (err: any) {
      console.error('Error checking push support:', err)
      setError(err.message)
      setIsSupported(false)
    } finally {
      setIsLoading(false)
    }
  }

  const subscribe = async () => {
    if (!registration) {
      setError('Service worker not registered')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      // Request notification permission
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setError('Notification permission denied')
        setIsLoading(false)
        return
      }

      // Get VAPID public key
      const vapidRes = await fetch('/api/push/vapid-key')
      if (!vapidRes.ok) {
        throw new Error('Failed to get VAPID key')
      }
      const { publicKey } = await vapidRes.json()

      // Convert VAPID key to Uint8Array
      const applicationServerKey = urlBase64ToUint8Array(publicKey)

      // Subscribe to push
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer
      })

      // Save to server
      const saveRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription.toJSON())
      })

      if (!saveRes.ok) {
        const data = await saveRes.json()
        throw new Error(data.error || 'Failed to save subscription')
      }

      setIsSubscribed(true)
    } catch (err: any) {
      console.error('Error subscribing to push:', err)
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  const unsubscribe = async () => {
    if (!registration) {
      setError('Service worker not registered')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        await subscription.unsubscribe()
      }

      // Remove from server
      const res = await fetch('/api/push/subscribe', {
        method: 'DELETE'
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to remove subscription')
      }

      setIsSubscribed(false)
    } catch (err: any) {
      console.error('Error unsubscribing from push:', err)
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  // Helper to convert base64 to Uint8Array
  const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/')
    const rawData = window.atob(base64)
    const outputArray = new Uint8Array(rawData.length)
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i)
    }
    return outputArray
  }

  // Loading state
  if (isLoading) {
    return (
      <div className={`bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4 ${className}`}>
        <div className="flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-[#0EA5E9] animate-spin" />
          <span className="text-[#94A3B8]">Checking notification support...</span>
        </div>
      </div>
    )
  }

  // iOS not in standalone mode
  if (isIOS && !isStandalone) {
    return (
      <div className={`bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4 ${className}`}>
        <div className="flex items-start gap-3">
          <Smartphone className="w-5 h-5 text-[#F59E0B] mt-0.5" />
          <div>
            <h4 className="text-white font-medium mb-1">Enable Push Notifications</h4>
            <p className="text-[#94A3B8] text-sm mb-3">
              To receive push notifications on iOS, add this app to your home screen:
            </p>
            <ol className="text-[#94A3B8] text-sm space-y-1 list-decimal list-inside">
              <li>Tap the Share button <span className="inline-block px-1">⬆️</span></li>
              <li>Scroll down and tap "Add to Home Screen"</li>
              <li>Open the app from your home screen</li>
            </ol>
          </div>
        </div>
      </div>
    )
  }

  // Not supported
  if (!isSupported) {
    return (
      <div className={`bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4 ${className}`}>
        <div className="flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-[#F59E0B]" />
          <span className="text-[#94A3B8]">Push notifications are not supported in this browser</span>
        </div>
      </div>
    )
  }

  return (
    <div className={`bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {isSubscribed ? (
            <>
              <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
                <Bell className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-white font-medium">Push Notifications</h4>
                  <span className="flex items-center gap-1 text-xs text-green-400">
                    <CheckCircle className="w-3 h-3" />
                    Enabled
                  </span>
                </div>
                <p className="text-[#94A3B8] text-sm">You'll receive real-time alerts</p>
              </div>
            </>
          ) : (
            <>
              <div className="w-10 h-10 bg-[#2D3B5F] rounded-full flex items-center justify-center">
                <BellOff className="w-5 h-5 text-[#64748B]" />
              </div>
              <div>
                <h4 className="text-white font-medium">Push Notifications</h4>
                <p className="text-[#94A3B8] text-sm">Enable to receive real-time alerts</p>
              </div>
            </>
          )}
        </div>

        <button
          onClick={isSubscribed ? unsubscribe : subscribe}
          disabled={isLoading}
          className={`px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
            isSubscribed
              ? 'bg-[#2D3B5F] text-[#94A3B8] hover:bg-[#3D4B6F]'
              : 'bg-[#0EA5E9] text-white hover:bg-[#0EA5E9]/80'
          }`}
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isSubscribed ? (
            'Disable'
          ) : (
            'Enable'
          )}
        </button>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 text-red-400 text-sm">
          <AlertTriangle className="w-4 h-4" />
          {error}
        </div>
      )}
    </div>
  )
}
