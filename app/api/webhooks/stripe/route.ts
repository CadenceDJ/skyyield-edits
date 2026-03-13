// API Route: Stripe Webhook
// app/api/webhooks/stripe/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/client'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-11-17.clover',
})

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!

export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const body = await request.text()
    const signature = request.headers.get('stripe-signature')!

    let event: Stripe.Event

    // Verify webhook signature
    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    } catch (err) {
      console.error('Stripe webhook signature verification failed:', err)
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    console.log(`💳 Stripe Webhook: ${event.type}`)

    // Log all webhook events
    await supabase.from('activity_log').insert({
      entity_type: 'stripe_webhook',
      entity_id: event.id,
      action: event.type,
      description: `Stripe event: ${event.type}`,
    })

    switch (event.type) {
      // ===== CHECKOUT EVENTS =====
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session

        // Create order record
        const { data: order } = await supabase
          .from('orders')
          .insert({
            stripe_session_id: session.id,
            stripe_payment_intent_id: session.payment_intent as string,
            customer_email: session.customer_details?.email,
            customer_name: session.customer_details?.name,
            shipping_address: (session as any).shipping_details?.address,
            subtotal: (session.amount_subtotal || 0) / 100,
            shipping_cost: (session.total_details?.amount_shipping || 0) / 100,
            tax: (session.total_details?.amount_tax || 0) / 100,
            total: (session.amount_total || 0) / 100,
            status: 'paid',
            metadata: session.metadata,
          })
          .select()
          .single()

        if (order) {
          console.log(`✅ Order created: ${order.id}`)

          // Try to link to user/partner
          if (session.customer_details?.email) {
            const { data: user } = await supabase
              .from('users')
              .select('id')
              .eq('email', session.customer_details.email)
              .single()

            if (user) {
              await supabase.from('orders').update({ user_id: user.id }).eq('id', order.id)
            }
          }
        }
        break
      }

      case 'checkout.session.expired': {
        const session = event.data.object as Stripe.Checkout.Session
        console.log(`⏰ Checkout expired: ${session.id}`)
        break
      }

      // ===== PAYMENT EVENTS =====
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent
        console.log(`✅ Payment succeeded: ${paymentIntent.id}`)

        // Update order status
        await supabase
          .from('orders')
          .update({ status: 'paid', paid_at: new Date().toISOString() })
          .eq('stripe_payment_intent_id', paymentIntent.id)
        break
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent
        console.log(`❌ Payment failed: ${paymentIntent.id}`)

        await supabase
          .from('orders')
          .update({
            status: 'payment_failed',
            failure_reason: paymentIntent.last_payment_error?.message,
          })
          .eq('stripe_payment_intent_id', paymentIntent.id)
        break
      }

      // ===== SUBSCRIPTION EVENTS (for Calculator subscriptions) =====
      case 'customer.subscription.created': {
        const subscription = event.data.object as Stripe.Subscription & {
          current_period_start: number
          current_period_end: number
          trial_start: number | null
          trial_end: number | null
        }
        const customerEmail = await getCustomerEmail(subscription.customer as string)
        const customer = subscription.customer as string
        const customerData = await stripe.customers.retrieve(customer)
        const customerName = !customerData.deleted ? (customerData as Stripe.Customer).name : null

        // Get plan info from price
        const priceId = subscription.items.data[0]?.price?.id
        const amount = subscription.items.data[0]?.price?.unit_amount || 0
        const interval = subscription.items.data[0]?.price?.recurring?.interval || 'month'

        // Determine plan type from metadata or price
        const planType = subscription.metadata?.plan_type || 'basic'
        const userId = subscription.metadata?.user_id

        // Upsert to subscriptions table
        const { data: existingSub } = await supabase
          .from('subscriptions')
          .select('id')
          .eq('stripe_subscription_id', subscription.id)
          .single()

        const subscriptionData = {
          user_id: userId || subscription.customer as string,
          user_email: customerEmail,
          user_name: customerName,
          stripe_customer_id: subscription.customer as string,
          stripe_subscription_id: subscription.id,
          stripe_price_id: priceId,
          plan_type: planType,
          plan_name: planType.charAt(0).toUpperCase() + planType.slice(1),
          status: subscription.status,
          amount: amount,
          currency: subscription.currency,
          interval: interval,
          calculations_limit: planType === 'enterprise' ? -1 : planType === 'pro' ? 200 : planType === 'basic' ? 50 : 5,
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          trial_start: subscription.trial_start ? new Date(subscription.trial_start * 1000).toISOString() : null,
          trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
        }

        if (existingSub) {
          await supabase
            .from('subscriptions')
            .update(subscriptionData)
            .eq('id', existingSub.id)
        } else {
          await supabase
            .from('subscriptions')
            .insert(subscriptionData)
        }

        // Also update users table for backwards compatibility
        if (customerEmail) {
          const { data: user } = await supabase
            .from('users')
            .select('id')
            .eq('email', customerEmail)
            .single()

          if (user) {
            await supabase
              .from('users')
              .update({
                stripe_customer_id: subscription.customer as string,
                stripe_subscription_id: subscription.id,
                subscription_status: subscription.status,
                subscription_plan: priceId,
              })
              .eq('id', user.id)
          }
        }

        console.log(`✅ Subscription created: ${subscription.id}`)
        break
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription & {
          current_period_start: number
          current_period_end: number
          cancel_at_period_end: boolean
          pause_collection: { resumes_at?: number } | null
        }
        const priceId = subscription.items.data[0]?.price?.id
        const amount = subscription.items.data[0]?.price?.unit_amount || 0

        // Update subscriptions table
        await supabase
          .from('subscriptions')
          .update({
            status: subscription.status,
            stripe_price_id: priceId,
            amount: amount,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            cancel_at_period_end: subscription.cancel_at_period_end,
            paused_at: subscription.pause_collection ? new Date().toISOString() : null,
            paused_until: subscription.pause_collection?.resumes_at
              ? new Date(subscription.pause_collection.resumes_at * 1000).toISOString()
              : null,
          })
          .eq('stripe_subscription_id', subscription.id)

        // Also update users table
        await supabase
          .from('users')
          .update({
            subscription_status: subscription.status,
            subscription_plan: priceId,
          })
          .eq('stripe_subscription_id', subscription.id)

        console.log(`📝 Subscription updated: ${subscription.id}`)
        break
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription

        // Update subscriptions table
        await supabase
          .from('subscriptions')
          .update({
            status: 'canceled',
            canceled_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', subscription.id)

        // Update users table
        await supabase
          .from('users')
          .update({
            subscription_status: 'canceled',
            subscription_ended_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', subscription.id)

        console.log(`❌ Subscription canceled: ${subscription.id}`)
        break
      }

      case 'customer.subscription.paused': {
        const subscription = event.data.object as Stripe.Subscription

        await supabase
          .from('subscriptions')
          .update({
            status: 'paused',
            paused_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', subscription.id)

        console.log(`⏸️ Subscription paused: ${subscription.id}`)
        break
      }

      case 'customer.subscription.resumed': {
        const subscription = event.data.object as Stripe.Subscription

        await supabase
          .from('subscriptions')
          .update({
            status: 'active',
            paused_at: null,
            paused_until: null,
          })
          .eq('stripe_subscription_id', subscription.id)

        console.log(`▶️ Subscription resumed: ${subscription.id}`)
        break
      }

      // ===== INVOICE EVENTS =====
      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice
        console.log(`💰 Invoice paid: ${invoice.id}`)
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice
        console.log(`❌ Invoice payment failed: ${invoice.id}`)

        // Could trigger email notification here
        break
      }

      default:
        console.log(`Unhandled Stripe event: ${event.type}`)
    }

    return NextResponse.json({ received: true, type: event.type })
  } catch (error) {
    console.error('Stripe webhook error:', error)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}

// Helper: Get customer email from Stripe customer ID
async function getCustomerEmail(customerId: string): Promise<string | null> {
  try {
    const customer = await stripe.customers.retrieve(customerId)
    if (customer.deleted) return null
    return (customer as Stripe.Customer).email
  } catch {
    return null
  }
}

// GET endpoint for verification
export async function GET() {
  return NextResponse.json({ status: 'Stripe webhook endpoint active' })
}
