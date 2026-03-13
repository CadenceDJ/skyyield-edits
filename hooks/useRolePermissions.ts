// hooks/useRolePermissions.ts
// Hook to check role-based tab permissions

import { useState, useEffect, useCallback } from 'react'
import { useUser } from '@clerk/nextjs'

interface Permission {
  tab_key: string
  can_view: boolean
  can_edit: boolean
}

interface UseRolePermissionsOptions {
  roleOverride?: string  // For preview mode - use this role instead of fetching from API
}

interface UseRolePermissionsReturn {
  permissions: Permission[]
  loading: boolean
  userRole: string
  isSuperAdmin: boolean
  canView: (tabKey: string) => boolean
  canEdit: (tabKey: string) => boolean
  refetch: () => Promise<void>
}

export function useRolePermissions(options?: UseRolePermissionsOptions): UseRolePermissionsReturn {
  const { roleOverride } = options || {}
  const { user } = useUser()
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [userRole, setUserRole] = useState<string>(roleOverride || 'location_partner')
  const [loading, setLoading] = useState(true)

  // Fetch user's role from database via API (or use override)
  const fetchUserRole = useCallback(async (): Promise<string> => {
    // If roleOverride provided, use it immediately - NO API call
    if (roleOverride) {
      console.log('[useRolePermissions] Using roleOverride:', roleOverride)
      return roleOverride
    }

    // No user and no override - return default
    if (!user) {
      console.log('[useRolePermissions] No user, defaulting to location_partner')
      return 'location_partner'
    }

    // Only call API if no override provided
    try {
      console.log('[useRolePermissions] Fetching role from API...')
      const res = await fetch('/api/portal/user-roles')
      if (res.ok) {
        const data = await res.json()
        console.log('[useRolePermissions] API response:', data)

        // Priority 1: Use first role from user_roles array (explicit role assignment)
        if (data.user_roles?.length > 0) {
          const primaryRole = data.user_roles[0]
          console.log('[useRolePermissions] User role from DB:', primaryRole)
          return primaryRole
        }

        // Priority 2: Fall back to is_admin flag only if no explicit roles
        if (data.is_admin) {
          console.log('[useRolePermissions] User is admin (no explicit roles, is_admin=true)')
          return 'admin'
        }
      }
    } catch (err) {
      console.error('[useRolePermissions] Error fetching user role:', err)
    }

    // Fallback: Check Clerk metadata
    const metadata = user.publicMetadata as any
    if (metadata?.role) {
      console.log('[useRolePermissions] Role from Clerk metadata:', metadata.role)
      return metadata.role
    }

    console.log('[useRolePermissions] Defaulting to location_partner')
    return 'location_partner'
  }, [user, roleOverride])

  const fetchPermissions = useCallback(async () => {
    setLoading(true)

    try {
      // Get the user's role (from override or API)
      const role = await fetchUserRole()
      setUserRole(role)
      console.log('[useRolePermissions] Using role:', role, roleOverride ? '(from override)' : '(from API)')

      // Then fetch permissions for that role
      const res = await fetch(`/api/admin/settings/role-permissions?role=${role}`)
      const data = await res.json()
      console.log('[useRolePermissions] Permissions fetched:', data.permissions?.length || 0, 'permissions')
      console.log('[useRolePermissions] Permissions data:', data.permissions)
      setPermissions(data.permissions || [])
    } catch (err) {
      console.error('[useRolePermissions] Error fetching role permissions:', err)
      setPermissions([])
    } finally {
      setLoading(false)
    }
  }, [fetchUserRole])

  useEffect(() => {
    // Fetch permissions if we have a user OR if we have a roleOverride (preview mode)
    if (user || roleOverride) {
      fetchPermissions()
    }
  }, [user, roleOverride, fetchPermissions])

  // Check if user can view a tab
  const canView = useCallback((tabKey: string): boolean => {
    // Admins and super admins can always view everything
    if (userRole === 'admin' || userRole === 'super_admin') {
      return true
    }

    // Find permission for this tab
    const perm = permissions.find(p => p.tab_key === tabKey)

    // CRITICAL: Default to FALSE - tabs only show if explicitly enabled in Role Permissions
    // This is the ONLY control mechanism. Admin → Settings → Role Permissions controls everything.
    return perm?.can_view ?? false
  }, [permissions, userRole])

  // Check if user can edit a tab
  const canEdit = useCallback((tabKey: string): boolean => {
    // Admins and super admins can always edit everything
    if (userRole === 'admin' || userRole === 'super_admin') return true

    // Find permission for this tab
    const perm = permissions.find(p => p.tab_key === tabKey)

    // Default to false if no permission set (deny edit by default)
    return perm?.can_edit ?? false
  }, [permissions, userRole])

  return {
    permissions,
    loading,
    userRole,
    isSuperAdmin: userRole === 'super_admin',
    canView,
    canEdit,
    refetch: fetchPermissions,
  }
}

// Helper to get role display name
export function getRoleDisplayName(role: string): string {
  const roleNames: Record<string, string> = {
    super_admin: 'Super Admin (Owner)',
    admin: 'Admin',
    employee: 'Employee',
    location_partner: 'Location Partner',
    referral_partner: 'Referral Partner',
    channel_partner: 'Channel Partner',
    relationship_partner: 'Relationship Partner',
    contractor: 'Contractor',
    store_customer: 'Store Customer',
    calculator_subscriber: 'Calculator Subscriber',
  }
  return roleNames[role] || role
}

// List of all roles
export const ALL_ROLES = [
  'super_admin',
  'admin',
  'employee',
  'location_partner',
  'referral_partner',
  'channel_partner',
  'relationship_partner',
  'contractor',
  'store_customer',
  'calculator_subscriber',
] as const

export type Role = typeof ALL_ROLES[number]
