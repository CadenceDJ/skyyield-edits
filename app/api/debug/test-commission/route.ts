import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET() {
  const results: Record<string, any> = {
    timestamp: new Date().toISOString(),
    supabaseConnection: null,
    commissionRunsTable: null,
    locationPartnersTable: null,
  }

  try {
    // Test 1: Check Supabase connection
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !supabaseKey) {
      results.supabaseConnection = {
        success: false,
        error: 'Missing environment variables',
        details: {
          hasUrl: !!supabaseUrl,
          hasKey: !!supabaseKey,
        },
      }
      return NextResponse.json(results, { status: 500 })
    }

    const supabase = createClient(supabaseUrl, supabaseKey)
    results.supabaseConnection = { success: true }

    // Test 2: Check commission_runs table
    try {
      const { data: commissionRuns, error: commissionError } = await supabase
        .from('commission_runs')
        .select('id, status, created_at')
        .limit(5)

      if (commissionError) {
        results.commissionRunsTable = {
          success: false,
          error: commissionError.message,
          code: commissionError.code,
          details: commissionError.details,
        }
      } else {
        results.commissionRunsTable = {
          success: true,
          rowCount: commissionRuns?.length || 0,
          sample: commissionRuns,
        }
      }
    } catch (err: any) {
      results.commissionRunsTable = {
        success: false,
        error: err.message,
        stack: err.stack,
      }
    }

    // Test 3: Check location_partners table for active partners
    try {
      const { data: partners, error: partnersError } = await supabase
        .from('location_partners')
        .select('id, name, status, commission_rate')
        .eq('status', 'active')
        .limit(5)

      if (partnersError) {
        results.locationPartnersTable = {
          success: false,
          error: partnersError.message,
          code: partnersError.code,
          details: partnersError.details,
        }
      } else {
        results.locationPartnersTable = {
          success: true,
          activePartnerCount: partners?.length || 0,
          sample: partners,
        }
      }
    } catch (err: any) {
      results.locationPartnersTable = {
        success: false,
        error: err.message,
        stack: err.stack,
      }
    }

    const allSuccessful =
      results.supabaseConnection?.success &&
      results.commissionRunsTable?.success &&
      results.locationPartnersTable?.success

    return NextResponse.json(results, { status: allSuccessful ? 200 : 500 })
  } catch (err: any) {
    return NextResponse.json(
      {
        ...results,
        fatalError: {
          message: err.message,
          stack: err.stack,
        },
      },
      { status: 500 }
    )
  }
}
