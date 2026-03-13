// lib/notifications/types.ts

export interface NotificationTemplate {
  id: string
  notification_key: string
  name: string
  description?: string
  category: string
  notification_type: string // 'TRANS', 'OPS', 'REM', 'MKT'
  partner_type?: string
  trigger_type: string
  trigger_stage?: string
  trigger_action?: string
  trigger_integration?: string
  email_enabled: boolean
  sms_enabled: boolean
  push_enabled: boolean
  in_app_enabled: boolean
  recipients: string[]
  admin_recipients?: string[] // ['all'], ['assigned'], ['team:ops'], or specific user IDs
  email_subject?: string
  email_body?: string
  email_cta_text?: string
  email_cta_url?: string
  email_cta_type?: string
  sms_body?: string
  push_title?: string
  push_body?: string
  push_icon?: string
  push_url?: string
  in_app_title?: string
  in_app_body?: string
  in_app_icon?: string
  in_app_action_url?: string
  reminder_days?: number[]
  escalation_day?: number
  escalation_team_code?: string
  auto_action_day?: number
  auto_action?: string
  auto_action_config?: Record<string, any>
  blackout_hours?: number
  // Task settings
  creates_task: boolean
  task_title?: string
  task_severity?: 'low' | 'normal' | 'high' | 'critical'
  task_due_days?: number
  task_user_dismissable?: boolean
  task_dismiss_after_hours?: number
  task_auto_expire_days?: number
  task_completion_type?: 'action' | 'auto_expire' | 'user_complete'
  task_completion_action?: string // Action that triggers auto-completion (e.g., 'document_signed', 'calendly_booked')
  task_assignee_type?: string
  // Task clearing
  clears_task_key?: string
  cleared_by_key?: string
  is_active: boolean
  is_system: boolean
  created_at: string
  updated_at: string
}

export interface NotificationPreferences {
  id: string
  user_id: string
  partner_id?: string
  partner_type?: string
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
  sms_consent_at?: string
  sms_consent_ip?: string
  sms_consent_text?: string
  marketing_consent: boolean
  marketing_consent_at?: string
  marketing_consent_ip?: string
  push_enabled: boolean
  push_subscription?: PushSubscriptionJSON
  push_enabled_at?: string
  quiet_hours_enabled: boolean
  quiet_hours_start: string
  quiet_hours_end: string
  quiet_hours_timezone: string
  created_at: string
  updated_at: string
}

export interface PushSubscriptionJSON {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

export interface SendNotificationOptions {
  skipChannels?: ('email' | 'sms' | 'push' | 'inApp')[]
  recipientUserId?: string
  isReminder?: boolean
  reminderNumber?: number
  skipTaskCreation?: boolean
}

export interface SendNotificationResult {
  success: boolean
  logId?: string
  taskId?: string
  error?: string
  channels: {
    email?: { sent: boolean; messageId?: string; error?: string }
    sms?: { sent: boolean; messageSid?: string; error?: string; queued?: boolean }
    push?: { sent: boolean; error?: string }
    inApp?: { sent: boolean; id?: string }
  }
}

export interface UserActivity {
  id: string
  user_id: string
  entity_type: string
  entity_id: string
  activity_type: string
  title: string
  description?: string
  notification_key?: string
  notification_log_id?: string
  status: 'pending' | 'in_progress' | 'completed' | 'dismissed' | 'expired' | 'admin_removed'
  priority: 'low' | 'normal' | 'high' | 'urgent'
  severity: 'low' | 'normal' | 'high' | 'critical'
  user_dismissable: boolean
  dismiss_after_hours?: number
  auto_expire_days?: number
  completion_type?: 'action' | 'auto_expire' | 'user_complete'
  completion_action?: string // Action that triggers auto-completion via webhook
  due_date?: string
  created_at: string
  started_at?: string
  completed_at?: string
  completed_how?: string
  completed_by?: string
  completion_note?: string
  time_to_complete_minutes?: number
  dismissed_at?: string
  dismissed_by?: string
  admin_removed: boolean
  admin_removed_at?: string
  admin_removed_by?: string
  admin_remove_note?: string
  show_on_dashboard: boolean
  is_archived: boolean
  // For follow-up queue
  referrer_id?: string // If this task is for someone's referral
}

export interface InAppNotification {
  id: string
  user_id: string
  title: string
  body: string
  icon: string
  action_url?: string
  notification_key?: string
  entity_type?: string
  entity_id?: string
  is_read: boolean
  read_at?: string
  is_archived: boolean
  archived_at?: string
  priority: 'low' | 'normal' | 'high' | 'urgent'
  created_at: string
}

export interface ConsentLogEntry {
  id: string
  user_id: string
  partner_id?: string
  partner_type?: string
  consent_type: 'sms' | 'marketing' | 'push' | 'email'
  action: 'granted' | 'revoked' | 'updated'
  previous_value?: boolean
  new_value: boolean
  consent_text?: string
  ip_address?: string
  user_agent?: string
  source?: string
  created_at: string
}

export interface EscalationTeam {
  id: string
  name: string
  code: string
  description?: string
  notification_email?: string
  notification_slack?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface TeamMember {
  id: string
  team_id: string
  user_id: string
  role: 'lead' | 'member'
  receive_escalations: boolean
  created_at: string
}
