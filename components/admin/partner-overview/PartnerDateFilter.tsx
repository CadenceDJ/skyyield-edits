'use client'

import { useState } from 'react'
import { Calendar, ChevronDown } from 'lucide-react'

interface PartnerDateFilterProps {
  value: string
  onChange: (value: string) => void
}

const DATE_RANGES = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'ytd', label: 'Year to date' },
  { value: 'all', label: 'All time' },
]

export default function PartnerDateFilter({ value, onChange }: PartnerDateFilterProps) {
  const [isOpen, setIsOpen] = useState(false)
  const selected = DATE_RANGES.find(r => r.value === value) || DATE_RANGES[1]

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white hover:border-[#0EA5E9] transition-colors"
      >
        <Calendar className="w-4 h-4 text-[#64748B]" />
        <span>{selected.label}</span>
        <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-48 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg shadow-xl overflow-hidden">
          {DATE_RANGES.map(range => (
            <button
              key={range.value}
              onClick={() => { onChange(range.value); setIsOpen(false) }}
              className={`w-full px-4 py-2 text-left hover:bg-[#0A0F2C] transition-colors ${
                range.value === value ? 'bg-[#0EA5E9]/10 text-[#0EA5E9]' : 'text-white'
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
