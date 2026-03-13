'use client'

import { useState, useEffect } from 'react'
import { Wrench, Calendar, MapPin, Clock, CheckCircle, DollarSign, Phone, Building2, ChevronRight } from 'lucide-react'

interface JobsTabProps {
  partnerId?: string
}

interface Job {
  id: string
  job_number: string
  job_type: string
  description: string
  status: string
  scheduled_date: string
  scheduled_time_start: string
  scheduled_time_end: string
  payment_amount: number
  payment_status: string
  venue?: {
    venue_name: string
    address_line_1: string
    city: string
    state: string
    site_contact_name: string
    site_contact_phone: string
  }
  location_partner?: {
    company_legal_name: string
  }
}

export default function JobsTab({ partnerId }: JobsTabProps) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [stats, setStats] = useState({
    upcoming: 0,
    inProgress: 0,
    completed: 0,
    totalEarnings: 0,
    pendingPayment: 0
  })
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'in_progress' | 'completed'>('all')
  const [selectedJob, setSelectedJob] = useState<Job | null>(null)

  useEffect(() => {
    loadJobs()
  }, [partnerId])

  const loadJobs = async () => {
    try {
      const url = partnerId
        ? `/api/portal/jobs?partnerId=${partnerId}`
        : '/api/portal/jobs'
      const res = await fetch(url)
      const data = await res.json()

      if (data.success) {
        setJobs(data.jobs || [])
        setStats(data.stats || stats)
      }
    } catch (err) {
      console.error('Failed to load jobs:', err)
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-500/20 text-green-400'
      case 'in_progress': return 'bg-blue-500/20 text-blue-400'
      case 'scheduled': return 'bg-purple-500/20 text-purple-400'
      case 'pending': return 'bg-yellow-500/20 text-yellow-400'
      case 'cancelled': return 'bg-red-500/20 text-red-400'
      default: return 'bg-gray-500/20 text-gray-400'
    }
  }

  const getJobTypeIcon = (type: string) => {
    switch (type) {
      case 'install': return <Wrench className="w-5 h-5 text-blue-400" />
      case 'maintenance': return <Wrench className="w-5 h-5 text-yellow-400" />
      case 'removal': return <Wrench className="w-5 h-5 text-red-400" />
      case 'repair': return <Wrench className="w-5 h-5 text-orange-400" />
      default: return <Wrench className="w-5 h-5 text-gray-400" />
    }
  }

  const filteredJobs = jobs.filter(job => {
    if (filter === 'all') return true
    return job.status === filter
  })

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="w-4 h-4 text-purple-400" />
            <span className="text-[#64748B] text-xs">Upcoming</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.upcoming}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-blue-400" />
            <span className="text-[#64748B] text-xs">In Progress</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.inProgress}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="w-4 h-4 text-green-400" />
            <span className="text-[#64748B] text-xs">Completed</span>
          </div>
          <div className="text-xl font-bold text-white">{loading ? '...' : stats.completed}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span className="text-[#64748B] text-xs">Total Earned</span>
          </div>
          <div className="text-xl font-bold text-white">${loading ? '...' : stats.totalEarnings.toLocaleString()}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-yellow-400" />
            <span className="text-[#64748B] text-xs">Pending Payment</span>
          </div>
          <div className="text-xl font-bold text-white">${loading ? '...' : stats.pendingPayment.toLocaleString()}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        {(['all', 'upcoming', 'in_progress', 'completed'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filter === f
                ? 'bg-[#0EA5E9] text-white'
                : 'bg-[#1A1F3A] text-[#94A3B8] hover:bg-[#2D3B5F]'
            }`}
          >
            {f.replace(/_/g, ' ').charAt(0).toUpperCase() + f.replace(/_/g, ' ').slice(1)}
          </button>
        ))}
      </div>

      {/* Jobs List */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#2D3B5F]">
          <h3 className="text-lg font-semibold text-white">Your Jobs</h3>
          <p className="text-[#64748B] text-sm">View and manage your job assignments</p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B]">Loading jobs...</div>
        ) : filteredJobs.length === 0 ? (
          <div className="p-8 text-center">
            <Wrench className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#64748B]">No jobs found</p>
            <p className="text-[#64748B] text-sm">Check back later for new assignments</p>
          </div>
        ) : (
          <div className="divide-y divide-[#2D3B5F]">
            {filteredJobs.map((job) => (
              <div
                key={job.id}
                className="p-4 hover:bg-[#0A0F2C]/50 transition-colors cursor-pointer"
                onClick={() => setSelectedJob(job)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-[#0A0F2C] rounded-lg flex items-center justify-center">
                      {getJobTypeIcon(job.job_type)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-white font-medium">{job.job_type?.replace(/_/g, ' ')}</p>
                        <span className="text-[#64748B] text-xs font-mono">{job.job_number}</span>
                      </div>
                      <p className="text-[#64748B] text-sm flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {job.venue?.venue_name || 'TBD'} • {job.venue?.city}, {job.venue?.state}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-white font-medium">
                        {job.scheduled_date ? new Date(job.scheduled_date).toLocaleDateString() : 'TBD'}
                      </p>
                      {job.scheduled_time_start && (
                        <p className="text-[#64748B] text-xs">
                          {job.scheduled_time_start} - {job.scheduled_time_end}
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="text-emerald-400 font-medium">${job.payment_amount || 0}</p>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(job.status)}`}>
                        {job.status?.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <ChevronRight className="w-5 h-5 text-[#64748B]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Job Detail Modal */}
      {selectedJob && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setSelectedJob(null)}>
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-[#2D3B5F]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">{selectedJob.job_type?.replace(/_/g, ' ')}</h3>
                  <p className="text-[#64748B] text-sm font-mono">{selectedJob.job_number}</p>
                </div>
                <span className={`px-3 py-1 rounded text-sm font-medium ${getStatusColor(selectedJob.status)}`}>
                  {selectedJob.status?.replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {selectedJob.venue && (
                <div className="p-4 bg-[#0A0F2C] rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-4 h-4 text-[#64748B]" />
                    <span className="text-[#64748B] text-sm">Location</span>
                  </div>
                  <p className="text-white font-medium">{selectedJob.venue.venue_name}</p>
                  <p className="text-[#94A3B8] text-sm">{selectedJob.venue.address_line_1}</p>
                  <p className="text-[#94A3B8] text-sm">{selectedJob.venue.city}, {selectedJob.venue.state}</p>

                  {selectedJob.venue.site_contact_name && (
                    <div className="mt-3 pt-3 border-t border-[#2D3B5F]">
                      <p className="text-[#64748B] text-xs">Site Contact</p>
                      <p className="text-white">{selectedJob.venue.site_contact_name}</p>
                      {selectedJob.venue.site_contact_phone && (
                        <a href={`tel:${selectedJob.venue.site_contact_phone}`} className="text-[#0EA5E9] text-sm flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {selectedJob.venue.site_contact_phone}
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-[#0A0F2C] rounded-lg">
                  <p className="text-[#64748B] text-xs">Scheduled Date</p>
                  <p className="text-white font-medium">
                    {selectedJob.scheduled_date ? new Date(selectedJob.scheduled_date).toLocaleDateString() : 'TBD'}
                  </p>
                  {selectedJob.scheduled_time_start && (
                    <p className="text-[#94A3B8] text-sm">{selectedJob.scheduled_time_start} - {selectedJob.scheduled_time_end}</p>
                  )}
                </div>
                <div className="p-4 bg-[#0A0F2C] rounded-lg">
                  <p className="text-[#64748B] text-xs">Payment</p>
                  <p className="text-emerald-400 font-medium text-lg">${selectedJob.payment_amount || 0}</p>
                  <p className="text-[#94A3B8] text-sm">{selectedJob.payment_status || 'Pending'}</p>
                </div>
              </div>

              {selectedJob.description && (
                <div className="p-4 bg-[#0A0F2C] rounded-lg">
                  <p className="text-[#64748B] text-xs mb-2">Description</p>
                  <p className="text-[#94A3B8] text-sm">{selectedJob.description}</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-[#2D3B5F]">
              <button
                onClick={() => setSelectedJob(null)}
                className="w-full px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
