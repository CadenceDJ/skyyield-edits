'use client'

import { Suspense } from 'react'
import DynamicApplyForm from '@/components/apply/DynamicApplyForm'

export default function ChannelPartnerApplyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0F2C]" />}>
      <DynamicApplyForm
        partnerType="channel_partner"
        submitUrl="/api/pipeline/channel-partners"
        title="Channel Partner Application"
        subtitle="Build a business around SkyYield's WiFi infrastructure"
      />
    </Suspense>
  )
}
