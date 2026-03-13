import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Parse CSV value based on column type
function parseValue(value: string, column: string): any {
  if (value === '' || value === 'null' || value === 'NULL') {
    return null
  }

  // Boolean columns
  const booleanColumns = [
    'email_enabled', 'sms_enabled', 'push_enabled', 'in_app_enabled',
    'creates_task', 'task_user_dismissable', 'is_active', 'is_system'
  ]
  if (booleanColumns.includes(column)) {
    return value.toLowerCase() === 'true' || value === '1'
  }

  // Integer columns
  const integerColumns = [
    'escalation_day', 'auto_action_day', 'task_due_days',
    'task_dismiss_after_hours', 'task_auto_expire_days'
  ]
  if (integerColumns.includes(column)) {
    const num = parseInt(value, 10)
    return isNaN(num) ? null : num
  }

  // Array columns (JSON arrays)
  const arrayColumns = ['blackout_hours', 'reminder_days']
  if (arrayColumns.includes(column)) {
    try {
      // Try parsing as JSON first
      if (value.startsWith('[')) {
        return JSON.parse(value)
      }
      // Parse comma-separated values
      if (value.includes(',')) {
        return value.split(',').map(v => {
          const num = parseInt(v.trim(), 10)
          return isNaN(num) ? v.trim() : num
        })
      }
      // Single value
      const num = parseInt(value, 10)
      return isNaN(num) ? [value] : [num]
    } catch {
      return null
    }
  }

  return value
}

// Parse CSV with proper handling of quoted fields
function parseCSV(csvContent: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines: string[] = []
  let currentLine = ''
  let insideQuotes = false

  // Split by lines, respecting quoted newlines
  for (let i = 0; i < csvContent.length; i++) {
    const char = csvContent[i]

    if (char === '"') {
      insideQuotes = !insideQuotes
      currentLine += char
    } else if ((char === '\n' || char === '\r') && !insideQuotes) {
      if (currentLine.trim()) {
        lines.push(currentLine)
      }
      currentLine = ''
      // Skip \r\n
      if (char === '\r' && csvContent[i + 1] === '\n') {
        i++
      }
    } else {
      currentLine += char
    }
  }
  if (currentLine.trim()) {
    lines.push(currentLine)
  }

  // Filter out comment lines
  const dataLines = lines.filter(line => !line.startsWith('#'))

  if (dataLines.length === 0) {
    return { headers: [], rows: [] }
  }

  // Parse header row
  const headers = parseCSVRow(dataLines[0])

  // Parse data rows
  const rows = dataLines.slice(1).map(line => {
    const values = parseCSVRow(line)
    const row: Record<string, string> = {}
    headers.forEach((header, i) => {
      row[header] = values[i] || ''
    })
    return row
  })

  return { headers, rows }
}

// Parse a single CSV row
function parseCSVRow(row: string): string[] {
  const values: string[] = []
  let current = ''
  let insideQuotes = false

  for (let i = 0; i < row.length; i++) {
    const char = row[i]

    if (char === '"') {
      if (insideQuotes && row[i + 1] === '"') {
        // Escaped quote
        current += '"'
        i++
      } else {
        insideQuotes = !insideQuotes
      }
    } else if (char === ',' && !insideQuotes) {
      values.push(current)
      current = ''
    } else {
      current += char
    }
  }
  values.push(current)

  return values
}

