// lib/tipalti-api.ts
// Shared Tipalti REST API client for all portals

const TIPALTI_CONFIG = {
  clientId: process.env.TIPALTI_REST_CLIENT_ID || '',
  clientSecret: process.env.TIPALTI_REST_CLIENT_SECRET || '',
  tokenUrl: process.env.TIPALTI_ENVIRONMENT === 'production'
    ? 'https://sso.tipalti.com/connect/token'
    : 'https://sso.sandbox.tipalti.com/connect/token',
  apiBaseUrl: process.env.TIPALTI_ENVIRONMENT === 'production'
    ? 'https://api-p.tipalti.com/api/v1'
    : 'https://api-p.sandbox.tipalti.com/api/v1',
}

// Types
export interface TipaltiPayment {
  id: string
  payee_id: string
  amount: number
  currency: string
  status: string
  paid_at: string | null
  submitted_at: string | null
  payment_method: string | null
  ref_code: string | null
}

export interface TipaltiPayee {
  payee_id: string
  name: string
  email: string
  company: string | null
  status: string
  is_payable: boolean
  payment_method: string | null
}

// Token cache to avoid repeated auth calls
let tokenCache: { token: string; expiresAt: number } | null = null

/**
 * Get OAuth access token with caching
 * Returns cached token if still valid (with 5 minute buffer)
 */
export async function getAccessToken(): Promise<string | null> {
  // Return cached token if still valid (with 5 min buffer)
  if (tokenCache && Date.now() < tokenCache.expiresAt - 300000) {
    console.log('[Tipalti API] Using cached token')
    return tokenCache.token
  }

  console.log('[Tipalti API] Fetching new token...')
  console.log('[Tipalti API] Client ID configured:', !!TIPALTI_CONFIG.clientId)
  console.log('[Tipalti API] Client Secret configured:', !!TIPALTI_CONFIG.clientSecret)
  console.log('[Tipalti API] Environment:', process.env.TIPALTI_ENVIRONMENT || 'sandbox (default)')
  console.log('[Tipalti API] Token URL:', TIPALTI_CONFIG.tokenUrl)
  console.log('[Tipalti API] API Base URL:', TIPALTI_CONFIG.apiBaseUrl)

  if (!TIPALTI_CONFIG.clientId || !TIPALTI_CONFIG.clientSecret) {
    console.error('[Tipalti API] REST API credentials not configured - check TIPALTI_REST_CLIENT_ID and TIPALTI_REST_CLIENT_SECRET env vars')
    return null
  }

  try {
    const response = await fetch(TIPALTI_CONFIG.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: TIPALTI_CONFIG.clientId,
        client_secret: TIPALTI_CONFIG.clientSecret,
        grant_type: 'client_credentials',
        scope: 'tipalti.api.payee.read tipalti.api.payment.read tipalti.api.payment-batch.read',
      }),
    })

    const responseText = await response.text()
    console.log('[Tipalti API] Token response status:', response.status)
    console.log('[Tipalti API] Token response:', responseText.substring(0, 300))

    if (!response.ok) {
      console.error('[Tipalti API] Token error:', response.status, responseText)
      return null
    }

    const data = JSON.parse(responseText)

    // Cache the token
    tokenCache = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in * 1000),
    }

    console.log('[Tipalti API] Token obtained successfully, expires in:', data.expires_in, 'seconds')
    return data.access_token
  } catch (error) {
    console.error('[Tipalti API] Error getting access token:', error)
    return null
  }
}

/**
 * Get all payments (for admin dashboard)
 */
export async function getAllPayments(): Promise<TipaltiPayment[]> {
  const token = await getAccessToken()
  console.log('[Tipalti API] getAllPayments - token obtained:', !!token)
  if (!token) return []

  try {
    const url = `${TIPALTI_CONFIG.apiBaseUrl}/payments`
    console.log('[Tipalti API] Fetching payments from:', url)

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })

    console.log('[Tipalti API] Payments response status:', response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('[Tipalti API] Payments error:', response.status, errorText)
      return []
    }

    const data = await response.json()
    console.log('[Tipalti API] Payments raw response keys:', Object.keys(data))
    console.log('[Tipalti API] Payments raw response preview:', JSON.stringify(data).substring(0, 500))

    const payments = data.items || data.payments || data.data || (Array.isArray(data) ? data : [])
    console.log('[Tipalti API] Payments found:', payments.length)

    return payments.map((p: any, i: number) => normalizePayment(p, i))
  } catch (error) {
    console.error('[Tipalti API] Error getting payments:', error)
    return []
  }
}

