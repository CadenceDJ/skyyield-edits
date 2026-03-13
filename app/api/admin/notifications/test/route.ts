import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/client'
import { sendEmail } from '@/lib/notifications/email'
import { sendSMS } from '@/lib/notifications/sms'
import { createInAppNotification } from '@/lib/notifications/in-app'
import { processTemplate } from '@/lib/notifications/templates'
import { auth } from '@clerk/nextjs/server'

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = getSupabaseAdmin()
    const body = await request.json()
    const { templateId, notificationKey, testEmail, testPhone, channels } = body

    // Get template
    const { data: template, error: templateError } = await supabase
      .from('notification_templates')
      .select('*')
      .eq('id', templateId)
      .single()

    if (templateError || !template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    // Sample data for testing
    const testData = {
      contact_name: 'Test User',
      contact_first_name: 'Test',
      contact_email: testEmail || 'test@example.com',
      company_name: 'Test Company',
      portal_url: process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io',
      document_link: 'https://example.com/document',
      calendly_link: 'https://calendly.com/skyyield/test',
      support_email: 'support@skyyield.io',
    }

    const result: any = { success: true, channels: {} }

    // Send email
    if (channels.email && testEmail) {
      result.channels.email = await sendEmail(
        testEmail,
        processTemplate(template.email_subject || `[TEST] ${template.name}`, testData),
        processTemplate(template.email_body || 'This is a test notification.', testData),
        {
          ctaText: template.email_cta_text,
          ctaUrl: processTemplate(template.email_cta_url || '', testData)
        }
      )
    }

    // Send SMS
    if (channels.sms && testPhone) {
      result.channels.sms = await sendSMS(
        testPhone,
        processTemplate(template.sms_body || '[TEST] This is a test SMS from SkyYield.', testData)
      )
    }

    // Get current user's internal ID for in-app
    if (channels.inApp) {
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('clerk_id', userId)
        .single()

      if (user) {
        result.channels.inApp = await createInAppNotification(user.id, {
          title: processTemplate(template.in_app_title || `[TEST] ${template.name}`, testData),
          body: processTemplate(template.in_app_body || 'This is a test notification.', testData),
          notificationKey: notificationKey,
          priority: 'normal'
        })
      } else {
        result.channels.inApp = { sent: false, error: 'User not found' }
      }
    }

    // Check if any channel succeeded
    result.success = Object.values(result.channels).some((c: any) => c?.sent)

    return NextResponse.json(result)
  } catch (err: any) {
    console.error('Error sending test:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
