'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  CheckCircle, Circle, Clock, AlertTriangle, Plus, Trash2,
  Loader2, Search, Filter, X, Calendar, ChevronDown
} from 'lucide-react'

interface Task {
  id: string
  title: string
  description?: string
  category?: string
  priority: 'low' | 'normal' | 'high' | 'urgent'
  status: 'pending' | 'in_progress' | 'completed'
  assigned_to?: string
  due_date?: string
  completed_at?: string
  created_at: string
}

interface TaskSummary {
  total: number
  pending: number
  in_progress: number
  completed: number
  overdue: number
}

interface TaskListProps {
  compact?: boolean
  limit?: number
  className?: string
}

export default function TaskList({ compact = false, limit = 50, className = '' }: TaskListProps) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [summary, setSummary] = useState<TaskSummary>({
    total: 0, pending: 0, in_progress: 0, completed: 0, overdue: 0
  })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [categoryFilter, setCategoryFilter] = useState<string>('')
  const [priorityFilter, setPriorityFilter] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Create form
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'normal' as Task['priority'],
    due_date: '',
    assigned_to: ''
  })
  const [users, setUsers] = useState<{id: string, full_name: string, email: string, role: string}[]>([])

  useEffect(() => {
    async function loadUsers() {
      try {
        const res = await fetch('/api/admin/users?limit=100')
        if (res.ok) {
          const data = await res.json()
          setUsers((data.users || []).map((u: any) => ({
            id: u.id,
            full_name: u.full_name || u.email || 'Unknown',
            email: u.email,
            role: u.user_type || u.role || ''
          })))
        }
      } catch (err) {
        console.error('Failed to load users for assignment:', err)
      }
    }
    loadUsers()
  }, [])

  const fetchTasks = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams()
      params.set('limit', limit.toString())
      if (statusFilter) params.set('status', statusFilter)
      if (categoryFilter) params.set('category', categoryFilter)
      if (priorityFilter) params.set('priority', priorityFilter)

      const res = await fetch(`/api/admin/tasks?${params}`)
      if (!res.ok) throw new Error('Failed to fetch tasks')

      const data = await res.json()
      let filteredTasks = data.tasks || []

      // Client-side search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        filteredTasks = filteredTasks.filter((t: Task) =>
          t.title.toLowerCase().includes(query) ||
          t.description?.toLowerCase().includes(query)
        )
      }

      setTasks(filteredTasks)
      setSummary(data.summary || { total: 0, pending: 0, in_progress: 0, completed: 0, overdue: 0 })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }, [limit, statusFilter, categoryFilter, priorityFilter, searchQuery])

  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  const toggleTaskComplete = async (task: Task) => {
    const newStatus = task.status === 'completed' ? 'pending' : 'completed'

    // Optimistic update
    setTasks(prev => prev.map(t =>
      t.id === task.id ? { ...t, status: newStatus } : t
    ))

    try {
      const res = await fetch('/api/admin/tasks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: task.id, status: newStatus })
      })

      if (!res.ok) throw new Error('Failed to update task')
      fetchTasks() // Refresh to get updated summary
    } catch (err) {
      // Revert on error
      setTasks(prev => prev.map(t =>
        t.id === task.id ? { ...t, status: task.status } : t
      ))
    }
  }

  const createTask = async () => {
    if (!newTask.title.trim()) return

    setIsSubmitting(true)
    try {
      const res = await fetch('/api/admin/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTask)
      })

      if (!res.ok) throw new Error('Failed to create task')

      setShowCreateModal(false)
      setNewTask({ title: '', description: '', category: '', priority: 'normal', due_date: '', assigned_to: '' })
      fetchTasks()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const deleteTask = async () => {
    if (!taskToDelete) return

    setIsSubmitting(true)
    try {
      const res = await fetch(`/api/admin/tasks?id=${taskToDelete.id}`, {
        method: 'DELETE'
      })

      if (!res.ok) throw new Error('Failed to delete task')

      setShowDeleteModal(false)
      setTaskToDelete(null)
      fetchTasks()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const isOverdue = (task: Task): boolean => {
    if (!task.due_date || task.status === 'completed') return false
    return new Date(task.due_date) < new Date()
  }

  const getPriorityBadge = (priority: Task['priority']) => {
    const styles: Record<string, string> = {
      low: 'bg-gray-500/20 text-gray-400',
      normal: 'bg-blue-500/20 text-blue-400',
      high: 'bg-orange-500/20 text-orange-400',
      urgent: 'bg-red-500/20 text-red-400'
    }
    return (
      <span className={`px-2 py-0.5 rounded text-xs font-medium ${styles[priority]}`}>
        {priority}
      </span>
    )
  }

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  // Compact mode - just the list
  if (compact) {
    return (
      <div className={`bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl ${className}`}>
        <div className="px-4 py-3 border-b border-[#2D3B5F] flex items-center justify-between">
          <h3 className="text-white font-semibold">Tasks</h3>
          <button
            onClick={() => setShowCreateModal(true)}
            className="p-1.5 text-[#0EA5E9] hover:bg-[#0EA5E9]/10 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-[#2D3B5F] max-h-80 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 text-[#0EA5E9] animate-spin" />
            </div>
          ) : tasks.length === 0 ? (
            <div className="py-8 text-center text-[#64748B]">No tasks</div>
          ) : (
            tasks.slice(0, 5).map(task => (
              <div
                key={task.id}
                className={`px-4 py-3 flex items-center gap-3 hover:bg-[#0A0F2C] transition-colors ${
                  isOverdue(task) ? 'bg-red-500/5' : ''
                }`}
              >
                <button
                  onClick={() => toggleTaskComplete(task)}
                  className="flex-shrink-0"
                >
                  {task.status === 'completed' ? (
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#64748B] hover:text-[#0EA5E9]" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm truncate ${
                    task.status === 'completed' ? 'text-[#64748B] line-through' : 'text-white'
                  }`}>
                    {task.title}
                  </p>
                </div>
                {isOverdue(task) && (
                  <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                )}
              </div>
            ))
          )}
        </div>

        {/* Create Modal */}
        {showCreateModal && (
          <CreateTaskModal
            newTask={newTask}
            setNewTask={setNewTask}
            onClose={() => setShowCreateModal(false)}
            onCreate={createTask}
            isSubmitting={isSubmitting}
            users={users}
          />
        )}
      </div>
    )
  }

  // Full mode
  return (
    <div className={`space-y-6 ${className}`}>
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <SummaryCard label="Total" value={summary.total} icon={<Circle className="w-5 h-5" />} color="text-white" />
        <SummaryCard label="Pending" value={summary.pending} icon={<Clock className="w-5 h-5" />} color="text-yellow-400" />
        <SummaryCard label="In Progress" value={summary.in_progress} icon={<Loader2 className="w-5 h-5" />} color="text-blue-400" />
        <SummaryCard label="Completed" value={summary.completed} icon={<CheckCircle className="w-5 h-5" />} color="text-green-400" />
        <SummaryCard label="Overdue" value={summary.overdue} icon={<AlertTriangle className="w-5 h-5" />} color="text-red-400" />
      </div>

      {/* Actions Bar */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
          />
        </div>

        {/* Filter Toggle */}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors ${
            showFilters ? 'bg-[#0EA5E9]/10 border-[#0EA5E9] text-[#0EA5E9]' : 'bg-[#1A1F3A] border-[#2D3B5F] text-[#94A3B8] hover:text-white'
          }`}
        >
          <Filter className="w-4 h-4" />
          Filters
        </button>

        {/* Create Button */}
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Task
        </button>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="flex flex-wrap gap-4 p-4 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="">All Priority</option>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          <input
            type="text"
            placeholder="Category..."
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
          />

          {(statusFilter || priorityFilter || categoryFilter) && (
            <button
              onClick={() => {
                setStatusFilter('')
                setPriorityFilter('')
                setCategoryFilter('')
              }}
              className="flex items-center gap-1 px-3 py-2 text-[#64748B] hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
              Clear
            </button>
          )}
        </div>
      )}

      {/* Task List */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
          </div>
        ) : error ? (
          <div className="py-12 text-center text-red-400">{error}</div>
        ) : tasks.length === 0 ? (
          <div className="py-12 text-center">
            <Circle className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No tasks found</p>
          </div>
        ) : (
          <div className="divide-y divide-[#2D3B5F]">
            {tasks.map(task => (
              <div
                key={task.id}
                className={`px-4 py-3 flex items-center gap-4 hover:bg-[#0A0F2C] transition-colors ${
                  isOverdue(task) ? 'bg-red-500/5 border-l-2 border-red-500' : ''
                }`}
              >
                <button
                  onClick={() => toggleTaskComplete(task)}
                  className="flex-shrink-0"
                >
                  {task.status === 'completed' ? (
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#64748B] hover:text-[#0EA5E9]" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`font-medium ${
                      task.status === 'completed' ? 'text-[#64748B] line-through' : 'text-white'
                    }`}>
                      {task.title}
                    </p>
                    {getPriorityBadge(task.priority)}
                    {task.assigned_to && (
                      <span className="text-xs text-[#64748B] bg-[#0A0F2C] px-2 py-1 rounded-full">
                        {users.find(u => u.id === task.assigned_to)?.full_name || 'Assigned'}
                      </span>
                    )}
                    {isOverdue(task) && (
                      <span className="flex items-center gap-1 text-xs text-red-400">
                        <AlertTriangle className="w-3 h-3" />
                        Overdue
                      </span>
                    )}
                  </div>
                  {task.description && (
                    <p className="text-sm text-[#64748B] truncate mt-0.5">{task.description}</p>
                  )}
                </div>

                {task.due_date && (
                  <div className={`flex items-center gap-1 text-sm ${
                    isOverdue(task) ? 'text-red-400' : 'text-[#64748B]'
                  }`}>
                    <Calendar className="w-4 h-4" />
                    {formatDate(task.due_date)}
                  </div>
                )}

                <select
                  value={task.assigned_to || ''}
                  onClick={(e) => e.stopPropagation()}
                  onChange={async (e) => {
                    e.stopPropagation()
                    const newAssignee = e.target.value
                    try {
                      const res = await fetch('/api/admin/tasks', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: task.id, assigned_to: newAssignee || null })
                      })
                      if (res.ok) fetchTasks()
                    } catch (err) {
                      console.error('Failed to reassign task:', err)
                    }
                  }}
                  className="px-2 py-1 bg-[#0A0F2C] border border-[#2D3B5F] rounded text-[#94A3B8] text-xs focus:outline-none focus:border-[#0EA5E9] max-w-[140px]"
                  title="Assign to"
                >
                  <option value="">Unassigned</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.full_name}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => {
                    setTaskToDelete(task)
                    setShowDeleteModal(true)
                  }}
                  className="p-1.5 text-[#64748B] hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <CreateTaskModal
          newTask={newTask}
          setNewTask={setNewTask}
          onClose={() => setShowCreateModal(false)}
          onCreate={createTask}
          isSubmitting={isSubmitting}
          users={users}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && taskToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6 max-w-sm w-full">
            <h3 className="text-lg font-semibold text-white mb-2">Delete Task</h3>
            <p className="text-[#94A3B8] mb-6">
              Are you sure you want to delete "{taskToDelete.title}"? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false)
                  setTaskToDelete(null)
                }}
                className="flex-1 px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={deleteTask}
                disabled={isSubmitting}
                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Summary Card Component
function SummaryCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  return (
    <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
      <div className="flex items-center justify-between">
        <span className="text-[#64748B] text-sm">{label}</span>
        <span className={color}>{icon}</span>
      </div>
      <p className="text-2xl font-bold text-white mt-1">{value}</p>
    </div>
  )
}

// Create Task Modal Component
function CreateTaskModal({
  newTask,
  setNewTask,
  onClose,
  onCreate,
  isSubmitting,
  users
}: {
  newTask: { title: string; description: string; category: string; priority: string; due_date: string; assigned_to: string }
  setNewTask: (task: any) => void
  onClose: () => void
  onCreate: () => void
  isSubmitting: boolean
  users: {id: string, full_name: string, email: string, role: string}[]
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6 max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">New Task</h3>
          <button onClick={onClose} className="text-[#64748B] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-[#94A3B8] mb-1">Title *</label>
            <input
              type="text"
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
              placeholder="Task title"
            />
          </div>

          <div>
            <label className="block text-sm text-[#94A3B8] mb-1">Description</label>
            <textarea
              value={newTask.description}
              onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9] resize-none"
              placeholder="Optional description"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-[#94A3B8] mb-1">Priority</label>
              <select
                value={newTask.priority}
                onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-[#94A3B8] mb-1">Due Date</label>
              <input
                type="date"
                value={newTask.due_date}
                onChange={(e) => setNewTask({ ...newTask, due_date: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-[#94A3B8] mb-1">Assign To</label>
            <select
              value={newTask.assigned_to}
              onChange={(e) => setNewTask({ ...newTask, assigned_to: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
            >
              <option value="">Unassigned</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.full_name}{user.role ? ` (${user.role.replace(/_/g, ' ')})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm text-[#94A3B8] mb-1">Category</label>
            <input
              type="text"
              value={newTask.category}
              onChange={(e) => setNewTask({ ...newTask, category: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
              placeholder="e.g., Sales, Support, Marketing"
            />
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onCreate}
            disabled={isSubmitting || !newTask.title.trim()}
            className="flex-1 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create Task'}
          </button>
        </div>
      </div>
    </div>
  )
}
