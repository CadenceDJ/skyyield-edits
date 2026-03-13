// lib/notifications/resolveTemplateContent.ts
// Helper function that resolves the correct content for a given notification and partner type

interface ResolvedContent {
  email_subject: string
  email_body: string
  sms_body: string | null
  task_config: {
    creates_task: boolean
    task_title: string | null
    task_assignee: string
    task_completed_by: string
    task_completion_action: string | null
    task_severity: string
    task_due_days: number | null
  } | null
}

export function resolveTemplateContent(
  template: any,
  partnerType: string,
  variables: Record<string, string>
): ResolvedContent {
  // Get role-specific content or fall back to default
  const roleContent = template.role_content?.[partnerType] || {}
  const roleTask = template.role_tasks?.[partnerType] || {}

  // Resolve email subject
  let emailSubject = roleContent.email_subject || template.email_subject || ''

  // Resolve email body
  let emailBody = roleContent.email_body || template.email_body || ''

  // Resolve SMS body
  let smsBody = roleContent.sms_body || template.sms_body || null

  // Replace variables
  Object.entries(variables).forEach(([key, value]) => {
    const placeholder = `{{${key}}}`
    emailSubject = emailSubject.replace(new RegExp(placeholder, 'g'), value)
    emailBody = emailBody.replace(new RegExp(placeholder, 'g'), value)
    if (smsBody) {
      smsBody = smsBody.replace(new RegExp(placeholder, 'g'), value)
    }
  })

  // Resolve task config
  let taskConfig = null
  const shouldCreateTask = roleTask.creates_task ?? template.creates_task

  if (shouldCreateTask) {
    let taskTitle = roleTask.task_title || template.task_title || ''
    Object.entries(variables).forEach(([key, value]) => {
      taskTitle = taskTitle.replace(new RegExp(`{{${key}}}`, 'g'), value)
    })

    taskConfig = {
      creates_task: true,
      task_title: taskTitle,
      task_assignee: roleTask.task_assignee || 'admin',
      task_completed_by: roleTask.task_completed_by || 'admin',
      task_completion_action: roleTask.task_completion_action || null,
      task_severity: roleTask.task_severity || template.task_severity || 'normal',
      task_due_days: roleTask.task_due_days ?? template.task_due_days ?? 3
    }
  }

  return {
    email_subject: emailSubject,
    email_body: emailBody,
    sms_body: smsBody,
    task_config: taskConfig
  }
}
