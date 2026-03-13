// components/admin/FormFieldEditor.tsx
'use client'

import { useState, useEffect } from 'react'
import {
  GripVertical, ChevronDown, ChevronUp, Trash2, Plus,
  Settings, Eye, EyeOff, Database, List, ToggleLeft, Link2
} from 'lucide-react'

// Database columns available for each partner type
const DB_COLUMNS = {
  location_partner: [
    { value: 'contact_name', label: 'Contact Name' },
    { value: 'contact_first_name', label: 'First Name' },
    { value: 'contact_last_name', label: 'Last Name' },
    { value: 'contact_email', label: 'Email' },
    { value: 'contact_phone', label: 'Phone' },
    { value: 'contact_title', label: 'Title' },
    { value: 'company_name', label: 'Company Name' },
    { value: 'company_legal_name', label: 'Company Legal Name' },
    { value: 'company_type', label: 'Company Type' },
    { value: 'dba_name', label: 'DBA Name' },
    { value: 'ein', label: 'EIN' },
    { value: 'entity_type', label: 'Entity Type' },
    { value: 'address_line_1', label: 'Address' },
    { value: 'address_line_2', label: 'Address Line 2' },
    { value: 'city', label: 'City' },
    { value: 'state', label: 'State' },
    { value: 'zip', label: 'ZIP' },
    { value: 'country', label: 'Country' },
    { value: 'venue_type', label: 'Venue Type' },
    { value: 'square_footage', label: 'Square Footage' },
    { value: 'monthly_visitors', label: 'Monthly Visitors' },
    { value: 'existing_wifi', label: 'Has Existing WiFi' },
    { value: 'current_isp', label: 'Current ISP' },
    { value: 'current_bandwidth', label: 'Current Bandwidth' },
    { value: 'referral_source', label: 'How Did You Hear About Us' },
    { value: 'referred_by_code', label: 'Referral Code' },
    { value: 'linkedin_profile', label: 'LinkedIn Profile' },
    { value: 'notes', label: 'Notes' },
  ],
  referral_partner: [
    { value: 'contact_name', label: 'Contact Name' },
    { value: 'contact_first_name', label: 'First Name' },
    { value: 'contact_last_name', label: 'Last Name' },
    { value: 'contact_email', label: 'Email' },
    { value: 'contact_phone', label: 'Phone' },
    { value: 'contact_title', label: 'Title' },
    { value: 'company_name', label: 'Company Name' },
    { value: 'company_type', label: 'Company Type' },
    { value: 'entity_type', label: 'Entity Type' },
    { value: 'linkedin_profile', label: 'LinkedIn Profile' },
    { value: 'address_line_1', label: 'Address' },
    { value: 'address_line_2', label: 'Address Line 2' },
    { value: 'city', label: 'City' },
    { value: 'state', label: 'State' },
    { value: 'zip', label: 'ZIP' },
    { value: 'country', label: 'Country' },
    { value: 'network_description', label: 'Network Description' },
    { value: 'estimated_referrals', label: 'Estimated Monthly Referrals' },
    { value: 'referral_source', label: 'How Did You Hear About Us' },
    { value: 'referred_by_code', label: 'Referral Code' },
    { value: 'notes', label: 'Notes' },
  ],
  contractor: [
    { value: 'legal_name', label: 'Legal Name' },
    { value: 'first_name', label: 'First Name' },
    { value: 'last_name', label: 'Last Name' },
    { value: 'contact_email', label: 'Email' },
    { value: 'contact_phone', label: 'Phone' },
    { value: 'dba_name', label: 'DBA Name' },
    { value: 'company_name', label: 'Company Name' },
    { value: 'company_type', label: 'Company Type' },
    { value: 'ein', label: 'EIN' },
    { value: 'address_line_1', label: 'Address' },
    { value: 'address_line_2', label: 'Address Line 2' },
    { value: 'city', label: 'City' },
    { value: 'state', label: 'State' },
    { value: 'zip', label: 'ZIP' },
    { value: 'service_area', label: 'Service Area' },
    { value: 'skills', label: 'Skills / Certifications' },
    { value: 'experience_years', label: 'Years of Experience' },
    { value: 'insurance_coverage', label: 'Insurance Coverage' },
    { value: 'referral_source', label: 'How Did You Hear About Us' },
    { value: 'notes', label: 'Notes' },
  ],
  channel_partner: [
    { value: 'contact_name', label: 'Contact Name' },
    { value: 'first_name', label: 'First Name' },
    { value: 'last_name', label: 'Last Name' },
    { value: 'contact_email', label: 'Email' },
    { value: 'contact_phone', label: 'Phone' },
    { value: 'company_name', label: 'Company Name' },
    { value: 'address_line_1', label: 'Address' },
    { value: 'city', label: 'City' },
    { value: 'state', label: 'State' },
    { value: 'zip', label: 'ZIP' },
    { value: 'notes', label: 'Notes' },
  ],
  relationship_partner: [
    { value: 'contact_name', label: 'Contact Name' },
    { value: 'first_name', label: 'First Name' },
    { value: 'last_name', label: 'Last Name' },
    { value: 'contact_email', label: 'Email' },
    { value: 'contact_phone', label: 'Phone' },
    { value: 'company_name', label: 'Company Name' },
    { value: 'address_line_1', label: 'Address' },
    { value: 'city', label: 'City' },
    { value: 'state', label: 'State' },
    { value: 'zip', label: 'ZIP' },
    { value: 'notes', label: 'Notes' },
  ],
  employee: [
    { value: 'legal_name', label: 'Legal Name' },
    { value: 'preferred_name', label: 'Preferred Name' },
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone' },
    { value: 'date_of_birth', label: 'Date of Birth' },
    { value: 'address_street', label: 'Address' },
    { value: 'address_city', label: 'City' },
    { value: 'address_state', label: 'State' },
    { value: 'address_zip', label: 'ZIP' },
    { value: 'department', label: 'Department' },
    { value: 'job_title', label: 'Job Title' },
    { value: 'employment_type', label: 'Employment Type' },
    { value: 'start_date', label: 'Start Date' },
    { value: 'notes', label: 'Notes' },
  ],
  general: [
    { value: 'name', label: 'Name' },
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone' },
    { value: 'message', label: 'Message' },
    { value: 'notes', label: 'Notes' },
  ],
}

