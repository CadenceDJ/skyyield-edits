'use client'

import { useState, useEffect } from 'react'
import {
  CreditCard, CheckCircle, Clock, PauseCircle, XCircle,
  Calendar, Zap, TrendingUp, AlertTriangle, Loader2, ExternalLink
} from 'lucide-react'

interface Subscription {
  id: string
  user_id: string
  plan_type: string
  plan_name: string
  status: string
  amount: number
  currency: string
  interval: string
  calculations_used: number
  calculations_limit: number
  current_period_start: string
  current_period_end: string
  trial_end: string | null
  paused_at: string | null
  paused_until: string | null
  cancel_at_period_end: boolean
  created_at: string
}

interface Plan {
  plan_type: string
  name: string
  description: string
  monthly_price: number
  yearly_price: number
  calculations_limit: number
  features: string[]
  stripe_price_id_monthly: string
  stripe_price_id_yearly: string
}

interface UserSubscriptionProps {
  userId?: string
  onSubscriptionChange?: () => void
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  active: { label: 'Active', color: 'text-green-400', icon: CheckCircle },
  trialing: { label: 'Trial', color: 'text-blue-400', icon: Clock },
  paused: { label: 'Paused', color: 'text-yellow-400', icon: PauseCircle },
  canceled: { label: 'Canceled', color: 'text-gray-400', icon: XCircle },
  past_due: { label: 'Past Due', color: 'text-red-400', icon: AlertTriangle },
}

