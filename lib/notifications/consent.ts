// lib/notifications/consent.ts

import { getSupabaseAdmin } from '@/lib/supabase/client'
import type { ConsentLogEntry } from './types'

interface ConsentContext {
  text?: string
  ip?: string
  userAgent?: string
  source?: string
  partnerId?: string
  partnerType?: string
}

export async function recordConsent(
  userId: string,
  type: 'sms' | 'marketing' | 'push' | 'email',
  granted: boolean,
  context: ConsentContext
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getSupabaseAdmin()

    const { data: prefs } = await supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .single()

    const consentField = type === 'marketing' ? 'marketing_consent' : `${type}_consent`
    const previousValue = prefs?.[consentField] ?? null

    await supabase.from('consent_log').insert({
      user_id: userId,
      partner_id: context.partnerId,
      partner_type: context.partnerType,
      consent_type: type,
      action: granted ? 'granted' : 'revoked',
      previous_value: previousValue,
      new_value: granted,
      consent_text: context.text,
      ip_address: context.ip,
      user_agent: context.userAgent,
      source: context.source
    })

    const updateData: Record<string, any> = { [consentField]: granted }
    if (granted) {
      updateData[`${consentField}_at`] = new Date().toISOString()
      if (context.ip) updateData[`${consentField}_ip`] = context.ip
    }

    if (prefs) {
      await supabase.from('notification_preferences').update(updateData).eq('user_id', userId)
    }

    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function checkConsent(userId: string, type: 'sms' | 'marketing' | 'push'): Promise<boolean> {
  try {
    const supabase = getSupabaseAdmin()
    const field = type === 'marketing' ? 'marketing_consent' : `${type}_consent`
    const { data } = await supabase
      .from('notification_preferences')
      .select(field)
      .eq('user_id', userId)
      .single()
    return (data as Record<string, any>)?.[field] === true
  } catch {
    return false
  }
}

export async function getConsentHistory(
  userId: string,
  options?: { type?: string; limit?: number }
): Promise<ConsentLogEntry[]> {
  try {
    const supabase = getSupabaseAdmin()
    let query = supabase
      .from('consent_log')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (options?.type) query = query.eq('consent_type', options.type)
    if (options?.limit) query = query.limit(options.limit)

    const { data } = await query
    return data || []
  } catch {
    return []
  }
}

export const SMS_CONSENT_TEXT = `By checking this box, you consent to receive SMS text messages from SkyYield regarding your account. Message frequency varies. Message and data rates may apply. Reply STOP to unsubscribe.`

export const MARKETING_CONSENT_TEXT = `By checking this box, you consent to receive marketing communications from SkyYield including promotional offers and newsletters.`
