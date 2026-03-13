// app/api/admin/payments/route.ts
// Admin payments API - fetches payees and payments
// NOTE: Currently using Tipalti API for legacy support. Migrating to Trolley.
// TODO: Update imports to use @/lib/trolley-api when Trolley API equivalents are ready
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import {
  getAllPayments,
  getAllPayees,
  calculatePaymentTotals,
  TipaltiPayment,
} from '@/lib/tipalti-api'

// Get partner type from payee ID prefix
function getPartnerType(payeeId: string): string {
  if (payeeId.startsWith('LP-')) return 'Location Partner'
  if (payeeId.startsWith('RP-')) return 'Referral Partner'
  if (payeeId.startsWith('CP-')) return 'Channel Partner'
  if (payeeId.startsWith('REL-')) return 'Relationship Partner'
  if (payeeId.startsWith('CON-')) return 'Contractor'
  return 'Partner'
}

export async function GET(_request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch real data from Tipalti REST API
    const [allPayments, allPayees] = await Promise.all([
      getAllPayments(),
      getAllPayees(),
    ])

    console.log('[Admin Payments] Fetched from Tipalti REST API:', {
      payments: allPayments.length,
      payees: allPayees.length,
    })

    // Group payments by payee
    const paymentsByPayee = new Map<string, TipaltiPayment[]>()
    for (const payment of allPayments) {
      const payeeId = payment.payee_id
      if (!paymentsByPayee.has(payeeId)) {
        paymentsByPayee.set(payeeId, [])
      }
      paymentsByPayee.get(payeeId)!.push(payment)
    }

    // Build payee list with payment totals
    const payees = allPayees.map(payee => {
      const payments = paymentsByPayee.get(payee.payee_id) || []
      const totals = calculatePaymentTotals(payments)

      return {
        payeeId: payee.payee_id,
        name: payee.name,
        email: payee.email,
        company: payee.company,
        paymentMethod: payee.payment_method || 'ACH',
        payeeStatus: payee.status,
        isPayable: payee.is_payable,
        totalPaid: totals.totalPaid,
        pendingAmount: totals.totalPending,
        lastPaymentDate: totals.lastPayment?.paid_at || null,
        lastPaymentAmount: totals.lastPayment?.amount || null,
        payments: payments.map(p => ({
          refCode: p.ref_code,
          amount: p.amount,
          status: p.status,
          paidAt: p.paid_at,
        })),
        invoices: [],
        partnerType: getPartnerType(payee.payee_id),
      }
    })

    // Sort by total paid descending, then by name
    payees.sort((a, b) => {
      if (b.totalPaid !== a.totalPaid) return b.totalPaid - a.totalPaid
      return a.name.localeCompare(b.name)
    })

    // Calculate summary
    const summary = {
      totalPayees: payees.length,
      totalPaid: payees.reduce((sum, p) => sum + p.totalPaid, 0),
      totalPending: payees.reduce((sum, p) => sum + p.pendingAmount, 0),
      payableCount: payees.filter(p => p.isPayable).length,
    }

    return NextResponse.json({
      success: true,
      payees,
      summary,
    })

  } catch (error) {
    console.error('Admin payments error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to load payment data',
      details: String(error),
      payees: [],
      summary: {
        totalPayees: 0,
        totalPaid: 0,
        totalPending: 0,
        payableCount: 0,
      }
    }, { status: 500 })
  }
}
