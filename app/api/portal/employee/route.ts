// app/api/portal/employee/route.ts
// Updated to support admin impersonation via cookies
import { NextRequest, NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    // Check for preview mode with partnerId parameter
    const { searchParams } = new URL(request.url)
    const previewPartnerId = searchParams.get('partnerId')

    // PREVIEW MODE: Admin requesting specific employee's data
    if (previewPartnerId) {
      const { userId: currentClerkId } = await auth()

      if (!currentClerkId) {
        console.log('[employee API] Preview mode attempted without auth')
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      }

      const { data: requester } = await supabase
        .from('users')
        .select('is_admin, email')
        .eq('clerk_id', currentClerkId)
        .single()

      if (!requester?.is_admin) {
        console.log('[employee API] Non-admin attempted preview access:', requester?.email)
        return NextResponse.json({ error: 'Unauthorized - Admin only' }, { status: 403 })
      }

      console.log('[employee API] Admin preview mode for employee:', previewPartnerId, 'by:', requester.email)

      const { data: employee, error: employeeError } = await supabase
        .from('employees')
        .select('*')
        .eq('id', previewPartnerId)
        .single()

      if (employeeError || !employee) {
        console.log('[employee API] Employee not found:', previewPartnerId, employeeError?.message)
        return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
      }

      // Fetch manager info if exists
      let manager = null
      if (employee.reports_to) {
        const { data } = await supabase
          .from('employees')
          .select('id, first_name, last_name, job_title, email')
          .eq('id', employee.reports_to)
          .single()
        manager = data
      }

      // Fetch writeups for this employee
      const { data: writeups } = await supabase
        .from('employee_writeups')
        .select('*')
        .eq('employee_id', employee.id)
        .order('writeup_date', { ascending: false })

      // Fetch tasks assigned to this employee
      const { data: tasks } = await supabase
        .from('tasks')
        .select('*')
        .eq('assigned_to', employee.user_id)
        .order('due_date', { ascending: true })
        .limit(20)

      console.log('[employee API] Preview mode returning data:', {
        employeeId: employee.id,
        employeeName: `${employee.first_name} ${employee.last_name}`,
        tasks: tasks?.length || 0,
      })

      return NextResponse.json({
        success: true,
        isPreviewMode: true,
        employee: {
          id: employee.id,
          employee_id: employee.employee_id,
          first_name: employee.first_name,
          last_name: employee.last_name,
          email: employee.email,
          phone: employee.phone,
          job_title: employee.job_title,
          department: employee.department,
          employment_type: employee.employment_type,
          status: employee.status,
          start_date: employee.start_date,
          salary: employee.salary,
          pay_frequency: employee.pay_frequency,
          offer_letter_status: employee.offer_letter_status,
          non_compete_status: employee.non_compete_status,
          nda_status: employee.nda_status,
          writeup_count: employee.writeup_count,
          last_writeup_date: employee.last_writeup_date,
        },
        manager,
        writeups: writeups || [],
        tasks: tasks || [],
        _debug: {
          isPreviewMode: true,
          previewPartnerId,
          adminEmail: requester.email,
        }
      })
    }

    // NORMAL MODE: Check for impersonation cookies first
    const cookieStore = await cookies()
    const impersonateUserId = cookieStore.get('impersonate_user_id')?.value
    const impersonatePartnerId = cookieStore.get('impersonate_partner_id')?.value
    const originalAdminClerkId = cookieStore.get('original_admin_clerk_id')?.value

    let employee = null
    let userEmail: string | undefined
    let effectiveUserId: string | undefined
    let isImpersonating = false

    // If impersonating, verify admin and use impersonated employee
    if (impersonateUserId && originalAdminClerkId) {
      isImpersonating = true
      const { userId: currentClerkId } = await auth()

      // Verify the current session is the original admin
      if (currentClerkId !== originalAdminClerkId) {
        return NextResponse.json({
          success: false,
          error: 'Invalid impersonation session'
        }, { status: 401 })
      }

      // Verify original user is still an admin
      const { data: adminCheck } = await supabase
        .from('users')
        .select('is_admin')
        .eq('clerk_id', originalAdminClerkId)
        .single()

      if (!adminCheck?.is_admin) {
        return NextResponse.json({
          success: false,
          error: 'Admin privileges required'
        }, { status: 403 })
      }

      // If we have a partner ID cookie, fetch that employee directly
      if (impersonatePartnerId) {
        const { data } = await supabase
          .from('employees')
          .select('*')
          .eq('id', impersonatePartnerId)
          .single()
        employee = data
      }

      // If no employee found via ID, try to find via impersonated user
      if (!employee && impersonateUserId) {
        const { data: impersonatedUser } = await supabase
          .from('users')
          .select('id, email, employee_id')
          .eq('id', impersonateUserId)
          .single()

        if (impersonatedUser) {
          userEmail = impersonatedUser.email
          effectiveUserId = impersonatedUser.id

          if (impersonatedUser.employee_id) {
            const { data } = await supabase
              .from('employees')
              .select('*')
              .eq('id', impersonatedUser.employee_id)
              .single()
            employee = data
          }

          // Fallback: try by email
          if (!employee && userEmail) {
            const { data: emailMatch } = await supabase
              .from('employees')
              .select('*')
              .eq('email', userEmail)
              .single()
            employee = emailMatch
          }
        }
      }
    } else {
      // Normal auth flow - not impersonating
      const { userId } = await auth()
      const user = await currentUser()

      if (!userId || !user) {
        return NextResponse.json({
          success: false,
          error: 'Not authenticated'
        }, { status: 401 })
      }

      userEmail = user.emailAddresses[0]?.emailAddress

      // Find user in users table
      const { data: userData } = await supabase
        .from('users')
        .select('id, employee_id')
        .eq('clerk_id', userId)
        .single()

      effectiveUserId = userData?.id

      if (userData?.employee_id) {
        const { data } = await supabase
          .from('employees')
          .select('*')
          .eq('id', userData.employee_id)
          .single()
        employee = data
      }

      if (!employee && userEmail) {
        const { data } = await supabase
          .from('employees')
          .select('*')
          .eq('email', userEmail)
          .single()
        employee = data

        // Auto-link if found by email
        if (employee && userData?.id && !employee.user_id) {
          await supabase
            .from('employees')
            .update({ user_id: userData.id })
            .eq('id', employee.id)

          await supabase
            .from('users')
            .update({ employee_id: employee.id })
            .eq('id', userData.id)
        }
      }
    }

    if (!employee) {
      return NextResponse.json({
        success: false,
        error: 'No employee account found for this user'
      }, { status: 404 })
    }

    // Fetch manager info if exists
    let manager = null
    if (employee.reports_to) {
      const { data } = await supabase
        .from('employees')
        .select('id, first_name, last_name, job_title, email')
        .eq('id', employee.reports_to)
        .single()
      manager = data
    }

    // Fetch writeups for this employee
    const { data: writeups } = await supabase
      .from('employee_writeups')
      .select('*')
      .eq('employee_id', employee.id)
      .order('writeup_date', { ascending: false })

    // Fetch tasks assigned to this employee
    const { data: tasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('assigned_to', effectiveUserId)
      .order('due_date', { ascending: true })
      .limit(20)

    return NextResponse.json({
      success: true,
      employee: {
        id: employee.id,
        employee_id: employee.employee_id,
        first_name: employee.first_name,
        last_name: employee.last_name,
        email: employee.email,
        phone: employee.phone,
        job_title: employee.job_title,
        department: employee.department,
        employment_type: employee.employment_type,
        status: employee.status,
        start_date: employee.start_date,
        salary: employee.salary,
        pay_frequency: employee.pay_frequency,
        // Document statuses
        offer_letter_status: employee.offer_letter_status,
        non_compete_status: employee.non_compete_status,
        nda_status: employee.nda_status,
        // Writeup info
        writeup_count: employee.writeup_count,
        last_writeup_date: employee.last_writeup_date,
      },
      manager,
      writeups: writeups || [],
      tasks: tasks || [],
      _debug: {
        isImpersonating,
        effectiveUserId: effectiveUserId || null,
        partnerIdUsed: employee.id,
        recordCounts: {
          writeups: writeups?.length || 0,
          tasks: tasks?.length || 0,
          hasManager: !!manager,
        }
      }
    })

  } catch (error) {
    console.error('Employee portal error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 })
  }
}
