// components/admin/PipelineDetailModal.tsx
// Enhanced modal for Pipeline tab that shows fields based on form configuration
'use client'

import { useState, useEffect } from 'react'
import {
  X, User, Building2, Mail, Phone, MapPin, Calendar, ExternalLink,
  CheckCircle, XCircle, ChevronRight, ChevronLeft, Loader2, FileText,
  Clock, DollarSign, Globe, Briefcase, MessageSquare, Send, SkipForward,
  AlertCircle, Info, FileCheck, CalendarClock, Copy, Edit, GitBranch, Plus, Save, Eye
} from 'lucide-react'
import { toast } from 'sonner'

interface PipelineDetailModalProps {
  partner: any
  partnerType: 'location_partner' | 'referral_partner' | 'channel_partner' | 'relationship_partner' | 'contractor' | 'employee'
  onClose: () => void
  onUpdate: () => void
}

interface FormField {
  id: string
  db_column?: string
  label: string
  type: string
  required?: boolean
  visibility?: {
    public_form?: boolean
    pipeline_review?: boolean
    forms_review?: boolean
    partner_details?: boolean
  }
}

interface Form {
  id: string
  name: string
  form_type: string
  fields: FormField[]
}

// Pipeline stages per partner type
// Fallback stages (used while DB stages load)
const DEFAULT_STAGES: Record<string, { id: string; name: string }[]> = {
  location_partner: [
    { id: 'application', name: 'Application' },
    { id: 'initial_review', name: 'Initial Review' },
    { id: 'discovery_scheduled', name: 'Discovery' },
    { id: 'discovery_complete', name: 'Post-Call' },
    { id: 'venues_setup', name: 'Venues Setup' },
    { id: 'loi_sent', name: 'LOI Sent' },
    { id: 'loi_signed', name: 'LOI Signed' },
    { id: 'install_scheduled', name: 'Install' },
    { id: 'trial_active', name: 'Trial' },
    { id: 'trial_ending', name: 'Trial Ending' },
    { id: 'contract_decision', name: 'Contract Sent' },
    { id: 'active', name: 'Active' },
  ],
  referral_partner: [
    { id: 'application', name: 'Application' },
    { id: 'initial_review', name: 'Initial Review' },
    { id: 'discovery', name: 'Discovery' },
    { id: 'post_call', name: 'Post-Call' },
    { id: 'agreement_sent', name: 'Agreement Sent' },
    { id: 'agreement_signed', name: 'Agreement Signed' },
    { id: 'payment_setup', name: 'Payment Setup' },
    { id: 'active', name: 'Active' },
  ],
  channel_partner: [
    { id: 'application', name: 'Application' },
    { id: 'initial_review', name: 'Initial Review' },
    { id: 'discovery', name: 'Discovery' },
    { id: 'post_call', name: 'Post-Call' },
    { id: 'agreement_sent', name: 'Agreement Sent' },
    { id: 'agreement_signed', name: 'Agreement Signed' },
    { id: 'payment_setup', name: 'Payment Setup' },
    { id: 'active', name: 'Active' },
  ],
  relationship_partner: [
    { id: 'application', name: 'Application' },
    { id: 'initial_review', name: 'Initial Review' },
    { id: 'discovery', name: 'Discovery' },
    { id: 'post_call', name: 'Post-Call' },
    { id: 'agreement_sent', name: 'Agreement Sent' },
    { id: 'agreement_signed', name: 'Agreement Signed' },
    { id: 'payment_setup', name: 'Payment Setup' },
    { id: 'active', name: 'Active' },
  ],
  contractor: [
    { id: 'application', name: 'Application' },
    { id: 'initial_review', name: 'Initial Review' },
    { id: 'background_check', name: 'Background Check' },
    { id: 'agreement_sent', name: 'Agreement Sent' },
    { id: 'agreement_signed', name: 'Agreement Signed' },
    { id: 'active', name: 'Active' },
  ],
  employee: [
    { id: 'application', name: 'Application' },
    { id: 'interview', name: 'Interview' },
    { id: 'offer_sent', name: 'Offer Sent' },
    { id: 'offer_signed', name: 'Offer Signed' },
    { id: 'noncompete_sent', name: 'Non-Compete' },
    { id: 'onboarding', name: 'Onboarding' },
    { id: 'active', name: 'Active' },
  ],
}

// Portal paths for preview
const PORTAL_PATHS: Record<string, string> = {
  location_partner: '/portals/location',
  referral_partner: '/portals/referral',
  channel_partner: '/portals/channel',
  relationship_partner: '/portals/relationship',
  contractor: '/portals/contractor',
  employee: '/portals/employee',
}

// Field groupings for display
const FIELD_GROUPS = [
  { id: 'contact', label: 'Contact Information', icon: User, fields: ['contact_name', 'contact_first_name', 'contact_last_name', 'preferred_name', 'email', 'contact_email', 'phone', 'contact_phone', 'contact_title', 'linkedin_profile'] },
  { id: 'company', label: 'Company Information', icon: Building2, fields: ['company_name', 'company_legal_name', 'dba_name', 'company_type', 'entity_type', 'venue_type', 'ein'] },
  { id: 'address', label: 'Address', icon: MapPin, fields: ['address', 'address_line_1', 'address_line_2', 'city', 'state', 'zip', 'country'] },
  { id: 'business', label: 'Business Details', icon: Briefcase, fields: ['network_description', 'services_description', 'square_footage', 'monthly_visitors', 'num_locations', 'current_isp', 'internet_lines', 'current_bandwidth', 'estimated_referrals'] },
  { id: 'source', label: 'Source & Notes', icon: MessageSquare, fields: ['referral_source', 'referred_by_code', 'notes'] },
]

// Form submission status for stage-specific forms
interface StageFormStatus {
  form: (Form & { pipeline_stage?: string }) | null
  submission: {
    id: string
    status: 'not_sent' | 'sent' | 'viewed' | 'completed'
    sent_at?: string
    viewed_at?: string
    completed_at?: string
    send_count?: number
    reminder_count?: number
  } | null
}