const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'textarea', label: 'Text Area' },
  { value: 'select', label: 'Dropdown' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'radio', label: 'Radio Buttons' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'url', label: 'URL' },
  { value: 'address', label: 'Address' },
  { value: 'currency', label: 'Currency' },
  { value: 'percentage', label: 'Percentage' },
  { value: 'file', label: 'File Upload' },
]

const VISIBILITY_OPTIONS = [
  { value: 'public_form', label: 'Public Form', description: 'Shows on the form users fill out' },
  { value: 'pipeline_review', label: 'Pipeline Review', description: 'Shows in Pipeline tab when reviewing' },
  { value: 'forms_review', label: 'Forms Review', description: 'Shows in Forms tab submission review' },
  { value: 'partner_details', label: 'Partner Details', description: 'Shows on partner detail page/modal' },
]

export interface FormField {
  id: string
  db_column: string        // Maps to database column
  label: string           // Display label
  type: string           // Field type
  required: boolean
  placeholder?: string
  help_text?: string

  // For dropdowns
  dropdown_source?: string  // Key from Settings > Dropdowns (e.g., 'us_states', 'lead_source')
  options?: string[]        // Static options if not using dropdown_source

  // Visibility - where this field appears
  visibility: {
    public_form: boolean
    pipeline_review: boolean
    forms_review: boolean
    partner_details: boolean
  }

  // Conditional logic
  conditional?: {
    field_id: string      // Show this field only if...
    operator: 'equals' | 'not_equals' | 'contains' | 'not_empty'
    value: string
  }

  // Display order
  order: number

  // Section grouping (optional)
  section?: string
}

interface Dropdown {
  id: string
  key: string
  name: string
  options: { value: string; label: string; isActive: boolean }[]
}

interface FormFieldEditorProps {
  fields: FormField[]
  formType: string  // location_partner, referral_partner, contractor, employee, general
  onChange: (fields: FormField[]) => void
}

