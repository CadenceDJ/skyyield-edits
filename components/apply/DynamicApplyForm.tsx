'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { CheckCircle, Loader2, AlertCircle } from 'lucide-react'
import Link from 'next/link'

interface FormField {
  id: string
  type: string
  label: string
  placeholder?: string
  required: boolean
  options?: string[]
  dropdown_source?: string
  dropdown_key?: string
  db_column?: string
  help_text?: string
  visibility?: {
    public_form?: boolean
  }
}

interface FormDef {
  id: string
  name: string
  slug: string
  description?: string
  fields: FormField[]
  settings: {
    submitButtonText?: string
    successMessage?: string
  }
}

interface DynamicApplyFormProps {
  partnerType: string
  submitUrl: string
  title: string
  subtitle?: string
}

export default function DynamicApplyForm({ partnerType, submitUrl, title, subtitle }: DynamicApplyFormProps) {
  const searchParams = useSearchParams()
  const refCode = searchParams.get('ref')

  const [form, setForm] = useState<FormDef | null>(null)
  const [loading, setLoading] = useState(true)
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dropdownValues, setDropdownValues] = useState<Record<string, string[]>>({})

  useEffect(() => {
    fetchForm()
    loadDropdowns()
  }, [partnerType])

  useEffect(() => {
    if (refCode && form) {
      fetchPrefill()
    }
  }, [refCode, form])

  const fetchForm = async () => {
    try {
      const res = await fetch(`/api/forms?form_type=${partnerType}&status=active`)
      if (!res.ok) throw new Error('Failed to load form')
      const data = await res.json()
      const forms = data.forms || []

      // Find the main application form (no pipeline_stage, or category=applications)
      const appForm = forms.find((f: any) =>
        !f.pipeline_stage &&
        (f.category === 'applications' || f.name?.toLowerCase().includes('application') || f.name?.toLowerCase().includes('sign-up'))
      ) || forms[0]

      if (!appForm) {
        setError('Application form not configured yet.')
        return
      }

      setForm(appForm)

      // Initialize form data using db_column as keys
      const initial: Record<string, any> = {}
      for (const field of appForm.fields) {
        if (field.visibility && field.visibility.public_form === false) continue
        const key = field.db_column || field.id
        initial[key] = field.type === 'checkbox' && !field.options ? false : ''
      }
      if (refCode) {
        initial.referred_by_code = refCode
        initial.referral_source = 'referral'
      }
      setFormData(initial)
    } catch (err) {
      setError('Failed to load form')
    } finally {
      setLoading(false)
    }
  }

  const fetchPrefill = async () => {
    if (!refCode) return
    try {
      const res = await fetch(`/api/pipeline/partners/prefill?ref=${refCode}`)
      if (!res.ok) return
      const result = await res.json()
      if (!result.found) return

      // Merge both camelCase data and snake_case db_fields for maximum field coverage
      // db_fields second so snake_case keys (matching form db_column keys) take precedence
      const prefill = { ...(result.data || {}), ...(result.db_fields || {}) }

      setFormData(prev => {
        const updated = { ...prev }
        for (const key of Object.keys(updated)) {
          if (prefill[key] && prefill[key] !== '') {
            updated[key] = prefill[key]
          }
        }
        return updated
      })
    } catch (err) {
      console.error('Prefill error:', err)
    }
  }

  const loadDropdowns = async () => {
    try {
      const res = await fetch('/api/pipeline/dropdowns')
      if (res.ok) {
        const data = await res.json()
        const vals: Record<string, string[]> = {}
        for (const dd of (data.dropdowns || [])) {
          if (dd.options) {
            vals[dd.key] = dd.options
              .filter((o: any) => o.isActive !== false)
              .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
              .map((o: any) => o.label || o.value)
          }
        }
        setDropdownValues(vals)
      }
    } catch (err) {
      console.error('Failed to load dropdowns:', err)
    }
  }

  const getFieldOptions = (field: FormField): string[] => {
    const source = field.dropdown_source || field.dropdown_key
    if (source && dropdownValues[source]) {
      return dropdownValues[source]
    }
    return field.options || []
  }

  const handleChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return

    // Validate required fields
    for (const field of form.fields) {
      if (field.visibility?.public_form === false) continue
      if (!field.required) continue
      const key = field.db_column || field.id
      const value = formData[key]
      if (value === null || value === undefined || value === '' ||
          (typeof value === 'string' && value.trim() === '')) {
        setError(`Please fill in: ${field.label}`)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }
    }

    setIsSubmitting(true)
    setError(null)

    try {
      const submitData = {
        ...formData,
        form_id: form.id,
        form_slug: form.slug,
        source: refCode ? 'referral' : 'website',
      }

      const response = await fetch(submitUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submitData),
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => null)
        throw new Error(errData?.error || 'Submission failed')
      }

      setSubmitted(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err: any) {
      setError(err.message || 'Failed to submit. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderField = (field: FormField) => {
    const key = field.db_column || field.id
    const baseClass = "w-full px-4 py-3 bg-[#1E293B] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9] transition-colors"

    switch (field.type) {
      case 'text': case 'email': case 'phone': case 'number': case 'date': case 'url':
        return (
          <input
            type={field.type === 'phone' ? 'tel' : field.type}
            value={formData[key] || ''}
            onChange={(e) => handleChange(key, e.target.value)}
            placeholder={field.placeholder}
            className={baseClass}
          />
        )
      case 'address':
        return (
          <input
            type="text"
            value={formData[key] || ''}
            onChange={(e) => handleChange(key, e.target.value)}
            placeholder={field.placeholder || 'Street address'}
            className={baseClass}
          />
        )
      case 'textarea':
        return (
          <textarea
            value={formData[key] || ''}
            onChange={(e) => handleChange(key, e.target.value)}
            placeholder={field.placeholder}
            rows={4}
            className={`${baseClass} resize-none`}
          />
        )
      case 'select': {
        const selectOpts = getFieldOptions(field)
        return (
          <select
            value={formData[key] || ''}
            onChange={(e) => handleChange(key, e.target.value)}
            className={baseClass}
          >
            <option value="">Select...</option>
            {selectOpts.map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        )
      }
      case 'radio': {
        const radioOpts = getFieldOptions(field)
        return (
          <div className="space-y-2">
            {radioOpts.map(opt => (
              <label key={opt} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  name={key}
                  value={opt}
                  checked={formData[key] === opt}
                  onChange={(e) => handleChange(key, e.target.value)}
                  className="w-4 h-4 accent-[#0EA5E9]"
                />
                <span className="text-white">{opt}</span>
              </label>
            ))}
          </div>
        )
      }
      case 'checkbox':
        if (field.options) {
          return (
            <div className="space-y-2">
              {field.options.map(opt => (
                <label key={opt} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={(formData[key] || []).includes(opt)}
                    onChange={(e) => {
                      const current = formData[key] || []
                      handleChange(key, e.target.checked
                        ? [...current, opt]
                        : current.filter((v: string) => v !== opt))
                    }}
                    className="w-4 h-4 accent-[#0EA5E9]"
                  />
                  <span className="text-white">{opt}</span>
                </label>
              ))}
            </div>
          )
        }
        return (
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={formData[key] || false}
              onChange={(e) => handleChange(key, e.target.checked)}
              className="w-4 h-4 mt-1 accent-[#0EA5E9]"
            />
            <span className="text-white text-sm">{field.label}</span>
          </label>
        )
      default:
        return (
          <input
            type="text"
            value={formData[key] || ''}
            onChange={(e) => handleChange(key, e.target.value)}
            placeholder={field.placeholder}
            className={baseClass}
          />
        )
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0F2C] pt-28 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
      </div>
    )
  }

  if (error && !form) {
    return (
      <div className="min-h-screen bg-[#0A0F2C] pt-28 flex items-center justify-center p-4">
        <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-8 max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-white mb-2">Form Not Available</h1>
          <p className="text-[#94A3B8]">{error}</p>
        </div>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#0A0F2C] pt-28 flex items-center justify-center p-4">
        <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-400" />
          </div>
          <h1 className="text-2xl font-semibold text-white mb-2">Application Received!</h1>
          <p className="text-[#94A3B8] mb-6">
            {form?.settings?.successMessage || "Thank you for your interest! We'll review your application and reach out within 2 business days."}
          </p>
          <Link href="/" className="inline-block px-6 py-3 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors">
            Back to Homepage
          </Link>
        </div>
      </div>
    )
  }

  const visibleFields = (form?.fields || []).filter(f =>
    !f.visibility || f.visibility.public_form !== false
  )

  return (
    <div className="min-h-screen bg-[#0A0F2C] pt-28 pb-12 px-4">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">{title}</h1>
          {subtitle && <p className="text-[#94A3B8]">{subtitle}</p>}
        </div>

        {/* Form */}
        <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-6 md:p-8">
          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {visibleFields.map(field => (
              <div key={field.id}>
                {field.type !== 'checkbox' || field.options ? (
                  <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                    {field.label}
                    {field.required && <span className="text-red-400 ml-1">*</span>}
                  </label>
                ) : null}
                {renderField(field)}
                {field.help_text && (
                  <p className="mt-1 text-xs text-[#64748B]">{field.help_text}</p>
                )}
              </div>
            ))}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-gradient-to-r from-[#0EA5E9] to-[#06B6D4] text-white font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Submitting...
                </>
              ) : (
                form?.settings?.submitButtonText || 'Submit Application'
              )}
            </button>
          </form>
        </div>

      </div>
    </div>
  )
}
