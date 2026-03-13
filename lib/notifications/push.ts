// lib/notifications/push.ts

import type { PushSubscriptionJSON } from './types'

let webpushClient: any = null

function getWebPushClient() {
  if (!webpushClient && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    const webpush = require('web-push')
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:admin@skyyield.io',
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    )
    webpushClient = webpush
  }
  return webpushClient
}

interface PushOptions {
  icon?: string
  badge?: string
  url?: string
  tag?: string
}

export async function sendPushNotification(
  subscription: PushSubscriptionJSON,
  title: string,
  body: string,
  options?: PushOptions
): Promise<{ sent: boolean; error?: string }> {
  const webpush = getWebPushClient()

  if (!webpush) {
    return { sent: false, error: 'Web Push not configured' }
  }

  if (!subscription?.endpoint) {
    return { sent: false, error: 'Invalid push subscription' }
  }

  try {
    const payload = JSON.stringify({
      title,
      body,
      icon: options?.icon || '/icon-192.png',
      badge: options?.badge || '/badge-72.png',
      url: options?.url || '/',
      tag: options?.tag,
      timestamp: Date.now()
    })

    await webpush.sendNotification(subscription, payload)
    return { sent: true }
  } catch (err: any) {
    if (err.statusCode === 410 || err.statusCode === 404) {
      return { sent: false, error: 'Subscription expired' }
    }
    return { sent: false, error: err.message }
  }
}

export function isValidPushSubscription(subscription: any): subscription is PushSubscriptionJSON {
  return (
    subscription &&
    typeof subscription.endpoint === 'string' &&
    subscription.endpoint.startsWith('https://') &&
    subscription.keys &&
    typeof subscription.keys.p256dh === 'string' &&
    typeof subscription.keys.auth === 'string'
  )
}

export function getVapidPublicKey(): string | null {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null
}
