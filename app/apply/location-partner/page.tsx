'use client'

import { Suspense } from 'react'
import DynamicApplyForm from '@/components/apply/DynamicApplyForm'

export default function LocationPartnerApplyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0F2C]" />}>
      <DynamicApplyForm
        partnerType="location_partner"
        submitUrl="/api/pipeline/partners"
        title="Location Partner Application"
        subtitle="Turn your venue's WiFi into a revenue stream"
      />
    </Suspense>
  )
}
