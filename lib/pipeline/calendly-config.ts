// Calendly Configuration for SkyYield Pipeline
// lib/pipeline/calendly-config.ts

export const CALENDLY_LINKS = {
  // Location Partner Pipeline
  locationPartner: {
    introCall: 'https://calendly.com/skyyield-management/new-location-partner-intro-call',
    introCallAlt: 'https://calendly.com/scohen-skyyield/new-location-partner-intro-call',
    installScheduling: 'https://calendly.com/skyyield-management/new-location-partner-intro-call-clone',
    negotiateLOI: 'https://calendly.com/skyyield-management/new-location-partner-intro-call-clone-3',
  },
  
  // Referral Partner Pipeline
  referralPartner: {
    introCall: 'https://calendly.com/skyyield-management/new-location-partner-intro-call-clone-1',
    onboardingCall: 'https://calendly.com/skyyield-management/new-referral-partner-intro-call-clone-1',
  },
  
  // Contractor Pipeline
  contractor: {
    introCall: 'https://calendly.com/skyyield-management/new-referral-partner-intro-call-clone',
    onboardingCall: 'https://calendly.com/skyyield-management/new-contractor-intro-call-clone',
  },
  
  // General
  general: {
    thirtyMinMeeting: 'https://calendly.com/scohen-skyyield/30min',
    getInTouch: 'https://calendly.com/skyyield-management/new-location-partner-intro-call-clone-2',
  },
} as const

// Pipeline Stage to Calendly Link Mapping
export const PIPELINE_CALENDLY_MAP = {
  // Location Partner stages that trigger Calendly
  discovery_scheduled: CALENDLY_LINKS.locationPartner.introCall,
  venues_setup: CALENDLY_LINKS.locationPartner.introCall, // Technical call (optional)
  loi_signed: CALENDLY_LINKS.locationPartner.installScheduling,
  trial_ending: CALENDLY_LINKS.locationPartner.negotiateLOI,
} as const

// Email templates with Calendly links
export const EMAIL_TEMPLATES = {
  // Application Approved - Send Discovery Call Link
  applicationApproved: {
    subject: 'Welcome to SkyYield - Schedule Your Discovery Call',
    calendlyLink: CALENDLY_LINKS.locationPartner.introCall,
    triggerStage: 'initial_review',
    triggerAction: 'approved',
  },
  
  // Post-Call Approved - Send Venues Form (Calendly optional for technical help)
  postCallApproved: {
    subject: 'Next Steps - Submit Your Venue Details',
    calendlyLink: CALENDLY_LINKS.locationPartner.introCall, // Optional technical call
    triggerStage: 'discovery_complete',
    triggerAction: 'approved',
  },
  
  // LOI Signed - Send Install Scheduling Link
  loiSigned: {
    subject: 'LOI Received - Schedule Your Installation',
    calendlyLink: CALENDLY_LINKS.locationPartner.installScheduling,
    triggerStage: 'loi_signed',
  },
  
  // Trial Ending - Send Review/Contract Discussion Link
  trialEnding: {
    subject: 'Your Trial is Ending - Schedule Review Call',
    calendlyLink: CALENDLY_LINKS.locationPartner.negotiateLOI,
    triggerStage: 'trial_ending',
  },
  
  // Application Denied
  applicationDenied: {
    subject: 'SkyYield Application Update',
    calendlyLink: null,
    triggerStage: 'initial_review',
    triggerAction: 'denied',
  },
  
  // Post-Call Denied
  postCallDenied: {
    subject: 'SkyYield Partnership Update',
    calendlyLink: null,
    triggerStage: 'discovery_complete',
    triggerAction: 'denied',
  },
} as const

// Helper function to get Calendly link for a stage (hardcoded fallback)
export function getCalendlyLinkForStage(stage: string): string | null {
  return PIPELINE_CALENDLY_MAP[stage as keyof typeof PIPELINE_CALENDLY_MAP] || null
}

// DB-backed lookup — queries calendly_links table, falls back to hardcoded
export async function getCalendlyLinkFromDB(
  pipelineStage: string,
  slug?: string
): Promise<{ url: string; name: string } | null> {
  try {
    const { createClient } = await import('@supabase/supabase-js')
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Try by slug first
    if (slug) {
      const { data } = await supabase
        .from('calendly_links')
        .select('url, name')
        .eq('slug', slug)
        .eq('active', true)
        .limit(1)
        .single()
      if (data) return data
    }

    // Try by pipeline_stage
    const { data } = await supabase
      .from('calendly_links')
      .select('url, name')
      .eq('pipeline_stage', pipelineStage)
      .eq('active', true)
      .order('display_order', { ascending: true })
      .limit(1)
      .single()

    if (data) return data
  } catch (err) {
    console.error('[CalendlyConfig] DB lookup failed:', err)
  }

  // Fall back to hardcoded
  const hardcoded = getCalendlyLinkForStage(pipelineStage)
  return hardcoded ? { url: hardcoded, name: pipelineStage } : null
}

// Helper function to generate prefilled Calendly link with partner info
export function generateCalendlyLink(
  baseUrl: string,
  partner: {
    name?: string
    email?: string
    company?: string
  }
): string {
  const params = new URLSearchParams()
  
  if (partner.name) params.set('name', partner.name)
  if (partner.email) params.set('email', partner.email)
  if (partner.company) params.set('a1', partner.company) // Custom question 1
  
  const queryString = params.toString()
  return queryString ? `${baseUrl}?${queryString}` : baseUrl
}

// Type exports
export type CalendlyLinkKey = keyof typeof CALENDLY_LINKS
export type PipelineStageWithCalendly = keyof typeof PIPELINE_CALENDLY_MAP