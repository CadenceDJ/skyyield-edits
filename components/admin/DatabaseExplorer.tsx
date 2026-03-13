'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Database, Table, Users, MapPin, Wifi, DollarSign,
  FileText, Bell, Settings, ChevronDown, ChevronRight,
  Search, RefreshCw, Download, ArrowUp, ArrowDown,
  Check, X, Copy, Clock, Building, Handshake, UserCheck,
  FileSignature, CreditCard, Receipt, MessageSquare,
  Mail, ListTodo, ClipboardList, Shield, Key, Loader2
} from 'lucide-react'

interface TableConfig {
  name: string
  displayName: string
  icon: React.ElementType
  category: string
}

interface ColumnInfo {
  name: string
  type: string
}

const TABLE_CATEGORIES: Record<string, { label: string; icon: React.ElementType; tables: TableConfig[] }> = {
  partners: {
    label: 'Partners',
    icon: Handshake,
    tables: [
      { name: 'location_partners', displayName: 'Location Partners', icon: MapPin, category: 'partners' },
      { name: 'referral_partners', displayName: 'Referral Partners', icon: Users, category: 'partners' },
      { name: 'channel_partners', displayName: 'Channel Partners', icon: Building, category: 'partners' },
      { name: 'relationship_partners', displayName: 'Relationship Partners', icon: Handshake, category: 'partners' },
      { name: 'contractors', displayName: 'Contractors', icon: UserCheck, category: 'partners' },
      { name: 'partner_relationships', displayName: 'Partner Relationships', icon: Handshake, category: 'partners' },
    ]
  },
  venues: {
    label: 'Venues & Devices',
    icon: Wifi,
    tables: [
      { name: 'venues', displayName: 'Venues', icon: MapPin, category: 'venues' },
      { name: 'devices', displayName: 'Devices', icon: Wifi, category: 'venues' },
      { name: 'device_data_usage', displayName: 'Device Data Usage', icon: Database, category: 'venues' },
    ]
  },
  earnings: {
    label: 'Earnings',
    icon: DollarSign,
    tables: [
      { name: 'commissions', displayName: 'Commissions', icon: DollarSign, category: 'earnings' },
      { name: 'commission_runs', displayName: 'Commission Runs', icon: Receipt, category: 'earnings' },
      { name: 'payments', displayName: 'Payments', icon: CreditCard, category: 'earnings' },
      { name: 'payout_requests', displayName: 'Payout Requests', icon: CreditCard, category: 'earnings' },
    ]
  },
  forms: {
    label: 'Forms & Docs',
    icon: FileText,
    tables: [
      { name: 'agreements', displayName: 'Agreements', icon: FileSignature, category: 'forms' },
      { name: 'forms', displayName: 'Forms', icon: FileText, category: 'forms' },
      { name: 'form_submissions', displayName: 'Form Submissions', icon: ClipboardList, category: 'forms' },
      { name: 'documents', displayName: 'Documents', icon: FileText, category: 'forms' },
    ]
  },
  notifications: {
    label: 'Notifications',
    icon: Bell,
    tables: [
      { name: 'notification_templates', displayName: 'Notification Templates', icon: Mail, category: 'notifications' },
      { name: 'in_app_notifications', displayName: 'In-App Notifications', icon: Bell, category: 'notifications' },
      { name: 'notification_preferences', displayName: 'Notification Preferences', icon: Settings, category: 'notifications' },
      { name: 'sms_tracking', displayName: 'SMS Tracking', icon: MessageSquare, category: 'notifications' },
      { name: 'tasks', displayName: 'Tasks', icon: ListTodo, category: 'notifications' },
    ]
  },
  system: {
    label: 'System',
    icon: Settings,
    tables: [
      { name: 'users', displayName: 'Users', icon: Users, category: 'system' },
      { name: 'audit_log', displayName: 'Audit Log', icon: ClipboardList, category: 'system' },
      { name: 'consent_log', displayName: 'Consent Log', icon: Shield, category: 'system' },
      { name: 'api_keys', displayName: 'API Keys', icon: Key, category: 'system' },
      { name: 'system_settings', displayName: 'System Settings', icon: Settings, category: 'system' },
    ]
  },
}

