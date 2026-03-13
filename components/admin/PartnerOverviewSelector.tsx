'use client'

import { useState, useEffect } from 'react'
import { ChevronDown, Search, Building2, Users, Handshake, Wrench, UserCircle, TrendingUp } from 'lucide-react'

interface Partner {
  id: string
  partner_id: string
  name: string
  email: string
  pipeline_stage: string
}

interface PartnerOverviewSelectorProps {
  partnerType: 'location' | 'referral' | 'channel' | 'relationship' | 'contractor' | 'employee' | 'investor'
  selectedPartnerId: string | null
  onSelectPartner: (partnerId: string) => void
}

const PARTNER_CONFIG = {
  location: { label: 'Location Partner', icon: Building2, table: 'location_partners', nameField: 'company_legal_name' },
  referral: { label: 'Referral Partner', icon: Users, table: 'referral_partners', nameField: 'company_name' },
  channel: { label: 'Channel Partner', icon: Building2, table: 'channel_partners', nameField: 'company_name' },
  relationship: { label: 'Relationship Partner', icon: Handshake, table: 'relationship_partners', nameField: 'company_name' },
  contractor: { label: 'Contractor', icon: Wrench, table: 'contractors', nameField: 'company_name' },
  employee: { label: 'Employee', icon: UserCircle, table: 'employees', nameField: 'full_name' },
  investor: { label: 'Investor', icon: TrendingUp, table: 'investors', nameField: 'company_name' },
}

export default function PartnerOverviewSelector({ partnerType, selectedPartnerId, onSelectPartner }: PartnerOverviewSelectorProps) {
  const [partners, setPartners] = useState<Partner[]>([])
  const [loading, setLoading] = useState(true)
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  const config = PARTNER_CONFIG[partnerType]
  const Icon = config.icon

  useEffect(() => {
    loadPartners()
  }, [partnerType])

  const loadPartners = async () => {
    try {
      const res = await fetch(`/api/admin/partners?type=${partnerType}`)
      const data = await res.json()
      if (data.success) {
        setPartners(data.partners || [])
        // Auto-select first partner if none selected
        if (!selectedPartnerId && data.partners?.length > 0) {
          onSelectPartner(data.partners[0].id)
        }
      }
    } catch (err) {
      console.error('Failed to load partners:', err)
    } finally {
      setLoading(false)
    }
  }

  const selectedPartner = partners.find(p => p.id === selectedPartnerId)

  const filteredPartners = partners.filter(p =>
    p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.partner_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.email?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="mb-6">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-[#64748B]">
          <Icon className="w-5 h-5" />
          <span className="text-sm font-medium">Viewing:</span>
        </div>

        <div className="relative flex-1 max-w-md">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="w-full flex items-center justify-between px-4 py-2.5 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg text-white hover:border-[#0EA5E9] transition-colors"
          >
            <div className="flex items-center gap-3">
              {selectedPartner ? (
                <>
                  <span className="font-medium">{selectedPartner.name}</span>
                  <span className="text-[#64748B] text-sm">{selectedPartner.partner_id}</span>
                </>
              ) : (
                <span className="text-[#64748B]">Select a {config.label}...</span>
              )}
            </div>
            <ChevronDown className={`w-5 h-5 text-[#64748B] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>

          {isOpen && (
            <div className="absolute z-50 w-full mt-2 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg shadow-xl overflow-hidden">
              <div className="p-2 border-b border-[#2D3B5F]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                  <input
                    type="text"
                    placeholder="Search partners..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded text-white placeholder-[#64748B] text-sm focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto">
                {loading ? (
                  <div className="p-4 text-center text-[#64748B]">Loading...</div>
                ) : filteredPartners.length === 0 ? (
                  <div className="p-4 text-center text-[#64748B]">No partners found</div>
                ) : (
                  filteredPartners.map(partner => (
                    <button
                      key={partner.id}
                      onClick={() => {
                        onSelectPartner(partner.id)
                        setIsOpen(false)
                        setSearchTerm('')
                      }}
                      className={`w-full px-4 py-3 flex items-center justify-between hover:bg-[#0A0F2C] transition-colors ${
                        partner.id === selectedPartnerId ? 'bg-[#0EA5E9]/10 border-l-2 border-[#0EA5E9]' : ''
                      }`}
                    >
                      <div className="text-left">
                        <p className="text-white font-medium">{partner.name}</p>
                        <p className="text-[#64748B] text-xs">{partner.partner_id} • {partner.email}</p>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs ${
                        partner.pipeline_stage === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        {partner.pipeline_stage}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