export default function PipelineDetailModal({ partner, partnerType, onClose, onUpdate }: PipelineDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'documents' | 'activity'>('overview')
  const [form, setForm] = useState<Form | null>(null)
  const [stageFormStatus, setStageFormStatus] = useState<StageFormStatus>({ form: null, submission: null })
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [showInternalFormModal, setShowInternalFormModal] = useState(false)
  const [activityLog, setActivityLog] = useState<any[]>([])
  const [internalFormFields, setInternalFormFields] = useState<any[]>([])
  const [internalFormValues, setInternalFormValues] = useState<Record<string, any>>({})
  const [loadingInternalForm, setLoadingInternalForm] = useState(false)
  const [submittingInternalForm, setSubmittingInternalForm] = useState(false)
  const [hasDraft, setHasDraft] = useState(false)
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null)
  const [savingDraft, setSavingDraft] = useState(false)
  const [dropdownOptionsMap, setDropdownOptionsMap] = useState<Record<string, {value: string, label: string}[]>>({})

  // Required field validation state
  const [missingRequiredFields, setMissingRequiredFields] = useState<{field: string, label: string}[]>([])
  const [requiredFields, setRequiredFields] = useState<{db_column: string, label: string}[]>([])
  const [validationLoaded, setValidationLoaded] = useState(false)

  // Pipeline stages from DB (with fallback)
  const [dbStages, setDbStages] = useState<Record<string, { id: string; name: string }[]>>(DEFAULT_STAGES)

  const stages = dbStages[partnerType] || DEFAULT_STAGES[partnerType] || DEFAULT_STAGES.location_partner
  // Check pipeline_stage first (used by referral_partners), then stage, then status
  const currentStage = partner.pipeline_stage || partner.stage || partner.status || 'application'
  const currentStageIndex = stages.findIndex(s => s.id === currentStage)

  useEffect(() => {
    fetchForm()
    fetchStageFormStatus()
  }, [partnerType, currentStage])

  useEffect(() => {
    async function loadPipelineStages() {
      try {
        const res = await fetch('/api/admin/settings/pipeline-stages')
        if (res.ok) {
          const data = await res.json()
          const stagesByType: Record<string, { id: string; name: string }[]> = {}
          for (const stage of (data.stages || [])) {
            const pt = stage.partner_type
            if (!stagesByType[pt]) {
              stagesByType[pt] = []
            }
            stagesByType[pt].push({ id: stage.slug, name: stage.name })
          }
          // Only override types that have DB stages
          setDbStages(prev => ({ ...prev, ...stagesByType }))
        }
      } catch (err) {
        console.error('Failed to load pipeline stages:', err)
      }
    }
    loadPipelineStages()
  }, [])

  useEffect(() => {
    async function loadDropdowns() {
      try {
        const res = await fetch('/api/pipeline/dropdowns')
        if (res.ok) {
          const data = await res.json()
          const optMap: Record<string, {value: string, label: string}[]> = {}
          for (const dd of (data.dropdowns || [])) {
            if (dd.options) {
              optMap[dd.key] = dd.options
                .filter((o: any) => o.isActive !== false)
                .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
                .map((o: any) => ({ value: o.value, label: o.label }))
            }
          }
          setDropdownOptionsMap(optMap)
        }
      } catch (err) {
        console.error('Failed to load dropdown options:', err)
      }
    }
    loadDropdowns()
  }, [])

  useEffect(() => {
    if (partner?.id) {
      fetchActivityLog()
    }
  }, [partner?.id])

  // Fetch form fields and check for drafts when internal form modal opens
  useEffect(() => {
    if (showInternalFormModal && stageFormStatus.form) {
      fetchInternalFormFields()
      checkForDraft()
    }
  }, [showInternalFormModal, stageFormStatus.form?.id])

  // Fetch form requirements for required field validation
  useEffect(() => {
    async function fetchFormRequirements() {
      try {
        // Fetch the application form for this partner type - it defines required fields
        const res = await fetch(`/api/forms?form_type=${partnerType}&category=application&status=active`)
        if (res.ok) {
          const data = await res.json()
          const forms = data.forms || []
          // Find the application form (no pipeline_stage or category=application)
          const appForm = forms.find((f: any) =>
            !f.pipeline_stage &&
            (f.category === 'application' || f.name?.toLowerCase().includes('application'))
          ) || forms[0]

          if (appForm?.fields) {
            // Extract only required fields that have a db_column mapping
            const required = appForm.fields
              .filter((f: any) => f.required === true && f.db_column)
              .map((f: any) => ({ db_column: f.db_column, label: f.label }))
            setRequiredFields(required)
          }
        }
      } catch (error) {
        console.error('Error fetching form requirements:', error)
      } finally {
        setValidationLoaded(true)
      }
    }

    if (partnerType) {
      fetchFormRequirements()
    }
  }, [partnerType])

  // Check for missing required fields whenever partner data changes
  useEffect(() => {
    if (!partner || requiredFields.length === 0) {
      setMissingRequiredFields([])
      return
    }

    const missing: {field: string, label: string}[] = []

    for (const req of requiredFields) {
      const value = partner[req.db_column]

      // Check if value is empty/null/undefined/empty string/empty array
      const isEmpty =
        value === null ||
        value === undefined ||
        value === '' ||
        (typeof value === 'string' && value.trim() === '') ||
        (Array.isArray(value) && value.length === 0)

      if (isEmpty) {
        missing.push({ field: req.db_column, label: req.label })
      }
    }

    setMissingRequiredFields(missing)
  }, [partner, requiredFields])

  // Check for existing draft
  const checkForDraft = async () => {
    if (!stageFormStatus.form?.id || !partner.id) return
    try {
      const res = await fetch(`/api/forms/submissions?draft=true&form_id=${stageFormStatus.form.id}&partner_id=${partner.id}`)
      if (res.ok) {
        const data = await res.json()
        if (data.draft) {
          setInternalFormValues(data.draft.data || {})
          setHasDraft(true)
          setDraftSavedAt(data.draft.draft_saved_at)
        }
      }
    } catch (error) {
      console.error('Error checking for draft:', error)
    }
  }

  // Save form as draft
  const saveDraft = async () => {
    if (!stageFormStatus.form?.id) return
    setSavingDraft(true)
    try {
      const res = await fetch('/api/forms/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form_id: stageFormStatus.form.id,
          partner_id: partner.id,
          partner_type: partnerType,
          data: internalFormValues,
          submitted_by: 'admin',
          is_draft: true,
        })
      })
      if (res.ok) {
        setHasDraft(true)
        setDraftSavedAt(new Date().toISOString())
        toast.success('Draft saved')
      } else {
        toast.error('Failed to save draft')
      }
    } catch (error) {
      toast.error('Something went wrong')
    } finally {
      setSavingDraft(false)
    }
  }

  const fetchActivityLog = async () => {
    try {
      const res = await fetch(`/api/activity-log?entity_id=${partner.id}&limit=20`)
      if (res.ok) {
        const data = await res.json()
        setActivityLog(data.activities || [])
      }
    } catch (error) {
      console.error('Error fetching activity log:', error)
    }
  }

  const fetchForm = async () => {
    try {
      // Find a form for this partner type, preferring stage-specific forms
      const res = await fetch('/api/forms')
      if (res.ok) {
        const data = await res.json()
        const formsForType = data.forms?.filter((f: Form & { pipeline_stage?: string }) =>
          f.form_type === partnerType
        ) || []

        // First try to find a stage-specific form for the current stage
        let selectedForm = formsForType.find((f: Form & { pipeline_stage?: string }) =>
          f.pipeline_stage === currentStage
        )

        // Fall back to the main application form (pipeline_stage is null/empty)
        if (!selectedForm) {
          selectedForm = formsForType.find((f: Form & { pipeline_stage?: string }) =>
            !f.pipeline_stage &&
            (f.name.toLowerCase().includes('application') || f.name.toLowerCase().includes('sign-up'))
          )
        }

        // Last resort: any form for this type without a pipeline_stage
        if (!selectedForm) {
          selectedForm = formsForType.find((f: Form & { pipeline_stage?: string }) => !f.pipeline_stage)
        }

        setForm(selectedForm || null)
      }
    } catch (error) {
      console.error('Error fetching form:', error)
    } finally {
      setLoading(false)
    }
  }

  // Fetch stage-specific form and its submission status for this partner
  const fetchStageFormStatus = async () => {
    try {
      const res = await fetch('/api/forms')
      if (!res.ok) return

      const data = await res.json()
      const formsForType = data.forms?.filter((f: Form & { pipeline_stage?: string }) =>
        f.form_type === partnerType
      ) || []

      // Find form specifically for this stage
      const stageForm = formsForType.find((f: Form & { pipeline_stage?: string }) =>
        f.pipeline_stage === currentStage
      )

      if (!stageForm) {
        setStageFormStatus({ form: null, submission: null })
        return
      }

      // Check if there's a submission for this partner and form
      // Look in partner data for form submission tracking fields
      // Use both stage-specific and generic form tracking fields
      const formKey = `${currentStage}_form`
      const submission = {
        id: partner[`${formKey}_submission_id`] || '',
        status: partner[`${formKey}_status`] as any ||
                (partner[`${formKey}_completed_at`] || partner.form_completed_at ? 'completed' :
                 partner[`${formKey}_viewed_at`] ? 'viewed' :
                 partner[`${formKey}_sent_at`] || partner.form_sent_at ? 'sent' : 'not_sent'),
        sent_at: partner[`${formKey}_sent_at`] || partner.form_sent_at,
        viewed_at: partner[`${formKey}_viewed_at`],
        completed_at: partner[`${formKey}_completed_at`] || partner.form_completed_at,
        send_count: partner.form_send_count || 0,
        reminder_count: partner.form_reminder_count || 0,
      }

      setStageFormStatus({ form: stageForm, submission })
    } catch (error) {
      console.error('Error fetching stage form status:', error)
    }
  }

  const sendStageForm = async (isReminder: boolean = false) => {
    if (!stageFormStatus.form) return
    setActionLoading(isReminder ? 'send_reminder' : 'send_form')
    const partnerEmail = partner.contact_email || partner.email || partner.contactEmail
    try {
      const res = await fetch('/api/pipeline/forms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form_id: stageFormStatus.form.id,
          partner_id: partner.id,
          partner_type: partnerType,
          email: partnerEmail,
          partner_name: partner.contact_name || partner.contact_full_name || partner.contactFullName || getPartnerName(),
          is_reminder: isReminder,
        })
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(isReminder ? `Reminder sent to ${partnerEmail}` : `Form sent to ${partnerEmail}`)
        fetchStageFormStatus()
        onUpdate()
      } else {
        toast.error(data.error || 'Failed to send form')
      }
    } catch (error) {
      toast.error('Failed to send form')
    } finally {
      setActionLoading(null)
    }
  }

  // Generate form URL for copying
  const getFormUrl = () => {
    if (!stageFormStatus.form) return ''
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
    return `${baseUrl}/forms/${(stageFormStatus.form as any).slug}?partner=${partner.id}`
  }

  // Copy form link to clipboard
  const copyFormLink = async () => {
    const formUrl = getFormUrl()
    if (!formUrl) {
      toast.error('No form URL available')
      return
    }
    try {
      await navigator.clipboard.writeText(formUrl)
      toast.success('Form link copied to clipboard')
    } catch (error) {
      // Fallback for older browsers
      const textArea = document.createElement('textarea')
      textArea.value = formUrl
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
      toast.success('Form link copied to clipboard')
    }
  }

  // Fetch form fields for internal form editor
  const fetchInternalFormFields = async () => {
    if (!stageFormStatus.form?.id) return
    setLoadingInternalForm(true)
    try {
      const res = await fetch(`/api/forms?id=${stageFormStatus.form.id}`)
      if (res.ok) {
        const data = await res.json()
        const fields = data.form?.fields || []
        setInternalFormFields(fields)
        // Pre-fill with partner data if available
        const prefilled: Record<string, any> = {}
        fields.forEach((field: any) => {
          const key = field.db_column || field.key || field.name || field.id
          // Try to get value from partner record
          const partnerValue = partner[key] || partner[key.replace(/_/g, '')]
          if (partnerValue) prefilled[key] = partnerValue
        })
        setInternalFormValues(prefilled)
      }
    } catch (error) {
      console.error('Error fetching form fields:', error)
      toast.error('Failed to load form fields')
    } finally {
      setLoadingInternalForm(false)
    }
  }

  // Submit internal form on behalf of partner
  const submitInternalForm = async () => {
    if (!stageFormStatus.form?.id) return
    setSubmittingInternalForm(true)
    try {
      const res = await fetch('/api/forms/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form_id: stageFormStatus.form.id,
          partner_id: partner.id,
          partner_type: partnerType,
          data: internalFormValues,
          submitted_by: 'admin',
        })
      })
      if (res.ok) {
        toast.success('Form submitted successfully')
        setShowInternalFormModal(false)
        setInternalFormFields([])
        setInternalFormValues({})
        setHasDraft(false)
        setDraftSavedAt(null)
        fetchStageFormStatus() // Refresh form status
        onUpdate()
      } else {
        const error = await res.json()
        toast.error(error.message || error.error || 'Failed to submit form')
      }
    } catch (error) {
      console.error('Submit internal form error:', error)
      toast.error('Something went wrong')
    } finally {
      setSubmittingInternalForm(false)
    }
  }

  // Get fields to display based on form visibility settings
  const getFieldsToDisplay = () => {
    // Minimal exclusion list - only truly internal/system fields
    const excludeKeys = ['id', 'user_id', 'clerk_id', 'created_at', 'updated_at', 'metadata', 'form_submission_id', 'type']

    // Always include ALL partner data fields as base
    const allPartnerFields = Object.entries(partner)
      .filter(([key, value]) =>
        value !== null &&
        value !== undefined &&
        value !== '' &&
        !excludeKeys.includes(key) &&
        typeof value !== 'object'
      )
      .map(([key, value]) => ({ key, value, label: formatLabel(key), type: 'text' as const }))

    if (!form?.fields) {
      // No form - return all partner fields
      return allPartnerFields
    }

    // If we have a form, enhance with form field labels/types but include ALL data
    const formFieldMap = new Map(
      form.fields
        .filter(f => f.visibility?.pipeline_review !== false)
        .map(f => [f.db_column || f.id, { label: f.label, type: f.type }])
    )

    // Return all partner fields, using form labels where available
    return allPartnerFields.map(field => {
      const formField = formFieldMap.get(field.key)
      return {
        ...field,
        label: formField?.label || field.label,
        type: formField?.type || 'text',
      }
    })
  }

  const formatLabel = (key: string) => {
    return key
      .replace(/_/g, ' ')
      .replace(/([A-Z])/g, ' $1')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  const formatValue = (value: any, type?: string) => {
    if (value === null || value === undefined) return 'N/A'
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'
    if (type === 'date' && value) {
      try {
        return new Date(value).toLocaleDateString()
      } catch { return value }
    }
    return String(value)
  }

  // Group fields by category
  const groupedFields = () => {
    const fields = getFieldsToDisplay()
    const grouped: Record<string, typeof fields> = {}

    FIELD_GROUPS.forEach(group => {
      const groupFields = fields.filter(f => group.fields.includes(f.key))
      if (groupFields.length > 0) {
        grouped[group.id] = groupFields
      }
    })

    // Add ungrouped fields to "Other"
    const allGroupedKeys = FIELD_GROUPS.flatMap(g => g.fields)
    const ungrouped = fields.filter(f => !allGroupedKeys.includes(f.key))
    if (ungrouped.length > 0) {
      grouped['other'] = ungrouped
    }

    return grouped
  }

  // Stage navigation
  const moveToStage = async (stageId: string) => {
    setActionLoading('stage')
    try {
      // Use generic partners API - handles all partner types via findPartnerTable()
      const endpoint = '/api/pipeline/partners'

      // Use pipeline_stage - the generic API maps this correctly for all tables
      const payload = {
        id: partner.id,
        pipeline_stage: stageId
      }

      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        toast.success(`Moved to ${stages.find(s => s.id === stageId)?.name}`)
        onUpdate()
      } else {
        toast.error(`Failed to update stage: ${data.error || res.statusText}`)
      }
    } catch (error) {
      console.error('moveToStage error:', error)
      toast.error('Failed to update stage')
    } finally {
      setActionLoading(null)
    }
  }

  const approvePartner = async () => {
    setActionLoading('stage')
    try {
      const nextStage = stages[currentStageIndex + 1]
      if (!nextStage) {
        setActionLoading(null)
        return
      }

      // Check if this transition should send a DocuSeal document
      const shouldSendDocuSeal = (
        (partnerType === 'referral_partner' && currentStage === 'post_call') ||
        (partnerType === 'channel_partner' && currentStage === 'post_call') ||
        (partnerType === 'relationship_partner' && currentStage === 'post_call') ||
        (partnerType === 'location_partner' && currentStage === 'venues_setup') // LOI
      )

      if (shouldSendDocuSeal) {
        // Send DocuSeal document first
        const docTypeMap: Record<string, string> = {
          location_partner: 'loi',
          referral_partner: 'partner_agreement',
          channel_partner: 'channel_agreement',
          relationship_partner: 'relationship_agreement',
        }
        const docType = docTypeMap[partnerType] || 'partner_agreement'
        const docRes = await fetch('/api/integrations/docuseal/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            document_type: docType,
            entity_id: partner.id,
            entity_type: partnerType,
          })
        })

        if (!docRes.ok) {
          const error = await docRes.json()
          toast.error(error.message || 'Failed to send agreement')
          setActionLoading(null)
          return
        }

        toast.success('Agreement sent via DocuSeal')
      }

      // Check if this transition should send a Calendly invite
      const shouldSendCalendly = (
        currentStage === 'initial_review' || // Discovery call for all
        (partnerType === 'location_partner' && currentStage === 'loi_signed') // Install scheduling for location partners
      )

      if (shouldSendCalendly) {
        // Determine which Calendly link to use based on partner type and stage
        let calendlyType = 'referral_partner_discovery'

        if (partnerType === 'location_partner') {
          if (currentStage === 'initial_review') {
            calendlyType = 'location_partner_discovery'
          } else if (currentStage === 'loi_signed') {
            calendlyType = 'location_partner_install'
          }
        }

        try {
          const calRes = await fetch('/api/integrations/calendly/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              calendly_type: calendlyType,
              pipeline_stage: currentStage,
              entity_id: partner.id,
              entity_type: partnerType,
              email: partner.contact_email || partner.email || partner.contactEmail,
              name: partner.contact_name || partner.contact_full_name || partner.contactFullName || getPartnerName(),
            })
          })

          if (calRes.ok) {
            const message = currentStage === 'loi_signed'
              ? 'Install scheduling invite sent'
              : 'Discovery call invite sent'
            toast.success(message)
          } else {
            // Log error but don't block - Calendly is less critical than DocuSeal
            console.error('Failed to send Calendly invite')
          }
        } catch (error) {
          console.error('Calendly send error:', error)
          // Don't block stage advancement for Calendly failures
        }
      }

      // Check if this transition should send Trolley and Portal invites
      const shouldSendTrolleyAndPortal = (
        currentStage === 'agreement_signed' || currentStage === 'loi_signed'
      )

      if (shouldSendTrolleyAndPortal) {
        // Send Trolley invite
        try {
          const trolleyRes = await fetch('/api/integrations/trolley/invite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              entity_type: partnerType,
              entity_id: partner.id,
            })
          })

          if (trolleyRes.ok) {
            toast.success('Payment setup invite sent')
          } else {
            console.error('Failed to send Trolley invite')
          }
        } catch (error) {
          console.error('Trolley send error:', error)
        }

        // Send Portal invite (create Clerk user and send email)
        try {
          const portalRes = await fetch('/api/admin/users/invite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: partner.contact_email || partner.email || partner.contactEmail,
              first_name: partner.contact_name?.split(' ')[0] || partner.contact_full_name?.split(' ')[0] || '',
              last_name: partner.contact_name?.split(' ').slice(1).join(' ') || partner.contact_full_name?.split(' ').slice(1).join(' ') || '',
              user_type: partnerType,
              partner_record_id: partner.id,
            })
          })

          if (portalRes.ok) {
            toast.success('Portal access invite sent')
          } else {
            console.error('Failed to send portal invite')
          }
        } catch (error) {
          console.error('Portal invite error:', error)
        }
      }

      // Then update the stage
      const res = await fetch('/api/pipeline/partners', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: partner.id,
          pipeline_stage: nextStage.id
        })
      })

      if (res.ok) {
        toast.success(`Moved to ${nextStage.name}`)
        onUpdate()
        fetchActivityLog()
      } else {
        const error = await res.json()
        toast.error(error.message || 'Failed to update stage')
      }
    } catch (error) {
      console.error('Error approving partner:', error)
      toast.error('Something went wrong')
    } finally {
      setActionLoading(null)
    }
  }

  const getButtonLabel = () => {
    if (partnerType === 'referral_partner') {
      if (currentStage === 'application') return 'Start Review'
      if (currentStage === 'initial_review') return 'Move to Discovery'
      if (currentStage === 'discovery') return 'Complete Call'
      if (currentStage === 'post_call') return 'Approve & Send Agreement'
      if (currentStage === 'agreement_sent') return 'Mark Agreement Signed'
      if (currentStage === 'agreement_signed') return 'Setup Payment & Send Portal Invite'
      if (currentStage === 'payment_setup') return 'Activate Partner'
    }
    if (partnerType === 'channel_partner') {
      if (currentStage === 'application') return 'Start Review'
      if (currentStage === 'initial_review') return 'Move to Discovery'
      if (currentStage === 'discovery') return 'Complete Call'
      if (currentStage === 'post_call') return 'Approve & Send Agreement'
      if (currentStage === 'agreement_sent') return 'Mark Agreement Signed'
      if (currentStage === 'agreement_signed') return 'Setup Payment & Send Portal Invite'
      if (currentStage === 'payment_setup') return 'Activate Partner'
    }
    if (partnerType === 'relationship_partner') {
      if (currentStage === 'application') return 'Start Review'
      if (currentStage === 'initial_review') return 'Move to Discovery'
      if (currentStage === 'discovery') return 'Complete Call'
      if (currentStage === 'post_call') return 'Approve & Send Agreement'
      if (currentStage === 'agreement_sent') return 'Mark Agreement Signed'
      if (currentStage === 'agreement_signed') return 'Setup Payment & Send Portal Invite'
      if (currentStage === 'payment_setup') return 'Activate Partner'
    }
    if (partnerType === 'location_partner') {
      if (currentStage === 'application') return 'Start Review'
      if (currentStage === 'initial_review') return 'Move to Discovery'
      if (currentStage === 'discovery_scheduled') return 'Complete Discovery'
      if (currentStage === 'discovery_complete') return 'Approve & Setup Venues'
      if (currentStage === 'venues_setup') return 'Send LOI'
      if (currentStage === 'loi_sent') return 'Mark LOI Signed'
      if (currentStage === 'loi_signed') return 'Setup Payment & Schedule Install'
      if (currentStage === 'install_scheduled') return 'Start Trial'
      if (currentStage === 'trial_active') return 'Trial Ending'
      if (currentStage === 'trial_ending') return 'Send Contract'
      if (currentStage === 'contract_decision') return 'Activate Partner'
    }
    if (partnerType === 'contractor') {
      if (currentStage === 'application') return 'Start Review'
      if (currentStage === 'initial_review') return 'Start Background Check'
      if (currentStage === 'background_check') return 'Send Agreement'
      if (currentStage === 'agreement_sent') return 'Mark Agreement Signed'
      if (currentStage === 'agreement_signed') return 'Activate Contractor'
    }
    if (partnerType === 'employee') {
      if (currentStage === 'application') return 'Schedule Interview'
      if (currentStage === 'interview') return 'Send Offer'
      if (currentStage === 'offer_sent') return 'Mark Offer Signed'
      if (currentStage === 'offer_signed') return 'Send Non-Compete'
      if (currentStage === 'noncompete_sent') return 'Start Onboarding'
      if (currentStage === 'onboarding') return 'Activate Employee'
    }
    // Default fallback
    return `Move to ${stages[currentStageIndex + 1]?.name || 'Next'}`
  }

  const rejectPartner = async () => {
    setActionLoading('reject')
    try {
      // Use generic partners API - handles all partner types via findPartnerTable()
      const endpoint = '/api/pipeline/partners'

      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: partner.id, pipeline_stage: 'rejected', status: 'rejected' }),
      })

      if (res.ok) {
        toast.success('Partner rejected')

        // Send rejection notification to partner
        try {
          const typeToNotificationKey: Record<string, string> = {
            'location_partner': 'LP_APPLICATION_REJECTED',
            'referral_partner': 'RP_APPLICATION_REJECTED',
            'channel_partner': 'CP_APPLICATION_REJECTED',
            'relationship_partner': 'REL_APPLICATION_REJECTED',
            'contractor': 'CON_APPLICATION_REJECTED',
            'employee': 'EMP_APPLICATION_REJECTED',
          }
          const notificationKey = typeToNotificationKey[partnerType]
          if (notificationKey) {
            await fetch('/api/admin/notifications/test', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                notification_key: notificationKey,
                entity_type: partnerType,
                entity_id: partner.id,
                variables: {
                  contact_name: getPartnerName(),
                  first_name: getPartnerName().split(' ')[0],
                  email: getPartnerEmail(),
                  company_name: partner.company_name || partner.company_legal_name || partner.companyLegalName || getPartnerName(),
                }
              })
            })
          }
        } catch (notifyError) {
          console.error('Failed to send rejection notification:', notifyError)
          // Don't block the rejection flow
        }

        onUpdate()
        onClose()
      } else {
        toast.error('Failed to reject')
      }
    } catch (error) {
      toast.error('Failed to reject')
    } finally {
      setActionLoading(null)
    }
  }

  const getPartnerName = () => {
    // Priority 1: Direct name fields
    if (partner.contact_name) return partner.contact_name
    if (partner.contact_full_name) return partner.contact_full_name
    if (partner.contactFullName) return partner.contactFullName
    if (partner.full_name) return partner.full_name
    if (partner.name) return partner.name

    // Priority 2: Construct from first + last name
    const firstName = partner.contact_first_name || partner.first_name || ''
    const lastName = partner.contact_last_name || partner.last_name || ''
    const fullName = `${firstName} ${lastName}`.trim()
    if (fullName) return fullName

    // Priority 3: Company/business names
    if (partner.company_name) return partner.company_name
    if (partner.companyName) return partner.companyName
    if (partner.company_legal_name) return partner.company_legal_name
    if (partner.companyLegalName) return partner.companyLegalName
    if (partner.legal_name) return partner.legal_name

    // Last resort: Format email nicely (show part before @ or full email)
    const email = partner.email || partner.contact_email || partner.contactEmail
    if (email) {
      const atIndex = email.indexOf('@')
      if (atIndex > 0) {
        // Capitalize first letter and format nicely
        const localPart = email.substring(0, atIndex)
        return localPart.charAt(0).toUpperCase() + localPart.slice(1).replace(/[._]/g, ' ')
      }
      return email
    }

    // Absolute fallback - show partner ID as reference
    return `Partner #${partner.id?.slice(-6) || 'N/A'}`
  }

  const getPartnerEmail = () => {
    return partner.email || partner.contact_email || partner.contactEmail || ''
  }

  // Determine if advance button should be enabled based on required fields
  const canAdvance = (): boolean => {
    // If validation not loaded yet, allow (will validate on server)
    if (!validationLoaded) return true

    // ALWAYS check required fields for ANY stage advancement
    if (missingRequiredFields.length > 0) {
      return false
    }

    return true
  }

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return dateStr
    }
  }

  const formatDateTime = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric',
        hour: 'numeric', minute: '2-digit'
      })
    } catch {
      return dateStr
    }
  }

  const formatRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr)
      const now = new Date()
      const diffMs = now.getTime() - date.getTime()
      const diffMins = Math.floor(diffMs / 60000)
      const diffHours = Math.floor(diffMs / 3600000)
      const diffDays = Math.floor(diffMs / 86400000)

      if (diffMins < 1) return 'Just now'
      if (diffMins < 60) return `${diffMins} min ago`
      if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`
      if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`
      if (diffDays < 30) return `${Math.floor(diffDays / 7)} week${Math.floor(diffDays / 7) > 1 ? 's' : ''} ago`
      return formatDate(dateStr)
    } catch {
      return dateStr
    }
  }

  const getStageTimeline = () => {
    const stage = partner.pipeline_stage || partner.stage
    const events: { label: string; date: string; icon: any }[] = []

    // Always show when they entered current stage
    if (partner.stage_entered_at) {
      events.push({ label: 'Entered this stage', date: partner.stage_entered_at, icon: ChevronRight })
    }

    // Show created date as first event
    if (partner.created_at) {
      events.push({ label: 'Application submitted', date: partner.created_at, icon: FileText })
    }

    // Stage-specific events
    switch(stage) {
      case 'discovery':
      case 'discovery_scheduled':
        if (partner.discovery_call_scheduled_at) {
          events.push({ label: 'Discovery call scheduled', date: partner.discovery_call_scheduled_at, icon: CalendarClock })
        }
        break
      case 'post_call':
      case 'discovery_complete':
        if (partner.discovery_call_completed_at) {
          events.push({ label: 'Discovery call completed', date: partner.discovery_call_completed_at, icon: CheckCircle })
        }
        break
      case 'loi_sent':
        if (partner.loi_sent_at) {
          events.push({ label: 'LOI sent', date: partner.loi_sent_at, icon: Send })
        }
        if (partner.loi_viewed_at) {
          events.push({ label: 'LOI viewed', date: partner.loi_viewed_at, icon: FileText })
        }
        break
      case 'loi_signed':
        if (partner.loi_signed_at) {
          events.push({ label: 'LOI signed', date: partner.loi_signed_at, icon: CheckCircle })
        }
        break
      case 'agreement_sent':
        if (partner.agreement_sent_at) {
          events.push({ label: 'Agreement sent', date: partner.agreement_sent_at, icon: Send })
        }
        if (partner.agreement_viewed_at) {
          events.push({ label: 'Agreement viewed', date: partner.agreement_viewed_at, icon: FileText })
        }
        break
      case 'agreement_signed':
        if (partner.agreement_signed_at) {
          events.push({ label: 'Agreement signed', date: partner.agreement_signed_at, icon: CheckCircle })
        }
        break
      case 'install_scheduled':
        if (partner.install_scheduled_at) {
          events.push({ label: 'Installation scheduled', date: partner.install_scheduled_at, icon: CalendarClock })
        }
        break
      case 'trial_active':
        if (partner.trial_started_at) {
          events.push({ label: 'Trial started', date: partner.trial_started_at, icon: Clock })
        }
        break
      case 'contract_decision':
      case 'contract_sent':
        if (partner.contract_sent_at) {
          events.push({ label: 'Contract sent', date: partner.contract_sent_at, icon: Send })
        }
        if (partner.contract_viewed_at) {
          events.push({ label: 'Contract viewed', date: partner.contract_viewed_at, icon: FileText })
        }
        break
      case 'active':
        if (partner.activated_at) {
          events.push({ label: 'Partner activated', date: partner.activated_at, icon: CheckCircle })
        }
        break
    }

    // Sort by date descending (most recent first)
    return events
      .filter(e => e.date)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5) // Limit to 5 most recent
  }

  const stageTimeline = getStageTimeline()

  const getStageStatus = (): { type: string; message: string; icon: any; timestamp?: string } => {
    const stage = partner.pipeline_stage || partner.stage
    const pt = partnerType

    // Location Partner stages
    if (pt === 'location_partner') {
      switch(stage) {
        case 'application':
          return { type: 'pending', message: 'Application submitted - awaiting review', icon: Clock }
        case 'initial_review':
          return { type: 'action', message: 'Review application and approve or reject', icon: AlertCircle }
        case 'discovery':
        case 'discovery_scheduled':
          const discScheduled = partner.discovery_call_scheduled_at
          return {
            type: 'waiting',
            message: discScheduled ? `Discovery call scheduled` : 'Waiting for discovery call to be scheduled',
            icon: Calendar,
            timestamp: discScheduled
          }
        case 'post_call':
        case 'discovery_complete':
          return { type: 'action', message: 'Review call and approve to proceed', icon: AlertCircle }
        case 'venues_setup':
          return { type: 'waiting', message: 'Waiting for venues form completion', icon: FileText }
        case 'loi_sent':
          const loiViewed = partner.loi_viewed_at
          return {
            type: 'waiting',
            message: loiViewed ? 'LOI viewed - awaiting signature' : 'LOI sent - awaiting viewing',
            icon: FileText,
            timestamp: partner.loi_sent_at
          }
        case 'loi_signed':
          return { type: 'action', message: 'Schedule installation appointment', icon: Calendar }
        case 'install_scheduled':
          return { type: 'waiting', message: 'Installation scheduled', icon: Calendar }
        case 'trial_active':
          return { type: 'info', message: 'Trial in progress', icon: Clock }
        case 'trial_ending':
          return { type: 'action', message: 'Trial ending soon - send contract or discuss next steps', icon: AlertCircle }
        case 'contract_sent':
          return { type: 'waiting', message: 'Contract sent - awaiting signature', icon: FileText }
        case 'active':
          return { type: 'success', message: 'Active partner', icon: CheckCircle }
        case 'inactive':
          return { type: 'inactive', message: 'Inactive', icon: XCircle }
      }
    }

    // Referral/Channel/Relationship Partner stages
    if (['referral_partner', 'channel_partner', 'relationship_partner'].includes(pt)) {
      switch(stage) {
        case 'application':
          return { type: 'pending', message: 'Application submitted - awaiting review', icon: Clock }
        case 'initial_review':
          return { type: 'action', message: 'Review and approve to send discovery invite', icon: AlertCircle }
        case 'discovery':
          return { type: 'waiting', message: 'Waiting for discovery call', icon: Calendar }
        case 'post_call':
          return { type: 'action', message: 'Approve and send partner agreement', icon: AlertCircle }
        case 'agreement_sent':
          const agmtViewed = partner.agreement_viewed_at
          return {
            type: 'waiting',
            message: agmtViewed ? 'Agreement viewed - awaiting signature' : 'Agreement sent - awaiting viewing',
            icon: FileText
          }
        case 'agreement_signed':
          return { type: 'action', message: 'Set up payment processing', icon: DollarSign }
        case 'payment_setup':
          return { type: 'waiting', message: 'Waiting for payment setup completion', icon: DollarSign }
        case 'active':
          return { type: 'success', message: 'Active partner', icon: CheckCircle }
        case 'inactive':
          return { type: 'inactive', message: 'Inactive', icon: XCircle }
      }
    }

    // Contractor stages
    if (pt === 'contractor') {
      switch(stage) {
        case 'application':
          return { type: 'pending', message: 'Application submitted - awaiting review', icon: Clock }
        case 'initial_review':
          return { type: 'action', message: 'Review and initiate background check', icon: AlertCircle }
        case 'background_check':
          return { type: 'waiting', message: 'Background check in progress', icon: Clock }
        case 'agreement_sent':
          return { type: 'waiting', message: 'Agreement sent - awaiting signature', icon: FileText }
        case 'agreement_signed':
          return { type: 'action', message: 'Activate contractor', icon: AlertCircle }
        case 'active':
          return { type: 'success', message: 'Active contractor', icon: CheckCircle }
        case 'inactive':
          return { type: 'inactive', message: 'Inactive', icon: XCircle }
      }
    }

    // Employee stages
    if (pt === 'employee') {
      switch(stage) {
        case 'application':
          return { type: 'pending', message: 'Application submitted - awaiting review', icon: Clock }
        case 'interview':
          return { type: 'action', message: 'Schedule or conduct interview', icon: Calendar }
        case 'offer_sent':
          return { type: 'waiting', message: 'Offer sent - awaiting response', icon: FileText }
        case 'offer_signed':
          return { type: 'action', message: 'Send non-compete agreement', icon: AlertCircle }
        case 'noncompete_sent':
          return { type: 'waiting', message: 'Non-compete sent - awaiting signature', icon: FileText }
        case 'onboarding':
          return { type: 'info', message: 'Onboarding in progress', icon: Clock }
        case 'active':
          return { type: 'success', message: 'Active employee', icon: CheckCircle }
        case 'inactive':
          return { type: 'inactive', message: 'Inactive', icon: XCircle }
      }
    }

    return { type: 'info', message: `Current stage: ${stage}`, icon: Info }
  }

  const grouped = groupedFields()

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-[#0F1629] border border-[#2D3B5F] rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2D3B5F] shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#0EA5E9]/20 rounded-full flex items-center justify-center">
              <User className="w-6 h-6 text-[#0EA5E9]" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">{getPartnerName()}</h2>
              <p className="text-[#94A3B8] text-sm">{getPartnerEmail()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Preview Portal Button */}
            {PORTAL_PATHS[partnerType] && (
              <a
                href={`${PORTAL_PATHS[partnerType]}?preview=true&partnerId=${partner.id}`}
                target="_blank"
                className="flex items-center gap-2 px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 rounded-lg transition-colors text-white text-sm"
                title="Preview Partner Portal"
              >
                <Eye className="w-4 h-4" />
                Preview Portal
              </a>
            )}
            <a
              href={`/admin/pipeline/${partnerType}s/${partner.id}`}
              target="_blank"
              className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg"
              title="Open Full Page"
            >
              <ExternalLink className="w-5 h-5" />
            </a>
            <button onClick={onClose} className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Pipeline Stage Progress */}
        <div className="px-4 py-3 border-b border-[#2D3B5F] bg-[#1A1F3A]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#94A3B8]">Pipeline Stage</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => currentStageIndex > 0 && moveToStage(stages[currentStageIndex - 1].id)}
                disabled={currentStageIndex === 0 || actionLoading === 'stage'}
                className="p-1 text-[#64748B] hover:text-white disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[#0EA5E9] font-medium min-w-[120px] text-center">
                {stages[currentStageIndex]?.name || currentStage}
              </span>
              <button
                onClick={() => currentStageIndex < stages.length - 1 && moveToStage(stages[currentStageIndex + 1].id)}
                disabled={currentStageIndex === stages.length - 1 || actionLoading === 'stage'}
                className="p-1 text-[#64748B] hover:text-white disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex gap-1">
            {stages.map((stage, idx) => (
              <div
                key={stage.id}
                className={`flex-1 h-1.5 rounded-full cursor-pointer transition-colors ${
                  idx <= currentStageIndex ? 'bg-[#0EA5E9]' : 'bg-[#2D3B5F]'
                }`}
                onClick={() => moveToStage(stage.id)}
                title={stage.name}
              />
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-4 py-2 border-b border-[#2D3B5F]">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'documents', label: 'Documents' },
            { id: 'activity', label: 'Activity' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#0EA5E9] text-white'
                  : 'text-[#94A3B8] hover:text-white hover:bg-[#2D3B5F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-[#0EA5E9] animate-spin" />
            </div>
          ) : activeTab === 'overview' ? (
            <div className="space-y-6">
              {/* Stage Status Banner */}
              {(() => {
                const status = getStageStatus()
                const bgColors: Record<string, string> = {
                  action: 'bg-amber-500/20 border-amber-500/50',
                  waiting: 'bg-blue-500/20 border-blue-500/50',
                  pending: 'bg-gray-500/20 border-gray-500/50',
                  success: 'bg-green-500/20 border-green-500/50',
                  inactive: 'bg-red-500/20 border-red-500/50',
                  info: 'bg-cyan-500/20 border-cyan-500/50'
                }
                const textColors: Record<string, string> = {
                  action: 'text-amber-400',
                  waiting: 'text-blue-400',
                  pending: 'text-gray-400',
                  success: 'text-green-400',
                  inactive: 'text-red-400',
                  info: 'text-cyan-400'
                }
                const StatusIcon = status.icon

                return (
                  <div className={`flex items-center gap-3 p-4 rounded-lg border mb-6 ${bgColors[status.type] || bgColors.info}`}>
                    <StatusIcon className={`w-5 h-5 ${textColors[status.type] || textColors.info}`} />
                    <div>
                      <p className={`font-medium ${textColors[status.type] || textColors.info}`}>{status.message}</p>
                      {status.timestamp && (
                        <p className="text-xs text-[#64748B] mt-1">
                          {new Date(status.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })()}

              {/* Missing Required Fields Warning */}
              {missingRequiredFields.length > 0 && (
                <div className="mb-4 p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-amber-400 font-medium">
                        Required fields must be completed
                      </p>
                      <p className="text-amber-300/70 text-sm mt-1">
                        Complete the following fields to advance this partner:
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {missingRequiredFields.map(({ field, label }) => (
                          <span
                            key={field}
                            className="px-2 py-1 bg-amber-500/20 text-amber-300 text-xs rounded-full"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                      <p className="text-amber-300/50 text-xs mt-3">
                        Edit the record below or have the partner update their information.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Activity Timeline */}
              {stageTimeline.length > 0 && (
                <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
                  <h3 className="text-white font-medium mb-3 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-[#0EA5E9]" />
                    Recent Activity
                  </h3>
                  <div className="space-y-2">
                    {stageTimeline.map((event, index) => {
                      const EventIcon = event.icon
                      return (
                        <div
                          key={index}
                          className="flex items-center gap-3 text-sm group"
                          title={formatDateTime(event.date)}
                        >
                          <div className="w-6 h-6 rounded-full bg-[#0A0F2C] flex items-center justify-center flex-shrink-0">
                            <EventIcon className="w-3 h-3 text-[#64748B]" />
                          </div>
                          <div className="flex-1 text-[#94A3B8]">{event.label}</div>
                          <div className="text-[#64748B] text-xs group-hover:hidden">
                            {formatRelativeTime(event.date)}
                          </div>
                          <div className="text-[#64748B] text-xs hidden group-hover:block">
                            {formatDateTime(event.date)}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Stage Form Status Card */}
              {stageFormStatus.form && (
                <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
                  <h3 className="text-white font-medium mb-3 flex items-center gap-2">
                    <FileCheck className="w-5 h-5 text-[#0EA5E9]" />
                    Stage Form
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-white font-medium">{stageFormStatus.form.name}</div>
                        <div className="text-xs text-[#64748B]">
                          {stageFormStatus.form.pipeline_stage ? `For ${stages.find(s => s.id === stageFormStatus.form?.pipeline_stage)?.name || stageFormStatus.form.pipeline_stage} stage` : 'Stage-specific form'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Send/Reminder counts */}
                        {(stageFormStatus.submission?.send_count || 0) > 0 && (
                          <div className="text-xs text-[#64748B]" title="Times sent">
                            Sent {stageFormStatus.submission?.send_count}×
                          </div>
                        )}
                        {(stageFormStatus.submission?.reminder_count || 0) > 0 && (
                          <div className="text-xs text-amber-400" title="Reminders sent">
                            +{stageFormStatus.submission?.reminder_count} reminder{(stageFormStatus.submission?.reminder_count || 0) > 1 ? 's' : ''}
                          </div>
                        )}
                        {/* Status badge */}
                        <div className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          stageFormStatus.submission?.status === 'completed'
                            ? 'bg-green-500/20 text-green-400'
                            : stageFormStatus.submission?.status === 'viewed'
                            ? 'bg-blue-500/20 text-blue-400'
                            : stageFormStatus.submission?.status === 'sent'
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-gray-500/20 text-gray-400'
                        }`}>
                          {stageFormStatus.submission?.status === 'completed' && 'Completed'}
                          {stageFormStatus.submission?.status === 'viewed' && 'Viewed'}
                          {stageFormStatus.submission?.status === 'sent' && 'Sent'}
                          {(!stageFormStatus.submission || stageFormStatus.submission.status === 'not_sent') && 'Not Sent'}
                        </div>
                      </div>
                    </div>

                    {/* Status details */}
                    {stageFormStatus.submission?.sent_at && (
                      <div className="text-xs text-[#64748B] flex items-center gap-1">
                        <Send className="w-3 h-3" />
                        Sent {formatRelativeTime(stageFormStatus.submission.sent_at)}
                      </div>
                    )}
                    {stageFormStatus.submission?.viewed_at && (
                      <div className="text-xs text-[#64748B] flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        Viewed {formatRelativeTime(stageFormStatus.submission.viewed_at)}
                      </div>
                    )}
                    {stageFormStatus.submission?.completed_at && (
                      <div className="text-xs text-green-400 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        Completed {formatRelativeTime(stageFormStatus.submission.completed_at)}
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 pt-2">
                      {(!stageFormStatus.submission || stageFormStatus.submission.status === 'not_sent') && (
                        <button
                          onClick={() => sendStageForm(false)}
                          disabled={actionLoading === 'send_form'}
                          className="flex items-center gap-2 px-3 py-1.5 bg-[#0EA5E9] text-white text-sm rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50"
                        >
                          {actionLoading === 'send_form' ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          Send Form
                        </button>
                      )}
                      {stageFormStatus.submission?.status === 'sent' || stageFormStatus.submission?.status === 'viewed' ? (
                        <>
                          <button
                            onClick={() => sendStageForm(false)}
                            disabled={actionLoading === 'send_form'}
                            className="flex items-center gap-2 px-3 py-1.5 bg-[#2D3B5F] text-[#94A3B8] text-sm rounded-lg hover:bg-[#3D4B6F] hover:text-white disabled:opacity-50"
                          >
                            {actionLoading === 'send_form' ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Send className="w-3 h-3" />
                            )}
                            Resend Form
                          </button>
                          <button
                            onClick={() => sendStageForm(true)}
                            disabled={actionLoading === 'send_reminder'}
                            className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/20 text-amber-400 text-sm rounded-lg hover:bg-amber-500/30 disabled:opacity-50"
                            title="Send a reminder email"
                          >
                            {actionLoading === 'send_reminder' ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            Send Reminder
                          </button>
                        </>
                      ) : null}
                      {/* Copy Form Link button - always show when form exists */}
                      <button
                        onClick={copyFormLink}
                        className="flex items-center gap-2 px-3 py-1.5 bg-[#2D3B5F] text-[#94A3B8] text-sm rounded-lg hover:bg-[#3D4B6F] hover:text-white"
                        title="Copy form link to clipboard"
                      >
                        <Copy className="w-3 h-3" />
                        Copy Link
                      </button>
                      {/* Fill Internally button */}
                      <button
                        onClick={() => setShowInternalFormModal(true)}
                        className="flex items-center gap-2 px-3 py-1.5 bg-[#2D3B5F] text-[#94A3B8] text-sm rounded-lg hover:bg-[#3D4B6F] hover:text-white"
                        title="Fill out form on behalf of partner"
                      >
                        <Edit className="w-3 h-3" />
                        Fill Internally
                      </button>
                      {stageFormStatus.submission?.status === 'completed' && stageFormStatus.submission.id && (
                        <a
                          href={`/admin/forms/submissions/${stageFormStatus.submission.id}`}
                          target="_blank"
                          className="flex items-center gap-2 px-3 py-1.5 bg-green-500/20 text-green-400 text-sm rounded-lg hover:bg-green-500/30"
                        >
                          <ExternalLink className="w-3 h-3" />
                          View Submission
                        </a>
                      )}
                    </div>
                    {/* Warning when form is required but not completed */}
                    {stageFormStatus.form && stageFormStatus.submission?.status !== 'completed' && (
                      <p className="text-amber-400 text-sm mt-2 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" />
                        Form must be completed before proceeding to next stage
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Grouped Fields */}
              {FIELD_GROUPS.map(group => {
                const fields = grouped[group.id]
                if (!fields || fields.length === 0) return null
                const Icon = group.icon

                return (
                  <div key={group.id} className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
                    <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                      <Icon className="w-5 h-5 text-[#0EA5E9]" />
                      {group.label}
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      {fields.map(field => (
                        <div key={field.key} className="bg-[#0A0F2C] rounded-lg p-3">
                          <div className="text-xs text-[#64748B] mb-1">{field.label}</div>
                          <div className="text-white text-sm">{formatValue(field.value, field.type)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}

              {/* Other/Ungrouped Fields */}
              {grouped['other'] && grouped['other'].length > 0 && (
                <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-4">
                  <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-[#0EA5E9]" />
                    Additional Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    {grouped['other'].map(field => (
                      <div key={field.key} className="bg-[#0A0F2C] rounded-lg p-3">
                        <div className="text-xs text-[#64748B] mb-1">{field.label}</div>
                        <div className="text-white text-sm">{formatValue(field.value, field.type)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Timestamps */}
              <div className="flex items-center gap-4 text-xs text-[#64748B]">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Created: {partner.created_at ? new Date(partner.created_at).toLocaleDateString() : 'N/A'}
                </span>
                {partner.updated_at && (
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Updated: {new Date(partner.updated_at).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          ) : activeTab === 'documents' ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-[#64748B] mx-auto mb-3 opacity-50" />
              <p className="text-[#64748B]">Document management coming soon</p>
            </div>
          ) : (
            /* Activity Tab */
            activityLog.length > 0 ? (
              <div className="space-y-3">
                {activityLog.map((activity) => (
                  <div key={activity.id} className="flex items-start gap-3 p-3 bg-[#0F1629] rounded-lg">
                    <div className="w-8 h-8 rounded-full bg-[#2D3B5F] flex items-center justify-center flex-shrink-0">
                      {activity.action === 'stage_changed' && <GitBranch className="w-4 h-4 text-purple-400" />}
                      {activity.action === 'form_sent' && <Send className="w-4 h-4 text-blue-400" />}
                      {activity.action === 'created' && <Plus className="w-4 h-4 text-green-400" />}
                      {!['stage_changed', 'form_sent', 'created'].includes(activity.action) && <Clock className="w-4 h-4 text-gray-400" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-white text-sm">{activity.description}</p>
                      <p className="text-[#64748B] text-xs mt-1">
                        {new Date(activity.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[#64748B]">
                <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No activity recorded yet</p>
              </div>
            )
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-[#2D3B5F] bg-[#1A1F3A] shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={rejectPartner}
              disabled={actionLoading === 'reject'}
              className="flex items-center gap-2 px-4 py-2 text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded-lg disabled:opacity-50"
            >
              {actionLoading === 'reject' ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
              Reject
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-[#94A3B8] hover:text-white"
            >
              Close
            </button>

            {currentStageIndex < stages.length - 1 && (() => {
              const isFormIncomplete = !!(stageFormStatus.form && stageFormStatus.submission?.status !== 'completed')
              const cannotAdvance = !canAdvance()
              const isDisabled = actionLoading === 'stage' || isFormIncomplete || cannotAdvance

              // Build tooltip message
              let tooltipMessage = ''
              if (isFormIncomplete) {
                tooltipMessage = 'Complete the required form first'
              } else if (cannotAdvance && missingRequiredFields.length > 0) {
                tooltipMessage = `Complete required fields: ${missingRequiredFields.map(f => f.label).join(', ')}`
              }

              return (
                <button
                  onClick={approvePartner}
                  disabled={isDisabled}
                  title={tooltipMessage}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-white ${
                    isDisabled
                      ? 'bg-green-500/50 cursor-not-allowed opacity-60'
                      : 'bg-green-500 hover:bg-green-600'
                  }`}
                >
                  {actionLoading === 'stage' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      {cannotAdvance && <AlertCircle className="w-4 h-4 text-amber-300" />}
                    </>
                  )}
                  {getButtonLabel()}
                </button>
              )
            })()}
          </div>
        </div>
      </div>

      {/* Internal Form Modal */}
      {showInternalFormModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
          <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-white font-semibold">Fill Out: {stageFormStatus.form?.name}</h3>
              <button onClick={() => setShowInternalFormModal(false)} className="text-[#64748B] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingInternalForm ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-[#0EA5E9]" />
              </div>
            ) : internalFormFields.length > 0 ? (
              <div className="space-y-4">
                {internalFormFields.map((field: any) => {
                  const key = field.db_column || field.key || field.name || field.id
                  return (
                    <div key={field.id || key}>
                      <label className="block text-sm text-[#94A3B8] mb-1">
                        {field.label || field.name}
                        {field.required && <span className="text-red-400 ml-1">*</span>}
                      </label>
                      {field.type === 'textarea' ? (
                        <textarea
                          value={internalFormValues[key] || ''}
                          onChange={(e) => setInternalFormValues(prev => ({ ...prev, [key]: e.target.value }))}
                          className="w-full px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                          rows={3}
                        />
                      ) : field.type === 'select' ? (
                        <select
                          value={internalFormValues[key] || ''}
                          onChange={(e) => setInternalFormValues(prev => ({ ...prev, [key]: e.target.value }))}
                          className="w-full px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                        >
                          <option value="">Select...</option>
                          {((field.dropdown_key || field.dropdown_source) && dropdownOptionsMap[field.dropdown_key || field.dropdown_source]
                            ? dropdownOptionsMap[field.dropdown_key || field.dropdown_source]
                            : (field.options || [])
                          ).map((opt: any) => (
                            <option key={typeof opt === 'string' ? opt : opt.value} value={typeof opt === 'string' ? opt : opt.value}>
                              {typeof opt === 'string' ? opt : opt.label}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'checkbox' ? (
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!internalFormValues[key]}
                            onChange={(e) => setInternalFormValues(prev => ({ ...prev, [key]: e.target.checked }))}
                            className="w-4 h-4 rounded bg-[#0F1629] border-[#2D3B5F] text-[#0EA5E9] focus:ring-[#0EA5E9]"
                          />
                          <span className="text-white text-sm">{field.checkboxLabel || 'Yes'}</span>
                        </label>
                      ) : (
                        <input
                          type={field.type || 'text'}
                          value={internalFormValues[key] || ''}
                          onChange={(e) => setInternalFormValues(prev => ({ ...prev, [key]: e.target.value }))}
                          className="w-full px-3 py-2 bg-[#0F1629] border border-[#2D3B5F] rounded-lg text-white focus:outline-none focus:border-[#0EA5E9]"
                          placeholder={field.placeholder || ''}
                        />
                      )}
                      {field.helpText && (
                        <p className="text-xs text-[#64748B] mt-1">{field.helpText}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-[#94A3B8]">No form fields configured. Use "Copy Link" to fill out the form externally.</p>
            )}

            <div className="mt-6 flex justify-between items-center">
              <div>
                {hasDraft && draftSavedAt && (
                  <span className="text-xs text-[#64748B]">
                    Draft saved {new Date(draftSavedAt).toLocaleString()}
                  </span>
                )}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowInternalFormModal(false)
                    setInternalFormFields([])
                    setInternalFormValues({})
                    setHasDraft(false)
                    setDraftSavedAt(null)
                  }}
                  className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F]"
                >
                  Cancel
                </button>
                {internalFormFields.length > 0 && (
                  <>
                    <button
                      onClick={saveDraft}
                      disabled={savingDraft}
                      className="flex items-center gap-2 px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] disabled:opacity-50"
                    >
                      {savingDraft ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      Save Draft
                    </button>
                    <button
                      onClick={submitInternalForm}
                      disabled={submittingInternalForm}
                      className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50"
                    >
                      {submittingInternalForm ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        'Submit Form'
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