export default function DatabaseExplorer() {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['partners']))
  const [selectedTable, setSelectedTable] = useState<string>('location_partners')
  const [tableCounts, setTableCounts] = useState<Record<string, number>>({})
  const [tableData, setTableData] = useState<any[]>([])
  const [columns, setColumns] = useState<ColumnInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingCounts, setLoadingCounts] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortColumn, setSortColumn] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [pageSize, setPageSize] = useState(25)
  const [currentPage, setCurrentPage] = useState(0)
  const [totalRows, setTotalRows] = useState(0)
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [copiedValue, setCopiedValue] = useState<string | null>(null)

  // Load table counts
  useEffect(() => {
    loadTableCounts()
  }, [])

  // Load table data when selection changes
  useEffect(() => {
    if (selectedTable) {
      loadTableData()
    }
  }, [selectedTable, sortColumn, sortDirection, pageSize, currentPage])

  // Auto refresh
  useEffect(() => {
    if (!autoRefresh) return
    const interval = setInterval(() => {
      loadTableData()
    }, 5000)
    return () => clearInterval(interval)
  }, [autoRefresh, selectedTable, sortColumn, sortDirection, pageSize, currentPage])

  const loadTableCounts = async () => {
    setLoadingCounts(true)
    try {
      const res = await fetch('/api/admin/database/counts')
      const data = await res.json()
      if (data.success) {
        setTableCounts(data.counts || {})
      }
    } catch (error) {
      console.error('Failed to load table counts:', error)
    } finally {
      setLoadingCounts(false)
    }
  }

  const loadTableData = useCallback(async () => {
    if (!selectedTable) return
    setLoading(true)
    try {
      const params = new URLSearchParams({
        table: selectedTable,
        limit: pageSize.toString(),
        offset: (currentPage * pageSize).toString(),
      })
      if (sortColumn) {
        params.set('sortBy', sortColumn)
        params.set('sortDir', sortDirection)
      }
      if (searchQuery) {
        params.set('search', searchQuery)
      }

      const res = await fetch(`/api/admin/database/table?${params}`)
      const data = await res.json()

      if (data.success) {
        setTableData(data.rows || [])
        setColumns(data.columns || [])
        setTotalRows(data.total || 0)
      }
    } catch (error) {
      console.error('Failed to load table data:', error)
    } finally {
      setLoading(false)
    }
  }, [selectedTable, sortColumn, sortDirection, pageSize, currentPage, searchQuery])

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentPage(0)
      loadTableData()
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const toggleCategory = (category: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev)
      if (next.has(category)) {
        next.delete(category)
      } else {
        next.add(category)
      }
      return next
    })
  }

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortColumn(column)
      setSortDirection('asc')
    }
    setCurrentPage(0)
  }

  const copyToClipboard = (value: string) => {
    navigator.clipboard.writeText(value)
    setCopiedValue(value)
    setTimeout(() => setCopiedValue(null), 2000)
  }

  const exportCSV = () => {
    if (tableData.length === 0) return

    const headers = columns.map(c => c.name).join(',')
    const rows = tableData.map(row =>
      columns.map(c => {
        const val = row[c.name]
        if (val === null || val === undefined) return ''
        if (typeof val === 'object') return JSON.stringify(val).replace(/"/g, '""')
        return String(val).includes(',') ? `"${val}"` : val
      }).join(',')
    )

    const csv = [headers, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${selectedTable}_export.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const formatCellValue = (value: any, columnName: string, columnType: string) => {
    if (value === null || value === undefined) {
      return <span className="text-[#64748B] italic">null</span>
    }

    // Boolean
    if (typeof value === 'boolean' || columnType === 'boolean') {
      return value ? (
        <Check className="w-4 h-4 text-green-400" />
      ) : (
        <X className="w-4 h-4 text-red-400" />
      )
    }

    // UUID
    if (typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
      const truncated = `${value.slice(0, 8)}...`
      return (
        <button
          onClick={() => copyToClipboard(value)}
          className="flex items-center gap-1 text-[#0EA5E9] hover:text-[#0EA5E9]/80 font-mono text-xs"
          title={value}
        >
          {truncated}
          {copiedValue === value ? (
            <Check className="w-3 h-3 text-green-400" />
          ) : (
            <Copy className="w-3 h-3 opacity-50" />
          )}
        </button>
      )
    }

    // Timestamp
    if (columnName.includes('_at') || columnName.includes('date') || columnType.includes('timestamp')) {
      try {
        const date = new Date(value)
        if (!isNaN(date.getTime())) {
          return (
            <span className="flex items-center gap-1 text-[#94A3B8]" title={value}>
              <Clock className="w-3 h-3" />
              {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )
        }
      } catch {
        // Not a valid date
      }
    }

    // JSON object or array
    if (typeof value === 'object') {
      const jsonStr = JSON.stringify(value)
      return (
        <button
          onClick={() => copyToClipboard(jsonStr)}
          className="flex items-center gap-1 text-purple-400 hover:text-purple-300 font-mono text-xs"
          title={jsonStr}
        >
          {Array.isArray(value) ? '[...]' : '{...}'}
          {copiedValue === jsonStr ? (
            <Check className="w-3 h-3 text-green-400" />
          ) : (
            <Copy className="w-3 h-3 opacity-50" />
          )}
        </button>
      )
    }

    // Email
    if (typeof value === 'string' && value.includes('@') && value.includes('.')) {
      return <span className="text-[#0EA5E9]">{value}</span>
    }

    // Long strings
    if (typeof value === 'string' && value.length > 50) {
      return (
        <span className="truncate max-w-xs block" title={value}>
          {value.slice(0, 50)}...
        </span>
      )
    }

    // Numbers with formatting
    if (typeof value === 'number') {
      if (columnName.includes('amount') || columnName.includes('price') || columnName.includes('rate')) {
        return <span className="text-green-400 font-mono">${value.toFixed(2)}</span>
      }
      return <span className="font-mono">{value.toLocaleString()}</span>
    }

    return String(value)
  }

  const getTableDisplayName = () => {
    for (const category of Object.values(TABLE_CATEGORIES)) {
      const table = category.tables.find(t => t.name === selectedTable)
      if (table) return table.displayName
    }
    return selectedTable
  }

  const totalPages = Math.ceil(totalRows / pageSize)

  return (
    <div className="flex h-[calc(100vh-200px)] bg-[#0A0F2C] rounded-xl border border-[#2D3B5F] overflow-hidden">
      {/* Sidebar */}
      <div className="w-72 border-r border-[#2D3B5F] overflow-y-auto">
        <div className="p-4 border-b border-[#2D3B5F]">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Database className="w-5 h-5 text-[#0EA5E9]" />
            Database Explorer
          </div>
        </div>

        <div className="p-2">
          {Object.entries(TABLE_CATEGORIES).map(([key, category]) => (
            <div key={key} className="mb-1">
              <button
                onClick={() => toggleCategory(key)}
                className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-[#1A1F3A] text-left"
              >
                <div className="flex items-center gap-2">
                  {expandedCategories.has(key) ? (
                    <ChevronDown className="w-4 h-4 text-[#64748B]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#64748B]" />
                  )}
                  <category.icon className="w-4 h-4 text-[#0EA5E9]" />
                  <span className="text-white text-sm font-medium">{category.label}</span>
                </div>
                <span className="text-xs text-[#64748B]">
                  {category.tables.length}
                </span>
              </button>

              {expandedCategories.has(key) && (
                <div className="ml-4 mt-1 space-y-0.5">
                  {category.tables.map(table => (
                    <button
                      key={table.name}
                      onClick={() => {
                        setSelectedTable(table.name)
                        setCurrentPage(0)
                        setSortColumn(null)
                        setSearchQuery('')
                      }}
                      className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-sm transition-colors ${
                        selectedTable === table.name
                          ? 'bg-[#0EA5E9]/20 text-[#0EA5E9]'
                          : 'text-[#94A3B8] hover:bg-[#1A1F3A] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <table.icon className="w-4 h-4" />
                        <span>{table.displayName}</span>
                      </div>
                      {loadingCounts ? (
                        <div className="w-8 h-4 bg-[#2D3B5F] rounded animate-pulse" />
                      ) : (
                        <span className="px-1.5 py-0.5 bg-[#2D3B5F] rounded text-xs">
                          {(tableCounts[table.name] || 0).toLocaleString()}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-[#2D3B5F] flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Table className="w-5 h-5 text-[#0EA5E9]" />
              <span className="text-white font-medium">{getTableDisplayName()}</span>
              <span className="text-[#64748B] text-sm">
                ({totalRows.toLocaleString()} rows)
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm w-64"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Page Size */}
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setCurrentPage(0)
              }}
              className="px-2 py-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm"
            >
              <option value={10}>10 rows</option>
              <option value={25}>25 rows</option>
              <option value={50}>50 rows</option>
              <option value={100}>100 rows</option>
            </select>

            {/* Auto Refresh */}
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                autoRefresh
                  ? 'bg-green-500/20 text-green-400 border border-green-500/50'
                  : 'bg-[#1A1F3A] text-[#64748B] border border-[#2D3B5F] hover:text-white'
              }`}
            >
              <RefreshCw className={`w-4 h-4 ${autoRefresh ? 'animate-spin' : ''}`} />
              Auto
            </button>

            {/* Manual Refresh */}
            <button
              onClick={loadTableData}
              disabled={loading}
              className="p-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-[#64748B] hover:text-white transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {/* Export */}
            <button
              onClick={exportCSV}
              disabled={tableData.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0EA5E9] text-white rounded-lg text-sm hover:bg-[#0EA5E9]/80 transition-colors disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          {loading && tableData.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-[#1A1F3A] z-10">
                <tr>
                  {columns.map(column => (
                    <th
                      key={column.name}
                      onClick={() => handleSort(column.name)}
                      className="px-4 py-3 text-left text-[#94A3B8] font-medium cursor-pointer hover:text-white border-b border-[#2D3B5F] whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1">
                        {column.name}
                        {sortColumn === column.name && (
                          sortDirection === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-[#0EA5E9]" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-[#0EA5E9]" />
                          )
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableData.map((row, rowIndex) => (
                  <tr
                    key={rowIndex}
                    className="hover:bg-[#1A1F3A]/50 border-b border-[#2D3B5F]/50"
                  >
                    {columns.map(column => (
                      <td
                        key={column.name}
                        className="px-4 py-2 text-white whitespace-nowrap"
                      >
                        {formatCellValue(row[column.name], column.name, column.type)}
                      </td>
                    ))}
                  </tr>
                ))}
                {tableData.length === 0 && !loading && (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-12 text-center text-[#64748B]">
                      No data found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-[#2D3B5F] flex items-center justify-between">
            <div className="text-[#64748B] text-sm">
              Showing {currentPage * pageSize + 1} - {Math.min((currentPage + 1) * pageSize, totalRows)} of {totalRows.toLocaleString()}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(0)}
                disabled={currentPage === 0}
                className="px-3 py-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm disabled:opacity-50 hover:bg-[#2D3B5F] transition-colors"
              >
                First
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                disabled={currentPage === 0}
                className="px-3 py-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm disabled:opacity-50 hover:bg-[#2D3B5F] transition-colors"
              >
                Prev
              </button>
              <span className="px-3 py-1.5 text-white text-sm">
                Page {currentPage + 1} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1))}
                disabled={currentPage >= totalPages - 1}
                className="px-3 py-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm disabled:opacity-50 hover:bg-[#2D3B5F] transition-colors"
              >
                Next
              </button>
              <button
                onClick={() => setCurrentPage(totalPages - 1)}
                disabled={currentPage >= totalPages - 1}
                className="px-3 py-1.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white text-sm disabled:opacity-50 hover:bg-[#2D3B5F] transition-colors"
              >
                Last
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
