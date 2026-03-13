# SkyYield Integration Guide
**Last Updated:** January 13, 2026

---

## Overview

SkyYield integrates with multiple third-party services to provide a complete partner management platform. This guide covers setup, configuration, and troubleshooting for all integrations.

---

## Table of Contents

1. [Authentication (Clerk)](#1-authentication-clerk)
2. [Database (Supabase)](#2-database-supabase)
3. [Document Signing (DocuSeal)](#3-document-signing-docuseal)
4. [Payments (Tipalti)](#4-payments-tipalti)
5. [Email (Resend)](#5-email-resend)
6. [Scheduling (Calendly)](#6-scheduling-calendly)
7. [E-commerce (Stripe)](#7-e-commerce-stripe)
8. [Webhooks](#8-webhooks)
9. [Cron Jobs](#9-cron-jobs)
10. [Environment Variables](#10-environment-variables)

---

## 1. Authentication (Clerk)

### Purpose
User authentication, session management, and role-based access control.

### Setup
1. Create account at [clerk.com](https://clerk.com)
2. Create application for SkyYield
3. Configure OAuth providers (Google, etc.) if needed
4. Set up webhook for user sync

### Environment Variables
```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_xxx
CLERK_SECRET_KEY=sk_live_xxx
CLERK_WEBHOOK_SECRET=whsec_xxx
```

### Webhook Endpoint
POST /api/webhooks/clerk

Events handled:
- `user.created` - Creates user in Supabase
- `user.updated` - Syncs user data
- `user.deleted` - Marks user inactive

### User Type Mapping
| Clerk Metadata | Portal Access |
|----------------|---------------|
| `role: admin` | Admin Portal |
| `role: location_partner` | Location Portal |
| `role: referral_partner` | Referral Portal |
| `role: channel_partner` | Channel Portal |
| `role: relationship_partner` | Relationship Portal |
| `role: contractor` | Contractor Portal |
| `role: employee` | Employee Portal |

---

## 2. Database (Supabase)

### Purpose
PostgreSQL database with real-time subscriptions, Row Level Security, and Edge Functions.

### Setup
1. Create project at [supabase.com](https://supabase.com)
2. Run migrations from `supabase/migrations/`
3. Configure RLS policies
4. Set up service role for API access

### Environment Variables
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx
SUPABASE_SERVICE_ROLE_KEY=eyJxxx
```

### Key Tables
| Table | Purpose |
|-------|---------|
| `users` | All user accounts |
| `location_partners` | Location partner records |
| `referral_partners` | Referral partner records |
| `channel_partners` | Channel partner records |
| `relationship_partners` | Relationship partner records |
| `contractors` | Contractor records |
| `employees` | Employee records |
| `venues` | Partner locations |
| `devices` | WiFi access points |
| `xnet_earnings` | XNET network earnings |
| `helium_earnings` | Helium network earnings |

### Triggers
| Trigger | Table | Action |
|---------|-------|--------|
| `trg_auto_advance_after_loi` | location_partners | Auto-advance stage when LOI signed |
| `trg_calculate_trial_days` | location_partners | Calculate trial countdown |
| `trg_lookup_device` | device_rewards | Link earnings to devices |

---

## 3. Document Signing (DocuSeal)

### Purpose
Digital document signing for LOIs, contracts, NDAs, and agreements.

### Setup
1. Create account at [docuseal.co](https://docuseal.co)
2. Create templates for each document type
3. Configure webhook for status updates
4. Map template IDs in environment

### Environment Variables
```env
DOCUSEAL_API_KEY=xxx
DOCUSEAL_LOI_TEMPLATE_ID=123
DOCUSEAL_CONTRACT_TEMPLATE_ID=124
DOCUSEAL_REFERRAL_AGREEMENT_TEMPLATE_ID=125
DOCUSEAL_CONTRACTOR_AGREEMENT_TEMPLATE_ID=126
DOCUSEAL_NDA_TEMPLATE_ID=127
DOCUSEAL_EMPLOYEE_OFFER_TEMPLATE_ID=128
```

### API Endpoints
POST /api/integrations/docuseal/send
GET  /api/integrations/docuseal/status

### Webhook Endpoint
POST /api/webhooks/docuseal

Events handled:
- `form.sent` - Updates status to 'sent'
- `form.viewed` - Updates viewed_at timestamp
- `form.completed` - Updates signed_at, extracts data

### Document Types
| Type | Template | Used For |
|------|----------|----------|
| LOI | Letter of Intent | Location Partners |
| Contract | Full Agreement | Location Partners |
| Referral Agreement | Partner Agreement | Referral/Channel/Relationship |
| Contractor Agreement | Service Agreement | Contractors |
| NDA | Non-Disclosure | All partner types |
| Offer Letter | Employment Offer | Employees |

---

## 4. Payments (Tipalti)

### Purpose
Mass payments to partners via ACH, wire, PayPal, etc.

### Setup
1. Create payer account at [tipalti.com](https://tipalti.com)
2. Configure payment methods
3. Set up API credentials (REST API only - NO iFrame)
4. Create payee onboarding flow

### Environment Variables
```env
TIPALTI_API_URL=https://api.tipalti.com
TIPALTI_API_KEY=xxx
TIPALTI_PAYER_NAME=skyyield
```

### API Endpoints
POST /api/integrations/tipalti/create-payee
POST /api/integrations/tipalti/invite
GET  /api/integrations/tipalti/status
GET  /api/admin/payments

### Payee ID Format
| Partner Type | Format | Example |
|--------------|--------|---------|
| Location Partner | LP-{PARTNER_ID} | LP-2025-0001 |
| Referral Partner | RP-{PARTNER_ID} | RP-2025-0001 |
| Channel Partner | CP-{PARTNER_ID} | CP-2025-0001 |
| Relationship Partner | REL-{PARTNER_ID} | REL-2025-0001 |
| Contractor | CON-{PARTNER_ID} | CON-2025-0001 |

### Payment Flow
1. Partner signs agreement
2. System creates Tipalti payee
3. Partner receives onboarding email
4. Partner completes payment setup
5. Monthly commissions calculated
6. Payments submitted to Tipalti
7. Tipalti processes payments

---

## 5. Email (Resend)

### Purpose
Transactional emails for notifications, reminders, and updates.

### Setup
1. Create account at [resend.com](https://resend.com)
2. Verify sending domain (mail.skyyield.io)
3. Create API key
4. Configure email templates

### Environment Variables
```env
RESEND_API_KEY=re_xxx
FROM_EMAIL=noreply@mail.skyyield.io
FROM_NAME=SkyYield Team
```

### Email Service Location
`lib/pipeline/email-service.ts`

### Email Functions
| Function | Purpose |
|----------|---------|
| `sendEmail()` | Generic email sending |
| `sendApplicationApprovedEmail()` | Application approved notification |
| `sendApplicationDeniedEmail()` | Application denied notification |
| `sendTrialStartedEmail()` | Trial started notification |
| `sendTrialEndingEmail()` | 10-day trial reminder |
| `sendContractReadyEmail()` | Contract ready for signing |
| `sendPortalInviteEmail()` | Portal access invitation |
| `sendTipaltiInviteEmail()` | Payment setup invitation |

### Email Template Features
- Branded HTML templates with SkyYield styling
- Automatic plain text fallback
- CTA buttons with Calendly links
- Personalized greetings

---

## 6. Scheduling (Calendly)

### Purpose
Appointment scheduling for discovery calls, installations, and reviews.

### Setup
1. Create account at [calendly.com](https://calendly.com)
2. Create event types for each call type
3. Configure webhook for booking notifications
4. Store links in configuration

### Environment Variables
```env
CALENDLY_API_KEY=eyJxxx
CALENDLY_ORGANIZATION_UUID=xxx
CALENDLY_WEBHOOK_SIGNING_KEY=xxx
```

### Configuration Location
`lib/pipeline/calendly-config.ts`

### Webhook Endpoint
POST /api/webhooks/calendly

Events handled:
- `invitee.created` - Updates call scheduled status
- `invitee.canceled` - Clears scheduled date

### Event Types
| Event | Purpose | Link Key |
|-------|---------|----------|
| Intro Call | Initial partner discovery | `locationPartner.introCall` |
| Install Scheduling | Schedule equipment install | `locationPartner.installScheduling` |
| LOI Negotiation | Trial review call | `locationPartner.negotiateLOI` |
| Referral Intro | Referral partner onboarding | `referralPartner.introCall` |
| Contractor Intro | Contractor onboarding | `contractor.introCall` |

### Pre-filled Links
Use `generateCalendlyLink()` to create links with partner info pre-filled:
```typescript
const link = generateCalendlyLink(baseUrl, {
  name: partner.contactFullName,
  email: partner.contactEmail,
  company: partner.companyName
})
```

---

## 7. E-commerce (Stripe)

### Purpose
Online store for equipment purchases and subscription billing.

### Setup
1. Create account at [stripe.com](https://stripe.com)
2. Create products and prices
3. Configure webhook for order processing
4. Set up checkout sessions

### Environment Variables
```env
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_xxx
STRIPE_SECRET_KEY=sk_live_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
STRIPE_PRODUCT_ID=prod_xxx
STRIPE_PRICE_ID_BASE=price_xxx
```

### Webhook Endpoint
POST /api/webhooks/stripe

Events handled:
- `checkout.session.completed` - Creates order
- `payment_intent.succeeded` - Updates payment status
- `payment_intent.payment_failed` - Logs failure

### Store Flow
1. Customer browses /admin/store
2. Adds items to cart
3. Checkout via Stripe
4. Webhook creates order
5. Order appears in admin

---

## 8. Webhooks

### Summary of All Webhooks

| Service | Endpoint | Events |
|---------|----------|--------|
| Clerk | `/api/webhooks/clerk` | user.created, user.updated, user.deleted |
| DocuSeal | `/api/webhooks/docuseal` | form.sent, form.viewed, form.completed |
| Calendly | `/api/webhooks/calendly` | invitee.created, invitee.canceled |
| Stripe | `/api/webhooks/stripe` | checkout.session.completed, payment_intent.* |
| Tipalti | `/api/webhooks/tipalti` | payee.*, payment.* |

### Webhook Security
- All webhooks verify signatures using service-specific secrets
- Use HTTPS only in production
- Log all incoming requests to activity_log
- Return 200 quickly, process async when possible

### Testing Webhooks Locally
Use ngrok or similar for local development:
```bash
ngrok http 3000
# Update webhook URLs in each service dashboard
```

---

## 9. Cron Jobs

### Trial Check (Daily at 9 AM UTC)
**Endpoint:** `/api/cron/trial-check`

**Actions:**
1. Find trials ending in 10 days → Update stage to `trial_ending`, send reminder email
2. Find expired trials → Update stage to `contract_decision`
3. Find stale applications (14+ days) → Log for admin attention
4. Log summary to activity_log

### Vercel Cron Configuration
```json
// vercel.json
{
  "crons": [
    {
      "path": "/api/cron/trial-check",
      "schedule": "0 9 * * *"
    }
  ]
}
```

### Environment Variables
```env
CRON_SECRET=xxx
```

### Manual Trigger
```bash
curl -X GET https://skyyield.io/api/cron/trial-check \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

---

## 10. Environment Variables

### Complete List

```env
# ===========================================
# CLERK AUTHENTICATION
# ===========================================
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_xxx
CLERK_SECRET_KEY=sk_live_xxx
CLERK_WEBHOOK_SECRET=whsec_xxx
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up

# ===========================================
# SUPABASE DATABASE
# ===========================================
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx
SUPABASE_SERVICE_ROLE_KEY=eyJxxx

# ===========================================
# DOCUSEAL DOCUMENTS
# ===========================================
DOCUSEAL_API_URL=https://api.docuseal.co
DOCUSEAL_API_KEY=xxx
DOCUSEAL_WEBHOOK_SECRET=xxx
DOCUSEAL_LOI_TEMPLATE_ID=123
DOCUSEAL_CONTRACT_TEMPLATE_ID=124
DOCUSEAL_REFERRAL_AGREEMENT_TEMPLATE_ID=125
DOCUSEAL_CONTRACTOR_AGREEMENT_TEMPLATE_ID=126
DOCUSEAL_NDA_TEMPLATE_ID=127
DOCUSEAL_NONCOMPETE_TEMPLATE_ID=128
DOCUSEAL_OFFER_LETTER_TEMPLATE_ID=129
DOCUSEAL_WRITEUP_TEMPLATE_ID=130
DOCUSEAL_TERMINATION_TEMPLATE_ID=131

# ===========================================
# TIPALTI PAYMENTS
# ===========================================
TIPALTI_API_KEY=xxx
TIPALTI_PAYER_NAME=skyyield
TIPALTI_REST_CLIENT_ID=xxx
TIPALTI_REST_CLIENT_SECRET=xxx

# ===========================================
# RESEND EMAIL
# ===========================================
EMAIL_PROVIDER=resend
RESEND_API_KEY=re_xxx
FROM_EMAIL=noreply@mail.skyyield.io
FROM_NAME=SkyYield Team
REPLY_TO_EMAIL=info@skyyield.io

# ===========================================
# CALENDLY SCHEDULING
# ===========================================
CALENDLY_API_KEY=eyJxxx
CALENDLY_ORGANIZATION_UUID=xxx
CALENDLY_CLIENT_ID=xxx
CALENDLY_CLIENT_SECRET=xxx
CALENDLY_WEBHOOK_SIGNING_KEY=xxx

# ===========================================
# STRIPE E-COMMERCE
# ===========================================
STRIPE_SECRET_KEY=sk_live_xxx
STRIPE_PUBLISHABLE_KEY=pk_live_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
STRIPE_PRODUCT_ID=prod_xxx
STRIPE_PRICE_ID_BASE=price_xxx
STRIPE_PRICE_ID_METERED=price_xxx
STRIPE_METER_ID=mtr_xxx
STRIPE_METER_EVENT_NAME=location_report_generated

# ===========================================
# CRON JOBS
# ===========================================
CRON_SECRET=xxx

# ===========================================
# OTHER INTEGRATIONS
# ===========================================
COINGECKO_API_KEY=xxx
BLOG_API_KEY=xxx
EARNINGS_SYNC_API_KEY=xxx
```

---

## Troubleshooting

### Clerk - User not syncing
1. Check webhook endpoint is configured in Clerk dashboard
2. Verify CLERK_WEBHOOK_SECRET matches
3. Check Clerk dashboard for webhook delivery logs
4. Ensure user has correct metadata set

### DocuSeal - Document not sending
1. Verify DOCUSEAL_API_KEY is valid
2. Check template ID exists and is active
3. Ensure recipient email is valid
4. Check Vercel function logs for errors

### Tipalti - Payee creation failing
1. Verify API credentials are correct
2. Check payee ID format matches requirements
3. Ensure all required fields are provided
4. Check Tipalti dashboard for error details

### Resend - Email not delivering
1. Check domain verification status at resend.com
2. Verify RESEND_API_KEY is valid
3. Check FROM_EMAIL matches verified domain
4. Review email_log table for error messages

### Stripe - Webhook not firing
1. Verify webhook URL in Stripe dashboard
2. Check STRIPE_WEBHOOK_SECRET matches
3. View webhook logs in Stripe dashboard
4. Ensure events are selected in webhook config

### Calendly - Bookings not syncing
1. Check webhook URL is configured
2. Verify CALENDLY_WEBHOOK_SIGNING_KEY
3. Check Calendly developer dashboard for logs
4. Ensure event types are active

### Cron Job - Not running
1. Verify vercel.json cron configuration
2. Check CRON_SECRET is set in Vercel
3. Test manually with curl and auth header
4. Check Vercel deployment logs

---

## Security Best Practices

1. **Never commit secrets** - Use environment variables only
2. **Rotate keys regularly** - Update API keys quarterly
3. **Verify webhooks** - Always validate signatures
4. **Use service roles carefully** - Only in server-side code
5. **Log security events** - Track failed auth attempts
6. **Review access** - Audit user permissions monthly

---

## Support

For integration issues:
1. Check Vercel function logs
2. Review activity_log table in Supabase
3. Check service-specific dashboards
4. Contact development team

---

*Document created: January 13, 2026*
*Version: 1.0*
