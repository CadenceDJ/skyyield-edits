// lib/admin-audit.ts
// Centralized admin audit logging for tracking all admin actions

import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export interface AdminAuditParams {
  adminUserId: string
  adminEmail: string
  action: string
  entityType: string
  entityId: string
  entityName?: string
  description: string
  oldValues?: any
  newValues?: any
  metadata?: any
}

// Standard admin actions
export const ADMIN_ACTIONS = {
  // User management
  USER_CREATED: 'user_created',
  USER_INVITED: 'user_invited',
  USER_DELETED: 'user_deleted',
  USER_APPROVED: 'user_approved',
  USER_REJECTED: 'user_rejected',
  USER_ROLE_CHANGED: 'user_role_changed',
  USER_ADMIN_GRANTED: 'user_admin_granted',
  USER_ADMIN_REVOKED: 'user_admin_revoked',

  // Partner management
  PARTNER_CREATED: 'partner_created',
  PARTNER_UPDATED: 'partner_updated',
  PARTNER_DELETED: 'partner_deleted',
  PARTNER_STAGE_CHANGED: 'partner_stage_changed',
  PARTNER_APPROVED: 'partner_approved',
  PARTNER_REJECTED: 'partner_rejected',

  // Device management
  DEVICE_CREATED: 'device_created',
  DEVICE_UPDATED: 'device_updated',
  DEVICE_DELETED: 'device_deleted',
  DEVICE_ASSIGNED: 'device_assigned',
  DEVICE_UNASSIGNED: 'device_unassigned',

  // Venue management
  VENUE_CREATED: 'venue_created',
  VENUE_UPDATED: 'venue_updated',
  VENUE_DELETED: 'venue_deleted',

  // Commission management
  COMMISSION_RUN_CREATED: 'commission_run_created',
  COMMISSION_RUN_APPROVED: 'commission_run_approved',
  COMMISSION_RUN_REJECTED: 'commission_run_rejected',
  PAYOUT_INITIATED: 'payout_initiated',
  PAYOUT_COMPLETED: 'payout_completed',

  // Settings
  SETTINGS_UPDATED: 'settings_updated',
  NOTIFICATION_TEMPLATE_UPDATED: 'notification_template_updated',
  AUTOMATION_CREATED: 'automation_created',
  AUTOMATION_UPDATED: 'automation_updated',
  AUTOMATION_DELETED: 'automation_deleted',

  // Bulk operations
  BULK_IMPORT: 'bulk_import',
  BULK_UPDATE: 'bulk_update',
  BULK_DELETE: 'bulk_delete',
}

/**
 * Log an admin action to the activity_log table
 */
export async function logAdminAction(params: AdminAuditParams): Promise<void> {
  try {
    await supabase.from('activity_log').insert({
      entity_type: params.entityType,
      entity_id: params.entityId,
      entity_name: params.entityName || '',
      user_id: params.adminUserId,
      user_email: params.adminEmail,
      action: params.action,
      action_category: 'admin_audit',
      description: params.description,
      old_values: params.oldValues,
      new_values: params.newValues,
      metadata: params.metadata,
      created_at: new Date().toISOString(),
    })
  } catch (err) {
    console.error('[Admin Audit] Failed to log action:', err)
  }
}

/**
 * Get admin info for audit logging from clerk user ID
 */
export async function getAdminInfoForAudit(clerkUserId: string): Promise<{
  adminUserId: string
  adminEmail: string
} | null> {
  try {
    const { data: adminUser } = await supabase
      .from('users')
      .select('id, email')
      .eq('clerk_id', clerkUserId)
      .single()

    if (!adminUser) return null

    return {
      adminUserId: adminUser.id,
      adminEmail: adminUser.email,
    }
  } catch (err) {
    console.error('[Admin Audit] Failed to get admin info:', err)
    return null
  }
}

/**
 * Helper to format entity names for display
 */
export function formatEntityName(entity: any, type: string): string {
  switch (type) {
    case 'user':
    case 'employee':
    case 'contractor':
      return entity.full_name || `${entity.first_name || ''} ${entity.last_name || ''}`.trim() || entity.email || 'Unknown'
    case 'location_partner':
    case 'referral_partner':
    case 'channel_partner':
    case 'relationship_partner':
      return entity.contact_name || entity.company_name || entity.contact_email || 'Unknown'
    case 'device':
      return entity.serial_number || entity.model || entity.device_id || 'Unknown'
    case 'venue':
      return entity.name || entity.venue_name || 'Unknown'
    default:
      return entity.name || entity.id || 'Unknown'
  }
}
