// lib/tipalti-rest.ts
// Tipalti REST API Integration - Uses OAuth 2.0 (same as tipalti-api.ts)
import { getAccessToken } from './tipalti-api'

const TIPALTI_BASE_URL = process.env.TIPALTI_ENVIRONMENT === 'production'
  ? 'https://api-p.tipalti.com/api/v1'
  : 'https://api-p.sandbox.tipalti.com/api/v1'

async function getHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken()
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface CreatePayeeParams {
  payeeId: string
  name: string
  email: string
  entityType: 'Individual' | 'Company' | 'LLC' | 'Corporation' | 'Partnership'
  address?: { street1?: string; city?: string; state?: string; zip?: string; country?: string }
}

export async function createPayee(params: CreatePayeeParams) {
  try {
    const headers = await getHeaders()
    const payload = JSON.stringify({
      idap: params.payeeId,
      alias: params.name,
      email: params.email,
      payeeEntityType: params.entityType,
      payeeName: params.name,
      street1: params.address?.street1 || '',
      city: params.address?.city || '',
      state: params.address?.state || '',
      zip: params.address?.zip || '',
      country: params.address?.country || 'US',
    })
    const response = await fetch(`${TIPALTI_BASE_URL}/payees`, {
      method: 'POST',
      headers,
      body: payload,
    })
    if (!response.ok) return { success: false, error: await response.text() }
    return { success: true, data: await response.json() }
  } catch (error) {
    console.error('[Tipalti REST] createPayee error:', error)
    return { success: false, error: String(error) }
  }
}

export async function getPayee(payeeId: string) {
  try {
    const headers = await getHeaders()
    console.log('[Tipalti REST] getPayee:', payeeId)
    const response = await fetch(`${TIPALTI_BASE_URL}/payees/${encodeURIComponent(payeeId)}`, {
      headers,
    })
    console.log('[Tipalti REST] getPayee response status:', response.status)
    if (!response.ok) {
      const errorText = await response.text()
      console.log('[Tipalti REST] getPayee error:', errorText)
      return { success: false, error: errorText }
    }
    const data = await response.json()
    console.log('[Tipalti REST] getPayee data:', JSON.stringify(data).substring(0, 200))
    return { success: true, data }
  } catch (error) {
    console.error('[Tipalti REST] getPayee error:', error)
    return { success: false, error: String(error) }
  }
}

export async function getPayeeStatus(payeeId: string) {
  const result = await getPayee(payeeId)
  if (!result.success) return result
  return {
    success: true,
    status: result.data?.payeeStatus || result.data?.status || 'unknown',
    isPayable: result.data?.isPayable || false,
    paymentMethod: result.data?.preferredPayerPaymentMethod || result.data?.paymentMethod || null,
  }
}

export interface CreateBillParams {
  payeeId: string
  invoiceNumber: string
  amount: number
  currency?: string
  description?: string
  dueDate?: Date
}

export async function createBill(params: CreateBillParams) {
  try {
    const headers = await getHeaders()
    const dueDate = params.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    const payload = JSON.stringify({
      idap: params.payeeId,
      invoiceRefCode: params.invoiceNumber,
      invoiceDate: new Date().toISOString().split('T')[0],
      invoiceDueDate: dueDate.toISOString().split('T')[0],
      currency: params.currency || 'USD',
      invoiceLines: [{ amount: params.amount, description: params.description || 'Partner Commission Payment' }],
    })
    const response = await fetch(`${TIPALTI_BASE_URL}/bills`, {
      method: 'POST',
      headers,
      body: payload,
    })
    if (!response.ok) return { success: false, error: await response.text() }
    return { success: true, data: await response.json() }
  } catch (error) {
    console.error('[Tipalti REST] createBill error:', error)
    return { success: false, error: String(error) }
  }
}

export async function getPaymentHistory(payeeId: string) {
  try {
    const headers = await getHeaders()
    console.log('[Tipalti REST] getPaymentHistory for:', payeeId)
    const response = await fetch(`${TIPALTI_BASE_URL}/payees/${encodeURIComponent(payeeId)}/payments`, {
      headers,
    })
    console.log('[Tipalti REST] getPaymentHistory response status:', response.status)
    if (!response.ok) {
      const errorText = await response.text()
      console.log('[Tipalti REST] getPaymentHistory error:', errorText)
      return { success: false, error: errorText, payments: [] }
    }
    const data = await response.json()
    console.log('[Tipalti REST] getPaymentHistory raw:', JSON.stringify(data).substring(0, 300))

    // Normalize payments to expected format
    const rawPayments = data.items || data.payments || data.data || (Array.isArray(data) ? data : [])
    const payments = rawPayments.map((p: any) => ({
      id: p.id || p.paymentId || p.refCode,
      amount: parseFloat(p.amount?.amount || p.amountSubmitted?.amount || p.amount || 0),
      currency: p.amount?.currency || p.amountSubmitted?.currency || p.currency || 'USD',
      status: p.status || p.paymentStatus || 'Unknown',
      paymentDate: p.paidDate || p.valueDate || p.paid_at || p.submittedDate || null,
      refCode: p.refCode || p.ref_code || p.id || null,
    }))

    console.log('[Tipalti REST] getPaymentHistory normalized:', payments.length, 'payments')
    return { success: true, payments }
  } catch (error) {
    console.error('[Tipalti REST] getPaymentHistory error:', error)
    return { success: false, error: String(error), payments: [] }
  }
}

export async function getBills(payeeId: string) {
  try {
    const headers = await getHeaders()
    console.log('[Tipalti REST] getBills for:', payeeId)
    const response = await fetch(`${TIPALTI_BASE_URL}/payees/${encodeURIComponent(payeeId)}/bills`, {
      headers,
    })
    console.log('[Tipalti REST] getBills response status:', response.status)
    if (!response.ok) {
      const errorText = await response.text()
      console.log('[Tipalti REST] getBills error:', errorText)
      return { success: false, error: errorText, bills: [] }
    }
    const data = await response.json()
    console.log('[Tipalti REST] getBills raw:', JSON.stringify(data).substring(0, 300))

    // Normalize bills to expected format
    const rawBills = data.items || data.bills || data.data || (Array.isArray(data) ? data : [])
    const bills = rawBills.map((b: any) => ({
      id: b.id || b.invoiceRefCode,
      invoiceNumber: b.invoiceRefCode || b.invoiceNumber || b.id,
      amount: parseFloat(b.amount?.amount || b.amount || 0),
      currency: b.amount?.currency || b.currency || 'USD',
      status: b.status || b.invoiceStatus || 'Unknown',
      dueDate: b.invoiceDueDate || b.dueDate || null,
    }))

    console.log('[Tipalti REST] getBills normalized:', bills.length, 'bills')
    return { success: true, bills }
  } catch (error) {
    console.error('[Tipalti REST] getBills error:', error)
    return { success: false, error: String(error), bills: [] }
  }
}
