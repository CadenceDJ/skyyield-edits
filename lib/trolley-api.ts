// lib/trolley-api.ts
// Trolley API Client with HMAC-SHA256 Authentication

import crypto from 'crypto'

const TROLLEY_ACCESS_KEY = process.env.TROLLEY_ACCESS_KEY || ''
const TROLLEY_SECRET_KEY = process.env.TROLLEY_SECRET_KEY || ''
const TROLLEY_API_URL = process.env.TROLLEY_API_URL || 'https://api.trolley.com/v1'

export class TrolleyError extends Error {
  errors: any[]
  constructor(message: string, errors: any[] = []) {
    super(message)
    this.name = 'TrolleyError'
    this.errors = errors
  }
}

function generateTrolleyAuth(method: string, path: string, body: string = ''): { authorization: string; timestamp: string } {
  const timestamp = Math.floor(Date.now() / 1000).toString()
  const stringToSign = timestamp + '\n' + method + '\n' + path + '\n' + body + '\n'
  const hmac = crypto.createHmac('sha256', TROLLEY_SECRET_KEY)
  hmac.update(stringToSign)
  const signature = hmac.digest('hex')
  return { authorization: `prsign ${TROLLEY_ACCESS_KEY}:${signature}`, timestamp }
}

export async function trolleyRequest(method: string, endpoint: string, body?: object): Promise<any> {
  if (!TROLLEY_ACCESS_KEY || !TROLLEY_SECRET_KEY) {
    throw new TrolleyError('Trolley API credentials not configured')
  }
  const path = `/v1${endpoint}`
  const bodyStr = body ? JSON.stringify(body) : ''
  const { authorization, timestamp } = generateTrolleyAuth(method, path, bodyStr)
  
  const response = await fetch(`${TROLLEY_API_URL}${endpoint}`, {
    method,
    headers: { 'Authorization': authorization, 'X-PR-Timestamp': timestamp, 'Content-Type': 'application/json' },
    body: bodyStr || undefined
  })
  const data = await response.json()
  if (!data.ok) {
    throw new TrolleyError(data.errors?.map((e: any) => e.message).join(', ') || 'Trolley error', data.errors)
  }
  return data
}

export async function createRecipient(data: { type: 'individual' | 'business'; email: string; name: string; referenceId?: string }): Promise<any> {
  return trolleyRequest('POST', '/recipients', data)
}

export async function createBatch(data: { sourceCurrency: string; description?: string }): Promise<any> {
  return trolleyRequest('POST', '/batches', data)
}

export async function addPaymentToBatch(batchId: string, data: { recipient: { id: string }; amount: string; currency: string }): Promise<any> {
  return trolleyRequest('POST', `/batches/${batchId}/payments`, data)
}

export async function processBatch(batchId: string): Promise<any> {
  return trolleyRequest('POST', `/batches/${batchId}/start-processing`)
}

export function generateWidgetUrl(email: string, referenceId: string, options: { products?: string[]; colors?: Record<string, string> } = {}): string {
  const widgetUrl = process.env.TROLLEY_WIDGET_URL || 'https://widget.trolley.com'
  const timestamp = Math.floor(Date.now() / 1000)
  const params = new URLSearchParams({
    ts: timestamp.toString(), key: TROLLEY_ACCESS_KEY, email, refid: referenceId,
    products: (options.products || ['pay', 'tax']).join(','), locale: 'en', hideEmail: 'false'
  })
  if (options.colors) Object.entries(options.colors).forEach(([k, v]) => params.append(`colors.${k}`, v))
  const queryString = params.toString().replace(/\+/g, '%20')
  const hmac = crypto.createHmac('sha256', TROLLEY_SECRET_KEY)
  hmac.update(queryString)
  return `${widgetUrl}?${queryString}&sign=${hmac.digest('hex')}`
}

export function isTrolleyConfigured(): boolean {
  return !!(TROLLEY_ACCESS_KEY && TROLLEY_SECRET_KEY)
}
