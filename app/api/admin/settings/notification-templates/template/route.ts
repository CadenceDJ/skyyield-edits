// API Route: Download Blank Notification Template CSV
// app/api/admin/settings/notification-templates/template/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const columns = [
      'notification_key', 'name', 'description', 'category', 'notification_type',
      'trigger_type', 'trigger_stage', 'trigger_action', 'trigger_integration',
      'email_enabled', 'sms_enabled', 'push_enabled', 'in_app_enabled', 'recipients',
      'email_subject', 'email_body', 'email_cta_text', 'email_cta_url',
      'sms_body', 'push_title', 'push_body', 'push_url',
      'in_app_title', 'in_app_body', 'in_app_action_url',
      'reminder_days', 'escalation_day', 'escalation_team_code',
      'auto_action_day', 'auto_action', 'blackout_hours',
      'creates_task', 'task_title', 'task_severity', 'task_due_days',
      'task_user_dismissable', 'task_dismiss_after_hours', 'task_auto_expire_days',
      'task_completion_type', 'is_active', 'is_system',
    ]

    const exampleRows = [
      {
        notification_key: 'LP_001',
        name: 'Application Received (Admin)',
        description: 'Admin notified when new LP application submitted',
        category: 'location_partner',
        notification_type: 'TRANS',
        trigger_type: 'action',
        trigger_action: 'form_submitted',
        in_app_enabled: 'true',
        recipients: 'admin',
        in_app_title: 'New Application Received',
        in_app_body: 'PARTNER_NAME from COMPANY_NAME submitted an application',
        in_app_action_url: '/portals/admin?tab=pipeline',
        creates_task: 'true',
        task_title: 'Review application from PARTNER_NAME',
        task_severity: 'normal',
        task_due_days: '2',
        task_auto_expire_days: '14',
        task_completion_type: 'action',
        is_active: 'true',
        is_system: 'false',
      },
      {
        notification_key: 'LP_002',
        name: 'Application Approved',
        description: 'Partner notified when application is approved',
        category: 'location_partner',
        notification_type: 'TRANS',
        trigger_type: 'stage_change',
        trigger_stage: 'application_approved',
        email_enabled: 'true',
        sms_enabled: 'true',
        push_enabled: 'true',
        recipients: 'partner',
        email_subject: 'Congratulations! Your SkyYield Application is Approved',
        email_body: 'Hi CONTACT_NAME, Your application has been approved. Schedule your discovery call.',
        email_cta_text: 'Schedule Discovery Call',
        email_cta_url: 'CALENDLY_LINK',
        sms_body: 'SkyYield: Your application is approved! Schedule your call.',
        push_title: 'Application Approved!',
        push_body: 'Your SkyYield application has been approved.',
        reminder_days: '3, 7',
        escalation_day: '14',
        escalation_team_code: 'SALES',
        is_active: 'true',
        is_system: 'false',
      },
    ]

    const instructions = [
      '# INSTRUCTIONS: Template for importing notification templates',
      '# notification_key: Required unique ID (e.g. LP_001)',
      '# name: Required display name',
      '# category: location_partner | referral_partner | channel_partner | contractor | system',
      '# Variables: Use PARTNER_NAME COMPANY_NAME EMAIL PHONE PORTAL_URL CALENDLY_LINK',
      '# Delete instruction rows before importing',
      '',
    ]

    const escapeCSV = (val: string) => {
      if (!val) return ''
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`
      }
      return val
    }

    const header = columns.join(',')
    const rows = exampleRows.map(row =>
      columns.map(col => escapeCSV((row as any)[col] || '')).join(',')
    )

    const csv = [...instructions, header, ...rows].join('\n')

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="notification_template_TEMPLATE.csv"',
      },
    })
  } catch (err: any) {
    console.error('Template download error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
