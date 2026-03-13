'use client'

import { Suspense } from 'react'
import DynamicApplyForm from '@/components/apply/DynamicApplyForm'

export default function ReferralPartnerApplyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0F2C]" />}>
      <DynamicApplyForm
        partnerType="referral_partner"
        submitUrl="/api/pipeline/referral-partners"
        title="Referral Partner Application"
        subtitle="Earn commissions by connecting venues to SkyYield"
      />
    </Suspense>
  )
}
