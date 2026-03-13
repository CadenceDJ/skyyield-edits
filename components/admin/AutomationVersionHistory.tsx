'use client'

import { useState, useEffect } from 'react'
import { History, RotateCcw, ChevronDown, ChevronRight, ArrowRight } from 'lucide-react'

interface Version {
  id: string
  automation_id: string
  version_number: number
  name: string
  description: string
  workflow: string
  trigger_type: string
  trigger_config: any
  conditions: any[]
  actions: any[]
  is_active: boolean
  change_summary: string
  changes: Record<string, { old: any; new: any }>
  changed_at: string
}

interface Props {
  automationId: string
  currentVersion: number
  onRestore?: () => void
}

export default function AutomationVersionHistory({ automationId, currentVersion, onRestore }: Props) {
  const [versions, setVersions] = useState<Version[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedVersion, setExpandedVersion] = useState<number | null>(null)
  const [restoring, setRestoring] = useState(false)

  useEffect(() => {
    loadVersions()
  }, [automationId])

  const loadVersions = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/automations/${automationId}/versions`)
      const data = await res.json()
      setVersions(data.versions || [])
    } catch (err) {
      console.error('Failed to load versions:', err)
    } finally {
      setLoading(false)
    }
  }

  const restoreVersion = async (versionNumber: number) => {
    if (!confirm(`Restore to version ${versionNumber}? This will create a new version with the restored config.`)) return

    setRestoring(true)
    try {
      const res = await fetch(`/api/admin/automations/${automationId}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version_number: versionNumber }),
      })
      if (res.ok) {
        await loadVersions()
        onRestore?.()
      }
    } catch (err) {
      console.error('Failed to restore version:', err)
    } finally {
      setRestoring(false)
    }
  }

  const formatDate = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  if (loading) {
    return (
      <div className="text-center py-8 text-[#64748B]">
        <History className="w-6 h-6 mx-auto mb-2 animate-pulse" />
        <p>Loading version history...</p>
      </div>
    )
  }

  if (versions.length === 0) {
    return (
      <div className="text-center py-8 text-[#64748B]">
        <History className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p>No version history yet</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[#64748B]">
        Current version: <span className="text-white font-medium">v{currentVersion}</span>
        {' · '}{versions.length} total versions
      </p>

      {versions.map((version) => {
        const isExpanded = expandedVersion === version.version_number
        const isCurrent = version.version_number === currentVersion
        const changedFields = Object.keys(version.changes || {})

        return (
          <div
            key={version.id}
            className={`bg-[#1A1F3A] border rounded-lg overflow-hidden ${
              isCurrent ? 'border-[#0EA5E9]/50' : 'border-[#2D3B5F]'
            }`}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between p-3 cursor-pointer hover:bg-[#2D3B5F]/30"
              onClick={() => setExpandedVersion(isExpanded ? null : version.version_number)}
            >
              <div className="flex items-center gap-3">
                {isExpanded ? <ChevronDown className="w-4 h-4 text-[#64748B]" /> : <ChevronRight className="w-4 h-4 text-[#64748B]" />}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-white font-medium text-sm">v{version.version_number}</span>
                    {isCurrent && (
                      <span className="px-1.5 py-0.5 bg-[#0EA5E9]/20 text-[#0EA5E9] text-[10px] rounded">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {version.change_summary || 'No changes recorded'} · {formatDate(version.changed_at)}
                  </p>
                </div>
              </div>
              {!isCurrent && (
                <button
                  onClick={(e) => { e.stopPropagation(); restoreVersion(version.version_number) }}
                  disabled={restoring}
                  className="flex items-center gap-1 px-3 py-1.5 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-[#94A3B8] text-xs hover:text-white hover:border-[#0EA5E9] disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore
                </button>
              )}
            </div>

            {/* Expanded Details */}
            {isExpanded && changedFields.length > 0 && (
              <div className="border-t border-[#2D3B5F] p-3 space-y-2">
                <h4 className="text-xs font-medium text-[#64748B] uppercase">Changes</h4>
                {changedFields.map(field => {
                  const change = version.changes[field]
                  const oldVal = typeof change.old === 'object' ? JSON.stringify(change.old, null, 2) : String(change.old)
                  const newVal = typeof change.new === 'object' ? JSON.stringify(change.new, null, 2) : String(change.new)

                  return (
                    <div key={field} className="bg-[#0A0F2C] rounded p-2">
                      <p className="text-xs font-medium text-[#94A3B8] mb-1">{field}</p>
                      <div className="flex items-start gap-2 text-xs">
                        <pre className="flex-1 text-red-400/70 bg-red-500/5 p-1.5 rounded overflow-x-auto max-h-32">
                          {oldVal}
                        </pre>
                        <ArrowRight className="w-4 h-4 text-[#64748B] mt-1 flex-shrink-0" />
                        <pre className="flex-1 text-emerald-400/70 bg-emerald-500/5 p-1.5 rounded overflow-x-auto max-h-32">
                          {newVal}
                        </pre>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {isExpanded && changedFields.length === 0 && (
              <div className="border-t border-[#2D3B5F] p-3">
                <p className="text-xs text-[#64748B]">Initial version — no changes to display</p>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