/**
 * Get payments for specific payee IDs (for partner portals)
 * First tries to fetch payments per payee, then falls back to filtering all payments
 */
export async function getPaymentsForPayees(payeeIds: string[]): Promise<TipaltiPayment[]> {
  console.log('[Tipalti API] getPaymentsForPayees called with:', payeeIds)
  if (!payeeIds.length) return []

  const token = await getAccessToken()
  console.log('[Tipalti API] getPaymentsForPayees - token obtained:', !!token)
  if (!token) return []

  const allPayments: TipaltiPayment[] = []

  // Fetch payments for each payee
  for (const payeeId of payeeIds) {
    try {
      const url = `${TIPALTI_CONFIG.apiBaseUrl}/payees/${encodeURIComponent(payeeId)}/payments`
      console.log(`[Tipalti API] Fetching payments for ${payeeId} from:`, url)

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })

      console.log(`[Tipalti API] Payments for ${payeeId} status:`, response.status)

      if (response.ok) {
        const data = await response.json()
        console.log(`[Tipalti API] Payments for ${payeeId} raw:`, JSON.stringify(data).substring(0, 300))
        const payments = data.items || data.payments || data.data || (Array.isArray(data) ? data : [])
        console.log(`[Tipalti API] Payments for ${payeeId} count:`, payments.length)
        allPayments.push(...payments.map((p: any, i: number) => normalizePayment(p, i, payeeId)))
      } else {
        const errorText = await response.text()
        console.log(`[Tipalti API] No payments for ${payeeId}:`, response.status, errorText.substring(0, 200))
      }
    } catch (error) {
      console.error(`[Tipalti API] Error getting payments for ${payeeId}:`, error)
    }
  }

  console.log('[Tipalti API] Payments found:', allPayments.length)

  // If no payments found via payee endpoint, try filtering from all payments
  if (allPayments.length === 0) {
    console.log('[Tipalti API] No payments from payee endpoints, trying getAllPayments...')
    const allPaymentsData = await getAllPayments()

    // Log available payee IDs for debugging
    const availablePayeeIds = [...new Set(allPaymentsData.map(p => p.payee_id))]
    const availableRefCodes = [...new Set(allPaymentsData.map(p => p.ref_code).filter(Boolean))]
    console.log('[Tipalti API] Looking for payeeIds:', payeeIds)
    console.log('[Tipalti API] Available payee_ids in all payments:', availablePayeeIds)
    console.log('[Tipalti API] Available ref_codes in all payments:', availableRefCodes)

    // Match by payee_id OR ref_code (Tipalti may use either field)
    const filtered = allPaymentsData.filter(p =>
      payeeIds.includes(p.payee_id) ||
      (p.ref_code && payeeIds.includes(p.ref_code))
    )
    console.log('[Tipalti API] Filtered payments count:', filtered.length)
    return filtered
  }

  // Sort by date descending
  allPayments.sort((a, b) =>
    new Date(b.paid_at || b.submitted_at || 0).getTime() -
    new Date(a.paid_at || a.submitted_at || 0).getTime()
  )

  return allPayments
}

/**
 * Get all payees (for admin dashboard)
 */
export async function getAllPayees(): Promise<TipaltiPayee[]> {
  const token = await getAccessToken()
  console.log('[Tipalti API] getAllPayees - token obtained:', !!token)
  if (!token) return []

  try {
    const url = `${TIPALTI_CONFIG.apiBaseUrl}/payees`
    console.log('[Tipalti API] Fetching payees from:', url)

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })

    console.log('[Tipalti API] Payees response status:', response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('[Tipalti API] Payees error:', response.status, errorText)
      return []
    }

    const data = await response.json()
    console.log('[Tipalti API] Payees raw response keys:', Object.keys(data))
    console.log('[Tipalti API] Payees raw response preview:', JSON.stringify(data).substring(0, 500))

    const payees = data.items || data.payees || data.data || (Array.isArray(data) ? data : [])
    console.log('[Tipalti API] Payees found:', payees.length)

    if (payees.length > 0) {
      console.log('[Tipalti API] First payee sample:', JSON.stringify(payees[0]).substring(0, 300))
    }

    return payees.map((p: any) => normalizePayee(p))
  } catch (error) {
    console.error('[Tipalti API] Error getting payees:', error)
    return []
  }
}

