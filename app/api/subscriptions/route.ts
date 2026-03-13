// =============================================================================
// app/api/subscriptions/route.ts
// Subscriptions API - Admin sees ALL, Users see only their subscription
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-11-17.clover',
})

// Plan configuration
const PLAN_CONFIG: Record<string, { limit: number; name: string }> = {
  free: { limit: 5, name: 'Free' },
  basic: { limit: 50, name: 'Basic' },
  pro: { limit: 200, name: 'Pro' },
  enterprise: { limit: -1, name: 'Enterprise' }, // -1 = unlimited
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    // Filter parameters
    const userId = searchParams.get('userId')
    const isAdmin = searchParams.get('isAdmin') === 'true'
    const status = searchParams.get('status')
    const planType = searchParams.get('planType')
    const search = searchParams.get('search')

    // Single user fetch
    if (userId && !isAdmin) {
      const { data: subscription, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .single()

      if (error && error.code !== 'PGRST116') {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // If no subscription exists, return free tier info
      if (!subscription) {
        return NextResponse.json({
          success: true,
          subscription: {
            user_id: userId,
            plan_type: 'free',
            plan_name: 'Free',
            status: 'active',
            calculations_used: 0,
            calculations_limit: 5,
            amount: 0,
            currency: 'usd',
          }
        })
      }

      return NextResponse.json({ success: true, subscription })
    }

    // Admin: List all subscriptions
    let query = supabase
      .from('subscriptions')
      .select('*')
      .order('created_at', { ascending: false })

    // Apply filters
    if (status) {
      query = query.eq('status', status)
    }
    if (planType) {
      query = query.eq('plan_type', planType)
    }

    const { data: subscriptions, error } = await query.limit(500)

    if (error) {
      console.error('Subscriptions fetch error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Apply search filter (client-side)
    let filteredSubscriptions = subscriptions || []
    if (search) {
      const term = search.toLowerCase()
      filteredSubscriptions = filteredSubscriptions.filter(sub =>
        sub.user_email?.toLowerCase().includes(term) ||
        sub.user_name?.toLowerCase().includes(term) ||
        sub.user_id?.toLowerCase().includes(term)
      )
    }

    // Calculate stats
    const stats = {
      total: filteredSubscriptions.length,
      active: filteredSubscriptions.filter(s => s.status === 'active').length,
      trialing: filteredSubscriptions.filter(s => s.status === 'trialing').length,
      paused: filteredSubscriptions.filter(s => s.status === 'paused').length,
      canceled: filteredSubscriptions.filter(s => s.status === 'canceled').length,
      pastDue: filteredSubscriptions.filter(s => s.status === 'past_due').length,
      byPlan: {} as Record<string, number>,
      mrr: 0, // Monthly Recurring Revenue
    }

    filteredSubscriptions.forEach(sub => {
      stats.byPlan[sub.plan_type] = (stats.byPlan[sub.plan_type] || 0) + 1
      if (sub.status === 'active' && sub.amount) {
        stats.mrr += sub.interval === 'year' ? Math.round(sub.amount / 12) : sub.amount
      }
    })

    // Get plans for reference
    const { data: plans } = await supabase
      .from('subscription_plans')
      .select('*')
      .eq('is_active', true)
      .order('display_order')

    return NextResponse.json({
      success: true,
      subscriptions: filteredSubscriptions,
      stats,
      plans: plans || []
    })

  } catch (error) {
    console.error('GET /api/subscriptions error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create or update subscription
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action } = body

    switch (action) {
      case 'create_checkout': {
        // Create Stripe checkout session for new subscription
        const { userId, userEmail, userName, priceId, planType } = body

        const session = await stripe.checkout.sessions.create({
          mode: 'subscription',
          payment_method_types: ['card'],
          customer_email: userEmail,
          line_items: [{ price: priceId, quantity: 1 }],
          success_url: `${process.env.NEXT_PUBLIC_APP_URL}/portals/calculator?subscription=success`,
          cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/portals/calculator?subscription=canceled`,
          metadata: {
            user_id: userId,
            plan_type: planType,
          },
        })

        return NextResponse.json({ success: true, sessionUrl: session.url, sessionId: session.id })
      }

      case 'pause': {
        // Pause subscription
        const { subscriptionId, pauseUntil, reason } = body

        // Get subscription from DB
        const { data: sub } = await supabase
          .from('subscriptions')
          .select('stripe_subscription_id')
          .eq('id', subscriptionId)
          .single()

        if (sub?.stripe_subscription_id) {
          // Pause in Stripe (update to pause collection)
          await stripe.subscriptions.update(sub.stripe_subscription_id, {
            pause_collection: {
              behavior: 'void',
              resumes_at: pauseUntil ? Math.floor(new Date(pauseUntil).getTime() / 1000) : undefined,
            },
          })
        }

        // Update in DB
        const { data: updated, error } = await supabase
          .from('subscriptions')
          .update({
            status: 'paused',
            paused_at: new Date().toISOString(),
            paused_until: pauseUntil,
            pause_reason: reason,
          })
          .eq('id', subscriptionId)
          .select()
          .single()

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true, subscription: updated })
      }

      case 'resume': {
        // Resume paused subscription
        const { subscriptionId } = body

        const { data: sub } = await supabase
          .from('subscriptions')
          .select('stripe_subscription_id')
          .eq('id', subscriptionId)
          .single()

        if (sub?.stripe_subscription_id) {
          // Resume in Stripe
          await stripe.subscriptions.update(sub.stripe_subscription_id, {
            pause_collection: null,
          })
        }

        const { data: updated, error } = await supabase
          .from('subscriptions')
          .update({
            status: 'active',
            paused_at: null,
            paused_until: null,
            pause_reason: null,
          })
          .eq('id', subscriptionId)
          .select()
          .single()

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true, subscription: updated })
      }

      case 'cancel': {
        // Cancel subscription
        const { subscriptionId, reason, cancelImmediately } = body

        const { data: sub } = await supabase
          .from('subscriptions')
          .select('stripe_subscription_id')
          .eq('id', subscriptionId)
          .single()

        if (sub?.stripe_subscription_id) {
          if (cancelImmediately) {
            await stripe.subscriptions.cancel(sub.stripe_subscription_id)
          } else {
            await stripe.subscriptions.update(sub.stripe_subscription_id, {
              cancel_at_period_end: true,
            })
          }
        }

        const updates: Record<string, any> = {
          cancellation_reason: reason,
        }

        if (cancelImmediately) {
          updates.status = 'canceled'
          updates.canceled_at = new Date().toISOString()
        } else {
          updates.cancel_at_period_end = true
        }

        const { data: updated, error } = await supabase
          .from('subscriptions')
          .update(updates)
          .eq('id', subscriptionId)
          .select()
          .single()

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true, subscription: updated })
      }

      case 'change_plan': {
        // Change subscription plan
        const { subscriptionId, newPriceId, newPlanType } = body

        const { data: sub } = await supabase
          .from('subscriptions')
          .select('stripe_subscription_id')
          .eq('id', subscriptionId)
          .single()

        if (sub?.stripe_subscription_id) {
          const subscription = await stripe.subscriptions.retrieve(sub.stripe_subscription_id)

          await stripe.subscriptions.update(sub.stripe_subscription_id, {
            items: [{
              id: subscription.items.data[0].id,
              price: newPriceId,
            }],
            proration_behavior: 'create_prorations',
          })
        }

        const planConfig = PLAN_CONFIG[newPlanType] || PLAN_CONFIG.basic

        const { data: updated, error } = await supabase
          .from('subscriptions')
          .update({
            plan_type: newPlanType,
            plan_name: planConfig.name,
            stripe_price_id: newPriceId,
            calculations_limit: planConfig.limit,
          })
          .eq('id', subscriptionId)
          .select()
          .single()

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true, subscription: updated })
      }

      case 'check_access': {
        // Check if user has active subscription for calculator access
        const { userId, userEmail } = body

        let query = supabase.from('subscriptions').select('*')

        if (userId) {
          query = query.eq('user_id', userId)
        } else if (userEmail) {
          query = query.eq('user_email', userEmail)
        } else {
          return NextResponse.json({ hasAccess: false, reason: 'no_user' })
        }

        const { data: subscription } = await query.single()

        if (!subscription) {
          // No subscription = free tier
          return NextResponse.json({
            hasAccess: true,
            subscription: {
              plan_type: 'free',
              status: 'active',
              calculations_limit: 5,
              calculations_used: 0,
            },
            reason: 'free_tier'
          })
        }

        const activeStatuses = ['active', 'trialing']
        const hasAccess = activeStatuses.includes(subscription.status)

        // Check if paused but pause period has ended
        if (subscription.status === 'paused' && subscription.paused_until) {
          const pauseEnd = new Date(subscription.paused_until)
          if (new Date() > pauseEnd) {
            // Auto-resume
            await supabase
              .from('subscriptions')
              .update({ status: 'active', paused_at: null, paused_until: null })
              .eq('id', subscription.id)

            return NextResponse.json({
              hasAccess: true,
              subscription: { ...subscription, status: 'active' },
              reason: 'auto_resumed'
            })
          }
        }

        return NextResponse.json({
          hasAccess,
          subscription,
          reason: hasAccess ? 'active_subscription' : subscription.status
        })
      }

      case 'increment_usage': {
        // Increment calculations used
        const { subscriptionId, userId } = body

        let query = supabase.from('subscriptions').select('*')
        if (subscriptionId) {
          query = query.eq('id', subscriptionId)
        } else if (userId) {
          query = query.eq('user_id', userId)
        }

        const { data: sub } = await query.single()

        if (!sub) {
          return NextResponse.json({ error: 'Subscription not found' }, { status: 404 })
        }

        // Check limit
        if (sub.calculations_limit !== -1 && sub.calculations_used >= sub.calculations_limit) {
          return NextResponse.json({
            success: false,
            error: 'Calculation limit reached',
            limitReached: true
          }, { status: 403 })
        }

        const { data: updated, error } = await supabase
          .from('subscriptions')
          .update({ calculations_used: (sub.calculations_used || 0) + 1 })
          .eq('id', sub.id)
          .select()
          .single()

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true, subscription: updated })
      }

      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
    }

  } catch (error) {
    console.error('POST /api/subscriptions error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - Update subscription (admin)
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'Subscription ID required' }, { status: 400 })
    }

    const { data: subscription, error } = await supabase
      .from('subscriptions')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, subscription })

  } catch (error) {
    console.error('PUT /api/subscriptions error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
