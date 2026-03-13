'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle, Loader2, AlertCircle, Save } from 'lucide-react'

interface FormField {
  id: string
  type: string
  label: string
  placeholder?: string
  required: boolean
  options?: string[]
  dropdown_source?: string
  dropdown_key?: string
}

interface Form {
  id: string
  name: string
  slug: string
  description?: string
  form_type?: string
  fields: FormField[]
  settings: {
    submitButtonText: string
    successMessage: string
    redirectUrl?: string
    status: string
  }
}

export default function PublicFormPage() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const slug = params.slug as string
  const partnerId = searchParams.get('partner')

  const [form, setForm] = useState<Form | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState<Record<string, any>>({})

  // Dropdown values from Settings
  const [dropdownValues, setDropdownValues] = useState<Record<string, string[]>>({})

  // Draft state
  const [savingDraft, setSavingDraft] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const formDataRef = useRef(formData)
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null)

  // Keep ref in sync with state
  useEffect(() => {
    formDataRef.current = formData
  }, [formData])

  useEffect(() => {
    fetchForm()
    loadDropdowns()
  }, [slug])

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

  // Load existing draft if partner ID is present
  useEffect(() => {
    if (form?.id && partnerId) {
      loadDraft()
    }
  }, [form?.id, partnerId])

  // Auto-save every 30 seconds if there are unsaved changes
  useEffect(() => {
    if (!form?.id || !partnerId || !hasUnsavedChanges) return

    autoSaveTimer.current = setTimeout(() => {
      saveDraft()
    }, 30000) // 30 seconds

    return () => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current)
      }
    }
  }, [hasUnsavedChanges, formData])

  // Save on page visibility change (tab switch, minimize)
  useEffect(() => {
    if (!form?.id || !partnerId) return

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && hasUnsavedChanges) {
        // Use sendBeacon for reliability when page is closing
        const data = JSON.stringify({
          form_id: form.id,
          partner_id: partnerId,
          data: formDataRef.current,
          is_draft: true,
        })
        navigator.sendBeacon('/api/forms/submissions', data)
      }
    }

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault()
        e.returnValue = ''
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [form?.id, partnerId, hasUnsavedChanges])

  const fetchForm = async () => {
    try {
      const res = await fetch(`/api/forms?slug=${slug}`)
      if (!res.ok) {
        setError('Form not found')
        return
      }
      const data = await res.json()

      if (data.form.settings.status !== 'active') {
        setError('This form is no longer accepting submissions')
        return
      }

      setForm(data.form)

      // Initialize form data with empty defaults
      const initialData: Record<string, any> = {}
      data.form.fields.forEach((field: FormField) => {
        if (field.type === 'checkbox' && !field.options) {
          initialData[field.id] = false
        } else {
          initialData[field.id] = ''
        }
      })

      // Pre-fill from partner record if partner param exists
      if (partnerId && data.form.form_type) {
        try {
          const prefillRes = await fetch(
            `/api/forms/prefill?partner_id=${partnerId}&form_type=${data.form.form_type}`
          )
          if (prefillRes.ok) {
            const { prefill, db_fields } = await prefillRes.json()
            if (prefill || db_fields) {
              // Only apply prefill values for fields that exist in this form
              for (const field of data.form.fields) {
                // Check mapped field IDs first, then fall back to raw DB column names
                const value = prefill?.[field.id] || db_fields?.[field.id] || ''
                if (value !== '') {
                  initialData[field.id] = value
                }
              }
            }
          }
        } catch (prefillErr) {
          console.error('Error fetching prefill data:', prefillErr)
        }
      }

      setFormData(initialData)
    } catch (err) {
      setError('Failed to load form')
    } finally {
      setLoading(false)
    }
  }

  const loadDraft = async () => {
    if (!form?.id || !partnerId) return
    try {
      const res = await fetch(`/api/forms/submissions?draft=true&form_id=${form.id}&partner_id=${partnerId}`)
      if (res.ok) {
        const data = await res.json()
        if (data.draft?.data) {
          setFormData(prev => ({ ...prev, ...data.draft.data }))
          setLastSaved(new Date(data.draft.draft_saved_at))
        }
      }
    } catch (error) {
      console.error('Error loading draft:', error)
    }
  }

  const saveDraft = useCallback(async () => {
    if (!form?.id || !partnerId || savingDraft) return

    setSavingDraft(true)
    try {
      const res = await fetch('/api/forms/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form_id: form.id,
          partner_id: partnerId,
          data: formDataRef.current,
          is_draft: true,
        })
      })

      if (res.ok) {
        setLastSaved(new Date())
        setHasUnsavedChanges(false)
      }
    } catch (error) {
      console.error('Error saving draft:', error)
    } finally {
      setSavingDraft(false)
    }
  }, [form?.id, partnerId, savingDraft])

  const handleChange = (fieldId: string, value: any) => {
    setFormData(prev => ({ ...prev, [fieldId]: value }))
    setHasUnsavedChanges(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return

    // Validate required fields
    for (const field of form.fields) {
      if (field.required && !formData[field.id]) {
        setError(`Please fill in: ${field.label}`)
        return
      }
    }

    setSubmitting(true)
    setError(null)

    try {
      const res = await fetch('/api/forms/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formId: form.id,
          formName: form.name,
          data: formData,
          partner_id: partnerId || undefined,
          is_draft: false,
        }),
      })

      if (!res.ok) {
        throw new Error('Submission failed')
      }

      setSubmitted(true)
      setHasUnsavedChanges(false)

      // Redirect if configured
      if (form.settings.redirectUrl) {
        setTimeout(() => {
          router.push(form.settings.redirectUrl!)
        }, 2000)
      }
    } catch (err) {
      setError('Failed to submit form. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const renderField = (field: FormField) => {
    const baseInputClass = "w-full px-4 py-3 bg-[#1E293B] border border-[#2D3B5F] rounded-lg text-white placeholder-[#64748B] focus:outline-none focus:border-[#0EA5E9] transition-colors"

    switch (field.type) {
      case 'text':
      case 'email':
      case 'phone':
      case 'number':
      case 'date':
        return (
          <input
            type={field.type === 'phone' ? 'tel' : field.type}
            value={formData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            placeholder={field.placeholder}
            className={baseInputClass}
            required={field.required}
          />
        )

      case 'address':
        return (
          <input
            type="text"
            value={formData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            placeholder={field.placeholder || 'Street address, City, State ZIP'}
            className={baseInputClass}
            required={field.required}
          />
        )

      case 'textarea':
        return (
          <textarea
            value={formData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            placeholder={field.placeholder}
            rows={4}
            className={`${baseInputClass} resize-none`}
            required={field.required}
          />
        )

      case 'select': {
        const selectOpts = getFieldOptions(field)
        return (
          <select
            value={formData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            className={baseInputClass}
            required={field.required}
          >
            <option value="">Select an option...</option>
            {selectOpts.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        )
      }

      case 'radio': {
        const radioOpts = getFieldOptions(field)
        return (
          <div className="space-y-2">
            {radioOpts.map(option => (
              <label key={option} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  name={field.id}
                  value={option}
                  checked={formData[field.id] === option}
                  onChange={(e) => handleChange(field.id, e.target.value)}
                  className="w-4 h-4 accent-[#0EA5E9]"
                  required={field.required}
                />
                <span className="text-white">{option}</span>
              </label>
            ))}
          </div>
        )
      }

      case 'checkbox':
        if (field.options) {
          // Multiple checkboxes
          return (
            <div className="space-y-2">
              {field.options.map(option => (
                <label key={option} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={(formData[field.id] || []).includes(option)}
                    onChange={(e) => {
                      const current = formData[field.id] || []
                      if (e.target.checked) {
                        handleChange(field.id, [...current, option])
                      } else {
                        handleChange(field.id, current.filter((v: string) => v !== option))
                      }
                    }}
                    className="w-4 h-4 accent-[#0EA5E9]"
                  />
                  <span className="text-white">{option}</span>
                </label>
              ))}
            </div>
          )
        }
        // Single checkbox (agreement/consent)
        return (
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={formData[field.id] || false}
              onChange={(e) => handleChange(field.id, e.target.checked)}
              className="w-4 h-4 mt-1 accent-[#0EA5E9]"
              required={field.required}
            />
            <span className="text-white text-sm">{field.label}</span>
          </label>
        )

      default:
        return (
          <input
            type="text"
            value={formData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            placeholder={field.placeholder}
            className={baseInputClass}
            required={field.required}
          />
        )
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0F2C] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
      </div>
    )
  }

  if (error && !form) {
    return (
      <div className="min-h-screen bg-[#0A0F2C] flex items-center justify-center p-4">
        <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-8 max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-white mb-2">Form Not Available</h1>
          <p className="text-[#94A3B8] mb-6">{error}</p>
          <Link
            href="/"
            className="inline-block px-6 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
          >
            Go to Homepage
          </Link>
        </div>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#0A0F2C] flex items-center justify-center p-4">
        <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-400" />
          </div>
          <h1 className="text-2xl font-semibold text-white mb-2">Submission Received!</h1>
          <p className="text-[#94A3B8] mb-6">{form?.settings.successMessage}</p>
          <Link
            href="/"
            className="inline-block px-6 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 transition-colors"
          >
            Back to Homepage
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0A0F2C] pt-24 pb-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">{form?.name}</h1>
          {form?.description && (
            <p className="text-[#94A3B8]">{form.description}</p>
          )}
        </div>

        {/* Form */}
        <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl p-6 md:p-8">
          {/* Draft save indicator */}
          {partnerId && (
            <div className="mb-4 flex items-center justify-between text-xs text-[#64748B]">
              <div className="flex items-center gap-2">
                {savingDraft ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : lastSaved ? (
                  <>
                    <Save className="w-3 h-3" />
                    <span>Last saved: {lastSaved.toLocaleTimeString()}</span>
                  </>
                ) : null}
              </div>
              {hasUnsavedChanges && !savingDraft && (
                <button
                  onClick={saveDraft}
                  className="text-[#0EA5E9] hover:underline"
                >
                  Save draft
                </button>
              )}
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {form?.fields.map(field => (
              <div key={field.id}>
                {field.type !== 'checkbox' || field.options ? (
                  <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                    {field.label}
                    {field.required && <span className="text-red-400 ml-1">*</span>}
                  </label>
                ) : null}
                {renderField(field)}
              </div>
            ))}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#0EA5E9] text-white font-semibold rounded-lg hover:bg-[#0EA5E9]/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Submitting...
                </>
              ) : (
                form?.settings.submitButtonText || 'Submit'
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="text-center mt-8 text-[#64748B] text-sm">
          Powered by <Link href="/" className="text-[#0EA5E9] hover:underline">SkyYield</Link>
        </div>
      </div>
    </div>
  )
}