export default function FormFieldEditor({ fields, formType, onChange }: FormFieldEditorProps) {
  const [dropdowns, setDropdowns] = useState<Dropdown[]>([])
  const [expandedField, setExpandedField] = useState<string | null>(null)
  const [loadingDropdowns, setLoadingDropdowns] = useState(true)

  useEffect(() => {
    fetchDropdowns()
  }, [])

  // Normalize fields to ensure they have the new structure
  const normalizeField = (field: any, index: number): FormField => ({
    id: field.id || `field_${index}`,
    db_column: field.db_column || field.id || '',  // Use id as db_column for old fields
    label: field.label || 'Untitled',
    type: field.type || 'text',
    required: field.required || false,
    placeholder: field.placeholder,
    help_text: field.help_text,
    dropdown_source: field.dropdown_source,
    options: field.options,
    visibility: field.visibility || {
      public_form: true,
      pipeline_review: true,
      forms_review: true,
      partner_details: true,
    },
    conditional: field.conditional,
    order: field.order ?? index,
    section: field.section,
  })

  const normalizedFields = fields.map(normalizeField)

  const fetchDropdowns = async () => {
    try {
      const res = await fetch('/api/settings/dropdowns')
      if (res.ok) {
        const data = await res.json()
        setDropdowns(data.dropdowns || [])
      }
    } catch (error) {
      console.error('Error fetching dropdowns:', error)
    } finally {
      setLoadingDropdowns(false)
    }
  }

  const dbColumns = DB_COLUMNS[formType as keyof typeof DB_COLUMNS] || DB_COLUMNS.general

  const addField = () => {
    const newField: FormField = {
      id: `field_${Date.now()}`,
      db_column: '',
      label: 'New Field',
      type: 'text',
      required: false,
      visibility: {
        public_form: true,
        pipeline_review: true,
        forms_review: true,
        partner_details: true,
      },
      order: normalizedFields.length,
    }
    onChange([...fields, newField])
    setExpandedField(newField.id)
  }

  const updateField = (id: string, updates: Partial<FormField>) => {
    onChange(fields.map(f => f.id === id ? { ...f, ...updates } : f))
  }

  const removeField = (id: string) => {
    onChange(fields.filter(f => f.id !== id))
    if (expandedField === id) setExpandedField(null)
  }

  const moveField = (index: number, direction: 'up' | 'down') => {
    const newFields = [...fields]
    const newIndex = direction === 'up' ? index - 1 : index + 1
    if (newIndex < 0 || newIndex >= newFields.length) return
    ;[newFields[index], newFields[newIndex]] = [newFields[newIndex], newFields[index]]
    // Update order values
    newFields.forEach((f, i) => f.order = i)
    onChange(newFields)
  }

  const duplicateField = (field: FormField) => {
    const newField: FormField = {
      ...field,
      id: `field_${Date.now()}`,
      label: `${field.label} (copy)`,
      order: fields.length,
    }
    onChange([...fields, newField])
    setExpandedField(newField.id)
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-white font-medium">Form Fields</h3>
          <p className="text-[#64748B] text-sm">{normalizedFields.length} fields configured</p>
        </div>
        <button
          onClick={addField}
          className="flex items-center gap-2 px-3 py-1.5 bg-[#0EA5E9]/20 text-[#0EA5E9] rounded-lg hover:bg-[#0EA5E9]/30 text-sm"
        >
          <Plus className="w-4 h-4" /> Add Field
        </button>
      </div>

      {/* Fields List */}
      <div className="space-y-2">
        {normalizedFields.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-[#2D3B5F] rounded-xl">
            <Database className="w-10 h-10 text-[#64748B] mx-auto mb-2 opacity-50" />
            <p className="text-[#64748B]">No fields yet. Click "Add Field" to start.</p>
          </div>
        ) : (
          normalizedFields
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map((field, index) => (
              <div
                key={field.id}
                className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg overflow-hidden"
              >
                {/* Field Header (always visible) */}
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer hover:bg-[#2D3B5F]/30"
                  onClick={() => setExpandedField(expandedField === field.id ? null : field.id)}
                >
                  {/* Drag Handle & Order Controls */}
                  <div className="flex flex-col gap-0.5">
                    <button
                      onClick={(e) => { e.stopPropagation(); moveField(index, 'up') }}
                      disabled={index === 0}
                      className="p-0.5 text-[#64748B] hover:text-white disabled:opacity-30"
                    >
                      <ChevronUp className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); moveField(index, 'down') }}
                      disabled={index === normalizedFields.length - 1}
                      className="p-0.5 text-[#64748B] hover:text-white disabled:opacity-30"
                    >
                      <ChevronDown className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Field Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-medium truncate">{field.label}</span>
                      {field.required && <span className="text-red-400 text-xs">*</span>}
                      <span className="px-1.5 py-0.5 bg-[#2D3B5F] text-[#94A3B8] text-xs rounded">{field.type}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#64748B]">
                      {field.db_column && (
                        <span className="flex items-center gap-1">
                          <Database className="w-3 h-3" /> {field.db_column}
                        </span>
                      )}
                      {field.dropdown_source && (
                        <span className="flex items-center gap-1">
                          <List className="w-3 h-3" /> {field.dropdown_source}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Visibility Icons */}
                  <div className="flex items-center gap-1">
                    {field.visibility?.public_form && <span title="Public Form"><Eye className="w-3 h-3 text-green-400" /></span>}
                    {field.visibility?.pipeline_review && <span title="Pipeline"><Eye className="w-3 h-3 text-blue-400" /></span>}
                    {field.visibility?.forms_review && <span title="Forms"><Eye className="w-3 h-3 text-purple-400" /></span>}
                    {field.visibility?.partner_details && <span title="Partner Details"><Eye className="w-3 h-3 text-cyan-400" /></span>}
                  </div>

                  {/* Actions */}
                  <button
                    onClick={(e) => { e.stopPropagation(); removeField(field.id) }}
                    className="p-1.5 text-red-400 hover:bg-red-500/10 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform ${expandedField === field.id ? 'rotate-180' : ''}`} />
                </div>

                {/* Expanded Field Editor */}
                {expandedField === field.id && (
                  <div className="border-t border-[#2D3B5F] p-4 space-y-4 bg-[#0F1629]">
                    {/* Row 1: Label & DB Column */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs text-[#94A3B8] mb-1 block">Field Label *</label>
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => updateField(field.id, { label: e.target.value })}
                          className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                          placeholder="e.g., Full Name"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-[#94A3B8] mb-1 block flex items-center gap-1">
                          <Database className="w-3 h-3" /> Database Column *
                        </label>
                        <select
                          value={field.db_column}
                          onChange={(e) => updateField(field.id, { db_column: e.target.value })}
                          className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                        >
                          <option value="">Select column...</option>
                          {dbColumns.map(col => (
                            <option key={col.value} value={col.value}>{col.label} ({col.value})</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Row 2: Type & Required */}
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs text-[#94A3B8] mb-1 block">Field Type</label>
                        <select
                          value={field.type}
                          onChange={(e) => updateField(field.id, { type: e.target.value })}
                          className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                        >
                          {FIELD_TYPES.map(type => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                          ))}
                        </select>
                      </div>

                      {/* Dropdown Source (only for select/radio) */}
                      {(field.type === 'select' || field.type === 'radio') && (
                        <div>
                          <label className="text-xs text-[#94A3B8] mb-1 block flex items-center gap-1">
                            <List className="w-3 h-3" /> Dropdown Source
                          </label>
                          <select
                            value={field.dropdown_source || ''}
                            onChange={(e) => updateField(field.id, {
                              dropdown_source: e.target.value || undefined,
                              options: e.target.value ? undefined : field.options
                            })}
                            className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                          >
                            <option value="">Custom options...</option>
                            {dropdowns.map(dd => (
                              <option key={dd.key} value={dd.key}>{dd.name}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="flex items-end">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(e) => updateField(field.id, { required: e.target.checked })}
                            className="w-4 h-4 rounded border-[#2D3B5F] bg-[#0A0F2C] text-[#0EA5E9] focus:ring-[#0EA5E9]"
                          />
                          <span className="text-sm text-[#94A3B8]">Required</span>
                        </label>
                      </div>
                    </div>

                    {/* Custom Options (if dropdown without source) */}
                    {(field.type === 'select' || field.type === 'radio') && !field.dropdown_source && (
                      <div>
                        <label className="text-xs text-[#94A3B8] mb-1 block">Custom Options (comma separated)</label>
                        <input
                          type="text"
                          value={field.options?.join(', ') || ''}
                          onChange={(e) => updateField(field.id, {
                            options: e.target.value.split(',').map(o => o.trim()).filter(Boolean)
                          })}
                          placeholder="Option 1, Option 2, Option 3"
                          className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                        />
                      </div>
                    )}

                    {/* Row 3: Placeholder & Help Text */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs text-[#94A3B8] mb-1 block">Placeholder</label>
                        <input
                          type="text"
                          value={field.placeholder || ''}
                          onChange={(e) => updateField(field.id, { placeholder: e.target.value })}
                          className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                          placeholder="e.g., Enter your full name"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-[#94A3B8] mb-1 block">Help Text</label>
                        <input
                          type="text"
                          value={field.help_text || ''}
                          onChange={(e) => updateField(field.id, { help_text: e.target.value })}
                          className="w-full px-3 py-2 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white text-sm focus:outline-none focus:border-[#0EA5E9]"
                          placeholder="Additional instructions for this field"
                        />
                      </div>
                    </div>

                    {/* Visibility Section */}
                    <div>
                      <label className="text-xs text-[#94A3B8] mb-2 block flex items-center gap-1">
                        <Eye className="w-3 h-3" /> Visibility - Where should this field appear?
                      </label>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {VISIBILITY_OPTIONS.map(opt => (
                          <label
                            key={opt.value}
                            className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border transition-colors ${
                              field.visibility[opt.value as keyof typeof field.visibility]
                                ? 'border-[#0EA5E9] bg-[#0EA5E9]/10'
                                : 'border-[#2D3B5F] hover:border-[#3D4B6F]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={field.visibility[opt.value as keyof typeof field.visibility]}
                              onChange={(e) => updateField(field.id, {
                                visibility: { ...field.visibility, [opt.value]: e.target.checked }
                              })}
                              className="w-4 h-4 rounded border-[#2D3B5F] bg-[#0A0F2C] text-[#0EA5E9] focus:ring-[#0EA5E9]"
                            />
                            <div>
                              <div className="text-white text-xs font-medium">{opt.label}</div>
                              <div className="text-[#64748B] text-[10px]">{opt.description}</div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Conditional Logic */}
                    <div>
                      <label className="text-xs text-[#94A3B8] mb-2 block flex items-center gap-1">
                        <Link2 className="w-3 h-3" /> Conditional Logic (Optional)
                      </label>
                      <div className="flex items-center gap-2 p-2 bg-[#0A0F2C] rounded-lg border border-[#2D3B5F]">
                        <span className="text-[#64748B] text-xs">Show this field only if</span>
                        <select
                          value={field.conditional?.field_id || ''}
                          onChange={(e) => updateField(field.id, {
                            conditional: e.target.value ? {
                              field_id: e.target.value,
                              operator: field.conditional?.operator || 'equals',
                              value: field.conditional?.value || ''
                            } : undefined
                          })}
                          className="px-2 py-1 bg-[#1A1F3A] border border-[#2D3B5F] rounded text-white text-xs focus:outline-none focus:border-[#0EA5E9]"
                        >
                          <option value="">No condition</option>
                          {normalizedFields.filter(f => f.id !== field.id).map(f => (
                            <option key={f.id} value={f.id}>{f.label}</option>
                          ))}
                        </select>

                        {field.conditional?.field_id && (
                          <>
                            <select
                              value={field.conditional.operator}
                              onChange={(e) => updateField(field.id, {
                                conditional: { ...field.conditional!, operator: e.target.value as any }
                              })}
                              className="px-2 py-1 bg-[#1A1F3A] border border-[#2D3B5F] rounded text-white text-xs focus:outline-none focus:border-[#0EA5E9]"
                            >
                              <option value="equals">equals</option>
                              <option value="not_equals">does not equal</option>
                              <option value="contains">contains</option>
                              <option value="not_empty">is not empty</option>
                            </select>

                            {field.conditional.operator !== 'not_empty' && (
                              <input
                                type="text"
                                value={field.conditional.value}
                                onChange={(e) => updateField(field.id, {
                                  conditional: { ...field.conditional!, value: e.target.value }
                                })}
                                placeholder="value"
                                className="flex-1 px-2 py-1 bg-[#1A1F3A] border border-[#2D3B5F] rounded text-white text-xs focus:outline-none focus:border-[#0EA5E9]"
                              />
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Duplicate Button */}
                    <div className="flex justify-end pt-2 border-t border-[#2D3B5F]">
                      <button
                        onClick={() => duplicateField(field)}
                        className="text-xs text-[#64748B] hover:text-white"
                      >
                        Duplicate Field
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
        )}
      </div>
    </div>
  )
}