/**
 * Get single payee details
 */
export async function getPayeeDetails(payeeId: string): Promise<TipaltiPayee | null> {
  const token = await getAccessToken()
  if (!token) return null

  try {
    const url = `${TIPALTI_CONFIG.apiBaseUrl}/payees/${encodeURIComponent(payeeId)}`
    console.log(`[Tipalti API] Fetching payee ${payeeId} from:`, url)

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })

    console.log(`[Tipalti API] Payee ${payeeId} response status:`, response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[Tipalti API] Payee ${payeeId} error:`, response.status, errorText)
      return null
    }

    const data = await response.json()
    console.log(`[Tipalti API] Payee ${payeeId} raw:`, JSON.stringify(data).substring(0, 300))
    return normalizePayee(data)
  } catch (error) {
    console.error(`[Tipalti API] Error getting payee ${payeeId}:`, error)
    return null
  }
}

/**
 * Normalize a single payment from Tipalti API response format
 */
function normalizePayment(p: any, index: number, defaultPayeeId?: string): TipaltiPayment {
  return {
    id: p.id || p.paymentId || p.refCode || `payment-${index}`,
    payee_id: p.payeeId || p.payee_id || p.idap || defaultPayeeId || '',
    amount: parseFloat(p.amount?.amount || p.amountSubmitted?.amount || p.amount || 0),
    currency: p.amount?.currency || p.amountSubmitted?.currency || p.currency || 'USD',
    status: p.status || p.paymentStatus || 'Unknown',
    paid_at: p.paidDate || p.valueDate || p.paid_at || null,
    submitted_at: p.submittedDate || p.createdDate || p.submitted_at || null,
    payment_method: p.paymentMethod || p.payment_method || null,
    ref_code: p.refCode || p.ref_code || p.id || null,
  }
}

/**
 * Normalize a single payee from Tipalti API response format
 */
function normalizePayee(p: any): TipaltiPayee {
  // Debug: log raw payee data to see actual field names from Tipalti API
  console.log('[Tipalti API] Raw payee data fields:', Object.keys(p))
  console.log('[Tipalti API] Raw payee sample:', JSON.stringify(p).substring(0, 500))

  // Try multiple field variations for name (Tipalti API may use different names)
  const name = p.name ||
    p.payeeName ||
    p.alias ||
    p.displayName ||
    `${p.firstName || ''} ${p.lastName || ''}`.trim() ||
    p.companyName ||
    p.company ||
    p.idap ||  // Fall back to payee ID if no name available
    ''

  return {
    payee_id: p.idap || p.payeeId || p.id || '',
    name: name,
    email: p.email || p.emailAddress || '',
    company: p.companyName || p.company || p.alias || null,
    status: p.payeeStatus || p.status || 'Unknown',
    is_payable: p.isPayable === true || p.is_payable === true,
    payment_method: p.preferredPayerPaymentMethod || p.paymentMethod || null,
  }
}

/**
 * Calculate totals for a set of payments
 */
export function calculatePaymentTotals(payments: TipaltiPayment[]) {
  const paidPayments = payments.filter(p =>
    ['paid', 'completed'].includes(p.status.toLowerCase())
  )
  const pendingPayments = payments.filter(p =>
    ['pending', 'processing', 'deferred'].includes(p.status.toLowerCase())
  )

  return {
    totalPaid: paidPayments.reduce((sum, p) => sum + p.amount, 0),
    totalPending: pendingPayments.reduce((sum, p) => sum + p.amount, 0),
    paidCount: paidPayments.length,
    pendingCount: pendingPayments.length,
    lastPayment: paidPayments[0] || null,
  }
}
