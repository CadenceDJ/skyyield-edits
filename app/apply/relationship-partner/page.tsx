'use client'

import { Suspense } from 'react'
import DynamicApplyForm from '@/components/apply/DynamicApplyForm'

export default function RelationshipPartnerApplyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0F2C]" />}>
      <DynamicApplyForm
        partnerType="relationship_partner"
        submitUrl="/api/pipeline/relationship-partners"
        title="Relationship Partner Application"
        subtitle="Leverage your network to create mutual value"
      />
    </Suspense>
  )
}
