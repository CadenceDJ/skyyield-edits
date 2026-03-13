import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { auth } from '@clerk/nextjs/server'
import { isTrolleyConfigured } from '@/lib/trolley-api'
import crypto from 'crypto'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: user } = await supabase.from('users').select('roles').eq('clerk_user_id', userId).single()
    if (!user?.roles?.includes('admin')) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })

    const results: any = {
      timestamp: new Date().toISOString(),
      checks: {}
    }

    // Check 1: Environment variables
    results.checks.envVars = {
      TROLLEY_ACCESS_KEY: !!process.env.TROLLEY_ACCESS_KEY,
      TROLLEY_SECRET_KEY: !!process.env.TROLLEY_SECRET_KEY,
      TROLLEY_API_URL: process.env.TROLLEY_API_URL || 'not set',
      TROLLEY_WIDGET_URL: process.env.TROLLEY_WIDGET_URL || 'not set',
      TROLLEY_WEBHOOK_SECRET_RECIPIENT: !!process.env.TROLLEY_WEBHOOK_SECRET_RECIPIENT,
      TROLLEY_WEBHOOK_SECRET_PAYMENT: !!process.env.TROLLEY_WEBHOOK_SECRET_PAYMENT,
      TROLLEY_WEBHOOK_SECRET_BATCH: !!process.env.TROLLEY_WEBHOOK_SECRET_BATCH,
      CRON_SECRET: !!process.env.CRON_SECRET
    }

    // Check 2: API configured
    results.checks.apiConfigured = isTrolleyConfigured()

    // Check 3: Test API connection (get balances)
    if (isTrolleyConfigured()) {
      try {
        const accessKey = process.env.TROLLEY_ACCESS_KEY!
        const secretKey = process.env.TROLLEY_SECRET_KEY!
        const apiUrl = process.env.TROLLEY_API_URL || 'https://api.trolley.com/v1'
        
        const timestamp = Math.floor(Date.now() / 1000).toString()
        const path = '/v1/balances'
        const stringToSign = timestamp + '\n' + 'GET' + '\n' + path + '\n' + '\n'
        
        const hmac = crypto.createHmac('sha256', secretKey)
        hmac.update(stringToSign)
        const signature = hmac.digest('hex')

        const response = await fetch(`${apiUrl}/balances`, {
          method: 'GET',
          headers: {
            'Authorization': `prsign ${accessKey}:${signature}`,
            'X-PR-Timestamp': timestamp,
            'Content-Type': 'application/json'
          }
        })

        const data = await response.json()
        
        if (data.ok) {
          results.checks.apiConnection = {
            status: 'success',
            balances: data.balances
          }
        } else {
          results.checks.apiConnection = {
            status: 'error',
            error: data.errors?.[0]?.message || 'Unknown error'
          }
        }
      } catch (err: any) {
        results.checks.apiConnection = {
          status: 'error',
          error: err.message
        }
      }
    } else {
      results.checks.apiConnection = {
        status: 'skipped',
        reason: 'API not configured'
      }
    }

    // Overall status
    results.overallStatus = 
      results.checks.envVars.TROLLEY_ACCESS_KEY && 
      results.checks.envVars.TROLLEY_SECRET_KEY &&
      results.checks.apiConnection?.status === 'success'
        ? 'ready'
        : 'needs_configuration'

    return NextResponse.json(results)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
