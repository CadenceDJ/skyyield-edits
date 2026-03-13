'use client'

import { useState } from 'react'
import {
  FileText, Video, BookOpen, Shield, Wrench, Download,
  ExternalLink, ChevronRight, Search, Filter
} from 'lucide-react'

interface Material {
  id: string
  title: string
  description: string
  type: 'document' | 'video' | 'guide' | 'safety'
  url?: string
  downloadUrl?: string
  duration?: string
  fileSize?: string
}

interface MaterialsTabProps {
  partnerId?: string
  partnerType?: string
}

// Sample materials data - in production this would come from an API
const CONTRACTOR_MATERIALS: Material[] = [
  {
    id: '1',
    title: 'Device Installation Guide',
    description: 'Step-by-step instructions for installing SkyYield devices at venue locations.',
    type: 'guide',
    downloadUrl: '#',
    fileSize: '2.4 MB'
  },
  {
    id: '2',
    title: 'Safety Protocol Training',
    description: 'Required safety procedures for working at installation sites.',
    type: 'safety',
    downloadUrl: '#',
    fileSize: '1.8 MB'
  },
  {
    id: '3',
    title: 'Installation Video Tutorial',
    description: 'Watch our comprehensive video guide for device installation.',
    type: 'video',
    url: '#',
    duration: '15 min'
  },
  {
    id: '4',
    title: 'Troubleshooting Guide',
    description: 'Common issues and solutions for device installations.',
    type: 'document',
    downloadUrl: '#',
    fileSize: '890 KB'
  },
  {
    id: '5',
    title: 'Network Configuration',
    description: 'How to configure device network settings and connectivity.',
    type: 'guide',
    downloadUrl: '#',
    fileSize: '1.2 MB'
  },
  {
    id: '6',
    title: 'Site Survey Checklist',
    description: 'Pre-installation checklist for evaluating venue locations.',
    type: 'document',
    downloadUrl: '#',
    fileSize: '450 KB'
  },
  {
    id: '7',
    title: 'Equipment Handling Safety',
    description: 'Proper handling and care of installation equipment.',
    type: 'safety',
    downloadUrl: '#',
    fileSize: '1.1 MB'
  },
  {
    id: '8',
    title: 'Advanced Configuration Tutorial',
    description: 'Advanced device setup and optimization techniques.',
    type: 'video',
    url: '#',
    duration: '22 min'
  },
]

export default function MaterialsTab({ partnerId, partnerType }: MaterialsTabProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<string>('all')

  const getTypeIcon = (type: Material['type']) => {
    switch (type) {
      case 'video': return <Video className="w-5 h-5" />
      case 'guide': return <BookOpen className="w-5 h-5" />
      case 'safety': return <Shield className="w-5 h-5" />
      default: return <FileText className="w-5 h-5" />
    }
  }

  const getTypeColor = (type: Material['type']) => {
    switch (type) {
      case 'video': return 'bg-purple-500/20 text-purple-400'
      case 'guide': return 'bg-blue-500/20 text-blue-400'
      case 'safety': return 'bg-yellow-500/20 text-yellow-400'
      default: return 'bg-[#0EA5E9]/20 text-[#0EA5E9]'
    }
  }

  const filteredMaterials = CONTRACTOR_MATERIALS.filter(material => {
    const matchesSearch = material.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      material.description.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType = filterType === 'all' || material.type === filterType
    return matchesSearch && matchesType
  })

  const materialCounts = {
    all: CONTRACTOR_MATERIALS.length,
    document: CONTRACTOR_MATERIALS.filter(m => m.type === 'document').length,
    video: CONTRACTOR_MATERIALS.filter(m => m.type === 'video').length,
    guide: CONTRACTOR_MATERIALS.filter(m => m.type === 'guide').length,
    safety: CONTRACTOR_MATERIALS.filter(m => m.type === 'safety').length,
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-semibold text-white">Training Materials</h2>
        <p className="text-[#94A3B8] text-sm">Access installation guides, safety documents, and training videos</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-[#0EA5E9]/20 rounded-lg flex items-center justify-center">
              <FileText className="w-5 h-5 text-[#0EA5E9]" />
            </div>
            <span className="text-[#94A3B8] text-sm">Documents</span>
          </div>
          <div className="text-2xl font-bold text-white">{materialCounts.document}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center">
              <Video className="w-5 h-5 text-purple-400" />
            </div>
            <span className="text-[#94A3B8] text-sm">Videos</span>
          </div>
          <div className="text-2xl font-bold text-white">{materialCounts.video}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-[#94A3B8] text-sm">Guides</span>
          </div>
          <div className="text-2xl font-bold text-white">{materialCounts.guide}</div>
        </div>
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-lg flex items-center justify-center">
              <Shield className="w-5 h-5 text-yellow-400" />
            </div>
            <span className="text-[#94A3B8] text-sm">Safety</span>
          </div>
          <div className="text-2xl font-bold text-white">{materialCounts.safety}</div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search materials..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9]"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-[#64748B]" />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-[#0EA5E9]"
          >
            <option value="all">All Types ({materialCounts.all})</option>
            <option value="document">Documents ({materialCounts.document})</option>
            <option value="video">Videos ({materialCounts.video})</option>
            <option value="guide">Guides ({materialCounts.guide})</option>
            <option value="safety">Safety ({materialCounts.safety})</option>
          </select>
        </div>
      </div>

      {/* Materials List */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
        {filteredMaterials.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="w-12 h-12 text-[#2D3B5F] mx-auto mb-3" />
            <p className="text-[#94A3B8]">No materials found</p>
            <p className="text-[#64748B] text-sm mt-1">Try adjusting your search or filter</p>
          </div>
        ) : (
          <div className="divide-y divide-[#2D3B5F]">
            {filteredMaterials.map((material) => (
              <div
                key={material.id}
                className="p-4 hover:bg-[#0A0F2C]/50 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${getTypeColor(material.type)}`}>
                    {getTypeIcon(material.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-white font-medium">{material.title}</h3>
                    <p className="text-[#94A3B8] text-sm mt-1">{material.description}</p>
                    <div className="flex items-center gap-4 mt-2">
                      <span className={`px-2 py-0.5 rounded text-xs capitalize ${getTypeColor(material.type)}`}>
                        {material.type}
                      </span>
                      {material.duration && (
                        <span className="text-[#64748B] text-xs">{material.duration}</span>
                      )}
                      {material.fileSize && (
                        <span className="text-[#64748B] text-xs">{material.fileSize}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {material.type === 'video' ? (
                      <a
                        href={material.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-4 py-2 bg-purple-500/20 text-purple-400 rounded-lg hover:bg-purple-500/30 transition-colors text-sm"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Watch
                      </a>
                    ) : (
                      <a
                        href={material.downloadUrl}
                        download
                        className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg hover:bg-[#0EA5E9]/30 transition-colors text-sm"
                      >
                        <Download className="w-4 h-4" />
                        Download
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Note */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
        <div className="flex items-start gap-3">
          <Wrench className="w-5 h-5 text-[#0EA5E9] shrink-0 mt-0.5" />
          <div>
            <p className="text-white font-medium">Need Help?</p>
            <p className="text-[#94A3B8] text-sm mt-1">
              Contact support if you need additional training materials or have questions about installation procedures.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
