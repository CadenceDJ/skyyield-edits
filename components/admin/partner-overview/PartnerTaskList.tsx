'use client'

import { CheckCircle, Clock, AlertTriangle, FileText, Calendar, Phone, CreditCard } from 'lucide-react'

interface Task {
  id: string
  type: 'sign_doc' | 'attend_call' | 'follow_up' | 'setup_payment' | 'other'
  title: string
  description: string
  dueDate?: string
  priority: 'high' | 'medium' | 'low'
  status: 'pending' | 'overdue' | 'completed'
  relatedPartnerName?: string
}

interface PartnerTaskListProps {
  tasks: Task[]
  onTaskClick?: (task: Task) => void
}

const ICONS = { sign_doc: FileText, attend_call: Calendar, follow_up: Phone, setup_payment: CreditCard, other: Clock }
const PRIORITY_COLORS = { high: 'border-l-red-500 bg-red-500/5', medium: 'border-l-yellow-500 bg-yellow-500/5', low: 'border-l-blue-500 bg-blue-500/5' }
const STATUS_BADGES = { pending: { label: 'Pending', color: 'bg-yellow-500/20 text-yellow-400' }, overdue: { label: 'Overdue', color: 'bg-red-500/20 text-red-400' }, completed: { label: 'Done', color: 'bg-green-500/20 text-green-400' } }

export default function PartnerTaskList({ tasks, onTaskClick }: PartnerTaskListProps) {
  const pendingTasks = tasks.filter(t => t.status !== 'completed')
  const overdueCount = tasks.filter(t => t.status === 'overdue').length

  return (
    <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
      <div className="p-4 border-b border-[#2D3B5F] flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Action Items</h3>
          <p className="text-[#64748B] text-sm">{pendingTasks.length} pending{overdueCount > 0 && <span className="text-red-400"> • {overdueCount} overdue</span>}</p>
        </div>
        {overdueCount > 0 && (
          <div className="flex items-center gap-2 px-3 py-1 bg-red-500/20 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span className="text-red-400 text-sm font-medium">Action needed</span>
          </div>
        )}
      </div>

      {pendingTasks.length === 0 ? (
        <div className="p-8 text-center">
          <CheckCircle className="w-12 h-12 text-green-400 mx-auto mb-3" />
          <p className="text-white font-medium">All caught up!</p>
          <p className="text-[#64748B] text-sm">No pending tasks</p>
        </div>
      ) : (
        <div className="divide-y divide-[#2D3B5F]">
          {pendingTasks.slice(0, 5).map(task => {
            const Icon = ICONS[task.type] || Clock
            const statusBadge = STATUS_BADGES[task.status]
            return (
              <div key={task.id} onClick={() => onTaskClick?.(task)} className={`p-4 border-l-4 ${PRIORITY_COLORS[task.priority]} hover:bg-[#0A0F2C]/50 cursor-pointer transition-colors`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-[#0A0F2C] rounded-lg flex items-center justify-center mt-0.5">
                      <Icon className="w-4 h-4 text-[#64748B]" />
                    </div>
                    <div>
                      <p className="text-white font-medium">{task.title}</p>
                      <p className="text-[#64748B] text-sm">{task.description}</p>
                      {task.relatedPartnerName && <p className="text-[#0EA5E9] text-xs mt-1">Re: {task.relatedPartnerName}</p>}
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${statusBadge.color}`}>{statusBadge.label}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