// Generate notification key from name and category
function generateNotificationKey(name: string, category: string): string {
  const prefixes: Record<string, string> = {
    'location_partner': 'LP',
    'referral_partner': 'RP',
    'channel_partner': 'CP',
    'relationship_partner': 'REL',
    'contractor': 'CON',
    'employee': 'EMP',
    'system': 'SYS',
    'general': 'GEN',
  }
  const prefix = prefixes[category] || 'GEN'
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 30)
  return `${prefix}_${slug}`
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify admin role
    const { data: user } = await supabase
      .from('users')
      .select('is_admin, user_roles')
      .eq('clerk_id', userId)
      .single()

    if (!user?.is_admin && !user?.user_roles?.includes('admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Parse form data
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const mode = (formData.get('mode') as string) || 'upsert'

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
    }

    // Read file content
    const csvContent = await file.text()

    // Parse CSV
    const { headers, rows } = parseCSV(csvContent)

    if (rows.length === 0) {
      return NextResponse.json({ error: 'No data rows found in CSV' }, { status: 400 })
    }

    // Required columns
    const requiredColumns = ['name', 'category']
    const missingColumns = requiredColumns.filter(col => !headers.includes(col))
    if (missingColumns.length > 0) {
      return NextResponse.json({
        error: `Missing required columns: ${missingColumns.join(', ')}`
      }, { status: 400 })
    }

    // Get existing templates for upsert mode
    let existingTemplates: Record<string, any> = {}
    if (mode === 'upsert') {
      const { data: existing } = await supabase
        .from('notification_templates')
        .select('id, notification_key')

      if (existing) {
        existing.forEach(t => {
          existingTemplates[t.notification_key] = t.id
        })
      }
    }

    // Process rows
    const results = {
      total: rows.length,
      inserted: 0,
      updated: 0,
      skipped: 0,
      errors: [] as { row: number; error: string }[],
    }

    // Columns to import (excluding auto-generated ones)
    const importColumns = [
      'notification_key', 'name', 'description', 'category', 'notification_type',
      'trigger_type', 'trigger_stage', 'trigger_action', 'blackout_hours',
      'email_enabled', 'sms_enabled', 'push_enabled', 'in_app_enabled',
      'email_subject', 'email_body', 'email_cta_text', 'email_cta_url',
      'sms_body', 'push_title', 'push_body',
      'in_app_title', 'in_app_body', 'in_app_action_url',
      'reminder_days', 'escalation_day', 'escalation_team_code',
      'auto_action_day', 'auto_action',
      'creates_task', 'task_title', 'task_severity', 'task_due_days',
      'task_completion_type', 'task_user_dismissable',
      'task_dismiss_after_hours', 'task_auto_expire_days',
      'is_active', 'is_system',
    ]

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNum = i + 2 // Account for header row and 0-indexing

      try {
        // Build template object
        const template: Record<string, any> = {}

        importColumns.forEach(col => {
          if (headers.includes(col) && row[col] !== undefined) {
            template[col] = parseValue(row[col], col)
          }
        })

        // Validate required fields
        if (!template.name || !template.category) {
          results.errors.push({ row: rowNum, error: 'Missing name or category' })
          results.skipped++
          continue
        }

        // Generate notification_key if not provided
        if (!template.notification_key) {
          template.notification_key = generateNotificationKey(template.name, template.category)
        }

        // Set defaults for boolean fields if not specified
        if (template.email_enabled === undefined) template.email_enabled = true
        if (template.sms_enabled === undefined) template.sms_enabled = false
        if (template.push_enabled === undefined) template.push_enabled = false
        if (template.in_app_enabled === undefined) template.in_app_enabled = true
        if (template.is_active === undefined) template.is_active = true
        if (template.is_system === undefined) template.is_system = false

        // Check if exists
        const existingId = existingTemplates[template.notification_key]

        if (existingId && mode === 'upsert') {
          // Update existing
          template.updated_at = new Date().toISOString()
          delete template.notification_key // Don't update the key

          const { error } = await supabase
            .from('notification_templates')
            .update(template)
            .eq('id', existingId)

          if (error) {
            results.errors.push({ row: rowNum, error: error.message })
            results.skipped++
          } else {
            results.updated++
          }
        } else if (existingId && mode === 'insert') {
          // Skip existing in insert mode
          results.skipped++
        } else {
          // Insert new
          template.created_at = new Date().toISOString()
          template.updated_at = new Date().toISOString()

          const { error } = await supabase
            .from('notification_templates')
            .insert(template)

          if (error) {
            results.errors.push({ row: rowNum, error: error.message })
            results.skipped++
          } else {
            results.inserted++
            // Track for subsequent rows in same batch
            existingTemplates[template.notification_key] = true
          }
        }
      } catch (err: any) {
        results.errors.push({ row: rowNum, error: err.message || 'Unknown error' })
        results.skipped++
      }
    }

    return NextResponse.json({
      success: true,
      results
    })
  } catch (error) {
    console.error('Error in POST /api/admin/settings/notification-templates/import:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
