'use client'

import { Suspense } from 'react'
import DynamicApplyForm from '@/components/apply/DynamicApplyForm'

export default function ContractorApplyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0F2C]" />}>
      <DynamicApplyForm
        partnerType="contractor"
        submitUrl="/api/pipeline/contractors"
        title="Contractor Application"
        subtitle="Join our network of certified installers"
      />
    </Suspense>
  )
}
