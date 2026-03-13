'use client'

import { RefObject } from 'react'
import { FolderPlus, Send, UserPlus, ChevronDown } from 'lucide-react'
import { DraggableTabsRef } from '@/components/portal/DraggableTabs'
import { PreviewPortalDropdown } from '@/components/admin/PreviewPortalDropdown'
import { PortalSwitcher } from '@/components/portal/PortalSwitcher'
import NotificationCenter from '@/components/portal/NotificationCenter'

interface PortalHeaderActionsProps {
  portalType: string
  draggableTabsRef?: RefObject<DraggableTabsRef | null>
  // Invite
  onInviteUser?: () => void
  showInviteUser?: boolean
  isPreviewMode?: boolean
  // Admin-only
  showPreviewPortal?: boolean
  showAddUser?: boolean
  onAddUser?: () => void
}

export function PortalHeaderActions({
  portalType,
  draggableTabsRef,
  onInviteUser,
  showInviteUser = true,
  isPreviewMode = false,
  showPreviewPortal = false,
  showAddUser = false,
  onAddUser,
}: PortalHeaderActionsProps) {
  return (
    <div className="flex items-center gap-2">
      {/* Portal Switcher */}
      <PortalSwitcher currentPortal={portalType} />

      {/* Create Folder — only if ref provided */}
      {draggableTabsRef && (
        <button
          onClick={() => draggableTabsRef.current?.openCreateFolder()}
          className="flex items-center gap-2 px-3 py-2 text-[#94A3B8] hover:text-white hover:bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg transition-colors"
          title="Create folder"
        >
          <FolderPlus className="w-4 h-4" />
        </button>
      )}

      {/* Preview Portal — admin only */}
      {showPreviewPortal && <PreviewPortalDropdown />}

      {/* Notification Center */}
      <NotificationCenter />

      {/* Invite/Users section */}
      {showAddUser ? (
        /* Admin: Users dropdown with Invite + Add User */
        <div className="relative group">
          <button className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors">
            <UserPlus className="w-4 h-4" />
            Users
            <ChevronDown className="w-4 h-4" />
          </button>
          <div className="absolute right-0 mt-1 w-48 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
            <button
              onClick={onInviteUser}
              className="w-full flex items-center gap-3 px-4 py-3 text-white hover:bg-[#0A0F2C] transition-colors rounded-t-lg"
            >
              <Send className="w-4 h-4 text-[#0EA5E9]" />
              <span className="text-sm">Invite User</span>
            </button>
            <button
              onClick={onAddUser}
              className="w-full flex items-center gap-3 px-4 py-3 text-white hover:bg-[#0A0F2C] transition-colors rounded-b-lg"
            >
              <UserPlus className="w-4 h-4 text-green-400" />
              <span className="text-sm">Add User</span>
            </button>
          </div>
        </div>
      ) : showInviteUser && !isPreviewMode && onInviteUser ? (
        /* Partner portals: Simple invite button */
        <button
          onClick={onInviteUser}
          className="p-2 text-[#94A3B8] hover:text-white border border-[#2D3B5F] rounded-lg transition-colors"
          title="Invite User"
        >
          <Send className="w-4 h-4" />
        </button>
      ) : null}
    </div>
  )
}
