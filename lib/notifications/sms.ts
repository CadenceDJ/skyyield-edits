// lib/notifications/sms.ts

import type { NotificationPreferences } from './types'

let twilioClient: any = null

function getTwilioClient() {
  if (!twilioClient && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    const twilio = require('twilio')
    twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  }
  return twilioClient
}

export async function sendSMS(
  to: string,
  body: string
): Promise<{ sent: boolean; messageSid?: string; error?: string; queued?: boolean }> {
  const client = getTwilioClient()

  if (!client) {
    return { sent: false, error: 'Twilio not configured' }
  }

  if (!to || !isValidPhoneNumber(to)) {
    return { sent: false, error: 'Invalid phone number' }
  }

  try {
    const message = await client.messages.create({
      body,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: formatPhoneNumber(to)
    })

    return { sent: true, messageSid: message.sid }
  } catch (err: any) {
    console.error('Twilio error:', err)
    return { sent: false, error: err.message }
  }
}

export function isValidPhoneNumber(phone: string): boolean {
  if (!phone) return false
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 10 && digits.length <= 15
}

export function formatPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) {
    return `+1${digits}`
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`
  }
  if (!digits.startsWith('+')) {
    return `+${digits}`
  }
  return phone
}

export function isInQuietHours(prefs: NotificationPreferences): boolean {
  if (!prefs.quiet_hours_enabled) return false

  try {
    const now = new Date()
    const tz = prefs.quiet_hours_timezone || 'America/New_York'
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })

    const [hours, minutes] = formatter.format(now).split(':').map(Number)
    const currentMinutes = hours * 60 + minutes

    const [startH, startM] = prefs.quiet_hours_start.split(':').map(Number)
    const [endH, endM] = prefs.quiet_hours_end.split(':').map(Number)
    const startMinutes = startH * 60 + startM
    const endMinutes = endH * 60 + endM

    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes < endMinutes
    } else {
      return currentMinutes >= startMinutes || currentMinutes < endMinutes
    }
  } catch {
    return false
  }
}

export function getQuietHoursEnd(prefs: NotificationPreferences): Date {
  const now = new Date()
  const [endH, endM] = prefs.quiet_hours_end.split(':').map(Number)

  const end = new Date(now)
  end.setHours(endH, endM, 0, 0)

  if (end <= now) {
    end.setDate(end.getDate() + 1)
  }

  return end
}