export default function UserSubscription({ userId, onSubscriptionChange }: UserSubscriptionProps) {
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [billingInterval, setBillingInterval] = useState<'month' | 'year'>('month')
  const [showPauseOptions, setShowPauseOptions] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)

  useEffect(() => {
    if (userId) {
      loadSubscription()
    }
  }, [userId])

  const loadSubscription = async () => {
    try {
      setLoading(true)

      // Get subscription
      const subRes = await fetch(`/api/subscriptions?userId=${userId}`)
      const subData = await subRes.json()
      if (subData.success) {
        setSubscription(subData.subscription)
      }

      // Get plans
      const plansRes = await fetch('/api/subscriptions?isAdmin=true')
      const plansData = await plansRes.json()
      if (plansData.plans) {
        setPlans(plansData.plans)
      }

      // Notify parent of subscription change
      onSubscriptionChange?.()
    } catch (err) {
      console.error('Failed to load subscription:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSubscribe = async (planType: string, priceId: string) => {
    setActionLoading(true)
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_checkout',
          userId,
          planType,
          priceId,
        })
      })

      const data = await res.json()
      if (data.sessionUrl) {
        window.location.href = data.sessionUrl
      }
    } catch (err) {
      console.error('Failed to create checkout:', err)
    } finally {
      setActionLoading(false)
    }
  }

  const handlePause = async (days: number) => {
    if (!subscription) return
    setActionLoading(true)

    const pauseUntil = new Date()
    pauseUntil.setDate(pauseUntil.getDate() + days)

    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pause',
          subscriptionId: subscription.id,
          pauseUntil: pauseUntil.toISOString(),
          reason: 'User requested'
        })
      })

      if (res.ok) {
        loadSubscription()
        setShowPauseOptions(false)
      }
    } catch (err) {
      console.error('Failed to pause subscription:', err)
    } finally {
      setActionLoading(false)
    }
  }

  const handleResume = async () => {
    if (!subscription) return
    setActionLoading(true)

    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resume',
          subscriptionId: subscription.id
        })
      })

      if (res.ok) {
        loadSubscription()
      }
    } catch (err) {
      console.error('Failed to resume subscription:', err)
    } finally {
      setActionLoading(false)
    }
  }

  const handleCancel = async () => {
    if (!subscription) return
    setActionLoading(true)

    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'cancel',
          subscriptionId: subscription.id,
          cancelImmediately: false,
          reason: 'User canceled'
        })
      })

      if (res.ok) {
        loadSubscription()
        setShowCancelConfirm(false)
      }
    } catch (err) {
      console.error('Failed to cancel subscription:', err)
    } finally {
      setActionLoading(false)
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount / 100)
  }

  const getUsagePercentage = () => {
    if (!subscription || subscription.calculations_limit === -1) return 0
    return Math.min(100, (subscription.calculations_used / subscription.calculations_limit) * 100)
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-[#0EA5E9]" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Current Subscription */}
      {subscription && (
        <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-white">Your Subscription</h2>
            {(() => {
              const config = STATUS_CONFIG[subscription.status] || STATUS_CONFIG.active
              const Icon = config.icon
              return (
                <span className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${config.color} bg-${config.color.replace('text-', '')}/20`}>
                  <Icon className="w-4 h-4" />
                  {config.label}
                </span>
              )
            })()}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <div>
              <div className="text-2xl font-bold text-[#0EA5E9]">
                {subscription.plan_name || subscription.plan_type}
              </div>
              <div className="text-sm text-[#64748B]">Current Plan</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">
                {subscription.amount ? `${formatCurrency(subscription.amount)}/${subscription.interval === 'year' ? 'yr' : 'mo'}` : 'Free'}
              </div>
              <div className="text-sm text-[#64748B]">Price</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">
                {subscription.current_period_end ? new Date(subscription.current_period_end).toLocaleDateString() : '-'}
              </div>
              <div className="text-sm text-[#64748B]">Next Billing Date</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">
                {subscription.calculations_used || 0} / {subscription.calculations_limit === -1 ? '∞' : subscription.calculations_limit}
              </div>
              <div className="text-sm text-[#64748B]">Calculations Used</div>
            </div>
          </div>

          {/* Usage Bar */}
          {subscription.calculations_limit !== -1 && (
            <div className="mb-6">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-[#64748B]">Usage This Month</span>
                <span className="text-white">{Math.round(getUsagePercentage())}%</span>
              </div>
              <div className="w-full bg-[#0A0F2C] rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all ${getUsagePercentage() > 90 ? 'bg-red-500' : getUsagePercentage() > 70 ? 'bg-yellow-500' : 'bg-[#0EA5E9]'}`}
                  style={{ width: `${getUsagePercentage()}%` }}
                />
              </div>
            </div>
          )}

          {/* Paused Notice */}
          {subscription.status === 'paused' && subscription.paused_until && (
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-3">
                <PauseCircle className="w-5 h-5 text-yellow-400" />
                <div>
                  <p className="text-yellow-400 font-medium">Subscription Paused</p>
                  <p className="text-[#94A3B8] text-sm">
                    Your subscription is paused until {new Date(subscription.paused_until).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <button
                onClick={handleResume}
                disabled={actionLoading}
                className="mt-3 px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50"
              >
                {actionLoading ? 'Resuming...' : 'Resume Now'}
              </button>
            </div>
          )}

          {/* Cancel at Period End Notice */}
          {subscription.cancel_at_period_end && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-red-400" />
                <div>
                  <p className="text-red-400 font-medium">Subscription Ending</p>
                  <p className="text-[#94A3B8] text-sm">
                    Your subscription will end on {subscription.current_period_end ? new Date(subscription.current_period_end).toLocaleDateString() : 'the end of this period'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {subscription.status === 'active' && !subscription.cancel_at_period_end && (
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setShowPauseOptions(!showPauseOptions)}
                className="px-4 py-2 bg-yellow-500/20 text-yellow-400 rounded-lg hover:bg-yellow-500/30 transition-colors"
              >
                <PauseCircle className="w-4 h-4 inline mr-2" />
                Pause Subscription
              </button>
              <button
                onClick={() => setShowCancelConfirm(true)}
                className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors"
              >
                Cancel Subscription
              </button>
            </div>
          )}

          {/* Pause Options */}
          {showPauseOptions && (
            <div className="mt-4 p-4 bg-[#0A0F2C] rounded-lg">
              <p className="text-white font-medium mb-3">Pause for how long?</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { days: 7, label: '1 Week' },
                  { days: 30, label: '1 Month' },
                  { days: 90, label: '3 Months' },
                ].map(option => (
                  <button
                    key={option.days}
                    onClick={() => handlePause(option.days)}
                    disabled={actionLoading}
                    className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50"
                  >
                    {option.label}
                  </button>
                ))}
                <button
                  onClick={() => setShowPauseOptions(false)}
                  className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Cancel Confirmation */}
          {showCancelConfirm && (
            <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-red-400 font-medium mb-2">Are you sure you want to cancel?</p>
              <p className="text-[#94A3B8] text-sm mb-4">
                Your subscription will remain active until the end of your current billing period.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleCancel}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-400 transition-colors disabled:opacity-50"
                >
                  {actionLoading ? 'Canceling...' : 'Yes, Cancel'}
                </button>
                <button
                  onClick={() => setShowCancelConfirm(false)}
                  className="px-4 py-2 bg-[#2D3B5F] text-white rounded-lg hover:bg-[#3D4B6F] transition-colors"
                >
                  Keep Subscription
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Available Plans */}
      <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">
            {subscription && subscription.plan_type !== 'free' ? 'Change Plan' : 'Choose a Plan'}
          </h2>
          <div className="flex items-center gap-2 bg-[#0A0F2C] rounded-lg p-1">
            <button
              onClick={() => setBillingInterval('month')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${billingInterval === 'month' ? 'bg-[#0EA5E9] text-white' : 'text-[#64748B] hover:text-white'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingInterval('year')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${billingInterval === 'year' ? 'bg-[#0EA5E9] text-white' : 'text-[#64748B] hover:text-white'}`}
            >
              Yearly
              <span className="ml-1 text-green-400 text-xs">Save 20%</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {plans.map(plan => {
            const isCurrentPlan = subscription?.plan_type === plan.plan_type
            const price = billingInterval === 'year' ? plan.yearly_price : plan.monthly_price
            const priceId = billingInterval === 'year' ? plan.stripe_price_id_yearly : plan.stripe_price_id_monthly

            return (
              <div
                key={plan.plan_type}
                className={`bg-[#0A0F2C] border rounded-xl p-6 ${isCurrentPlan ? 'border-[#0EA5E9]' : 'border-[#2D3B5F]'}`}
              >
                <h3 className="text-lg font-semibold text-white mb-2">{plan.name}</h3>
                <p className="text-[#64748B] text-sm mb-4">{plan.description}</p>

                <div className="text-3xl font-bold text-[#0EA5E9] mb-1">
                  {formatCurrency(price)}
                </div>
                <div className="text-[#64748B] text-sm mb-4">
                  per {billingInterval}
                </div>

                <ul className="space-y-2 mb-6">
                  {(plan.features as string[])?.map((feature, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-sm text-[#94A3B8]">
                      <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                {plan.plan_type === 'free' ? (
                  <button
                    disabled={isCurrentPlan}
                    className={`w-full py-2 rounded-lg font-medium transition-colors ${isCurrentPlan ? 'bg-[#2D3B5F] text-[#64748B] cursor-default' : 'bg-[#2D3B5F] text-white hover:bg-[#3D4B6F]'}`}
                  >
                    {isCurrentPlan ? 'Current Plan' : 'Free Tier'}
                  </button>
                ) : (
                  <button
                    onClick={() => handleSubscribe(plan.plan_type, priceId)}
                    disabled={isCurrentPlan || actionLoading}
                    className={`w-full py-2 rounded-lg font-medium transition-colors ${isCurrentPlan ? 'bg-[#2D3B5F] text-[#64748B] cursor-default' : 'bg-[#0EA5E9] text-white hover:bg-[#0EA5E9]/80'}`}
                  >
                    {isCurrentPlan ? 'Current Plan' : subscription && subscription.plan_type !== 'free' ? 'Switch Plan' : 'Subscribe'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
