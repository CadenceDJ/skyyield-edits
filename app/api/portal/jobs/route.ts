import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const partnerId = searchParams.get('partnerId')
    const status = searchParams.get('status')

    // Get the current user to find their partner record
    const { data: user } = await supabase
      .from('users')
      .select('id, user_type, user_roles')
      .eq('clerk_id', userId)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Determine which contractor/employee ID to filter by
    let contractorId: string | null = null
    let employeeId: string | null = null

    if (partnerId) {
      // Admin preview mode - use provided partnerId
      contractorId = partnerId
      employeeId = partnerId
    } else {
      // Find the user's contractor or employee record
      const { data: contractor } = await supabase
        .from('contractors')
        .select('id')
        .eq('clerk_user_id', userId)
        .single()

      if (contractor) {
        contractorId = contractor.id
      }

      const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('clerk_user_id', userId)
        .single()

      if (employee) {
        employeeId = employee.id
      }
    }

    // Build query - fetch from jobs table
    let query = supabase
      .from('jobs')
      .select(`
        *,
        venue:venues(venue_name, address_line_1, city, state, site_contact_name, site_contact_phone),
        location_partner:location_partners(company_legal_name, dba_name)
      `)
      .order('scheduled_date', { ascending: true, nullsFirst: false })

    // Filter by contractor or employee
    if (contractorId) {
      query = query.eq('contractor_id', contractorId)
    } else if (employeeId) {
      query = query.eq('assigned_to', employeeId)
    } else {
      // No partner ID found - return empty
      return NextResponse.json({
        success: true,
        jobs: [],
        stats: { upcoming: 0, inProgress: 0, completed: 0, totalEarnings: 0, pendingPayment: 0 }
      })
    }

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    const { data: jobs, error } = await query

    if (error) {
      console.error('Error fetching jobs:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Also fetch admin_tasks assigned to this user that are job-related
    const taskPartnerId = contractorId || employeeId
    const partnerType = contractorId ? 'contractor' : 'employee'

    let tasks: any[] = []
    if (taskPartnerId) {
      const { data: assignedTasks } = await supabase
        .from('admin_tasks')
        .select('*')
        .or(`metadata->>assigned_to.eq.${taskPartnerId},partner_id.eq.${taskPartnerId}`)
        .in('source', ['device_received', 'post_install_setup', 'loi_device_purchase'])
        .neq('status', 'completed')
        .order('created_at', { ascending: false })

      tasks = assignedTasks || []
    }

    // Calculate stats
    const allJobs = jobs || []
    const stats = {
      upcoming: allJobs.filter(j => ['pending', 'assigned', 'scheduled'].includes(j.status)).length,
      inProgress: allJobs.filter(j => j.status === 'in_progress').length,
      completed: allJobs.filter(j => j.status === 'completed').length,
      totalEarnings: allJobs.filter(j => j.payment_status === 'paid').reduce((sum, j) => sum + (j.payment_amount || 0), 0),
      pendingPayment: allJobs.filter(j => j.payment_status === 'pending' && j.status === 'completed').reduce((sum, j) => sum + (j.payment_amount || 0), 0),
    }

    return NextResponse.json({
      success: true,
      jobs: allJobs,
      tasks,
      stats,
    })
  } catch (error) {
    console.error('Jobs API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH - Update job status (contractor/employee can update their assigned jobs)
export async function PATCH(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { job_id, status, completion_notes } = body

    if (!job_id || !status) {
      return NextResponse.json({ error: 'job_id and status are required' }, { status: 400 })
    }

    const validStatuses = ['in_progress', 'completed', 'cancelled']
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }

    const updateData: Record<string, any> = {
      status,
      updated_at: new Date().toISOString(),
    }

    if (status === 'in_progress') {
      updateData.actual_start = new Date().toISOString()
    }
    if (status === 'completed') {
      updateData.actual_end = new Date().toISOString()
      if (completion_notes) updateData.completion_notes = completion_notes
    }

    const { data, error } = await supabase
      .from('jobs')
      .update(updateData)
      .eq('id', job_id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Log activity
    await supabase.from('activity_log').insert({
      entity_type: 'job',
      entity_id: job_id,
      action: `job_${status}`,
      action_category: 'jobs',
      description: `Job ${data.job_number} marked as ${status}`,
    })

    return NextResponse.json({ success: true, job: data })
  } catch (error) {
    console.error('Jobs PATCH error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
