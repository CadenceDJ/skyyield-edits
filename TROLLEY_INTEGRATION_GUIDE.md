# Trolley Payment Integration Guide

This document describes how SkyYield integrates with [Trolley](https://www.trolley.com/) (formerly PaymentRails) for partner commission payouts.

## Overview

Trolley is used to process commission payments to all partner types:
- Location Partners
- Referral Partners
- Channel Partners
- Relationship Partners
- Contractors

## Database Schema

### Partner Tables

Each partner table includes Trolley-related fields:

```sql
trolley_recipient_id VARCHAR(255)    -- Trolley's unique recipient identifier
trolley_status VARCHAR(50)           -- 'pending', 'active', 'inactive', 'suspended'
payment_setup_complete BOOLEAN       -- Whether partner has completed payment onboarding
```

### Partner Payouts Table

The `partner_payouts` table tracks individual payment records:

```sql
trolley_recipient_id VARCHAR(255)    -- Recipient ID for this payout
trolley_payment_id VARCHAR(255)      -- Trolley's payment transaction ID (after processing)
trolley_batch_id VARCHAR(255)        -- Batch ID if payment was processed in a batch
```

## Commission Workflow

### 1. Commission Calculation

When a commission run is created (manually or via cron), the system:
1. Calculates earnings for each partner based on their devices' token earnings
2. Applies the partner's commission rate/type
3. Creates `commission_run_items` with status `calculated`

### 2. Commission Approval

When an admin approves commission items:
1. System checks if partner has `payment_setup_complete = true` or `trolley_status = 'active'`
2. Creates `partner_payouts` records with the partner's `trolley_recipient_id`
3. Payout records are created with status `pending`

### 3. Payment Processing

To process payments via Trolley:

```typescript
// Example: Process pending payouts
const { data: pendingPayouts } = await supabase
  .from('partner_payouts')
  .select('*')
  .eq('status', 'pending')
  .not('trolley_recipient_id', 'is', null)

// Create Trolley batch payment
const batch = await trolley.batch.create({
  sourceCurrency: 'USD',
  description: `Commission Payouts - ${period}`
})

for (const payout of pendingPayouts) {
  await trolley.payment.create({
    recipientId: payout.trolley_recipient_id,
    batchId: batch.id,
    amount: payout.net_amount,
    currency: 'USD',
    memo: payout.memo
  })
}

// Process the batch
await trolley.batch.processBatch(batch.id)
```

## Partner Onboarding Flow

### 1. Create Trolley Recipient

When a partner signs up or is approved:

```typescript
const recipient = await trolley.recipient.create({
  type: 'individual', // or 'business'
  firstName: partner.contact_name.split(' ')[0],
  lastName: partner.contact_name.split(' ').slice(1).join(' '),
  email: partner.contact_email,
  // ... other details
})

// Store the recipient ID
await supabase
  .from('location_partners') // or appropriate partner table
  .update({
    trolley_recipient_id: recipient.id,
    trolley_status: 'pending'
  })
  .eq('id', partnerId)
```

### 2. Send Onboarding Link

Trolley provides a hosted onboarding portal where partners can:
- Verify their identity (KYC/KYB)
- Add bank account or payment method
- Set payment preferences

```typescript
const widget = await trolley.recipient.getWidget(recipientId)
// Send widget.url to partner via email
```

### 3. Handle Webhooks

Set up webhook handlers to receive Trolley events:

```typescript
// POST /api/webhooks/trolley
export async function POST(request: NextRequest) {
  const event = await request.json()

  switch (event.type) {
    case 'recipient.active':
      // Partner completed onboarding
      await supabase
        .from('location_partners')
        .update({
          trolley_status: 'active',
          payment_setup_complete: true
        })
        .eq('trolley_recipient_id', event.data.id)
      break

    case 'payment.processed':
      // Payment completed successfully
      await supabase
        .from('partner_payouts')
        .update({
          status: 'completed',
          trolley_payment_id: event.data.id,
          paid_at: new Date().toISOString()
        })
        .eq('trolley_recipient_id', event.data.recipientId)
        .eq('status', 'processing')
      break

    case 'payment.failed':
      // Handle payment failure
      await supabase
        .from('partner_payouts')
        .update({
          status: 'failed',
          failure_reason: event.data.error
        })
        .eq('trolley_payment_id', event.data.id)
      break
  }
}
```

## Environment Variables

```env
TROLLEY_ACCESS_KEY=your_access_key
TROLLEY_SECRET_KEY=your_secret_key
TROLLEY_ENVIRONMENT=sandbox  # or 'production'
TROLLEY_WEBHOOK_SECRET=your_webhook_secret
```

## API Endpoints

### Commission Management

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/admin/commissions/runs` | GET | List commission runs |
| `/api/admin/commissions/runs` | POST | Create new commission run |
| `/api/admin/commissions/runs/[runId]/items` | GET | Get items for a run |
| `/api/admin/commissions/runs/[runId]/items` | PUT | Adjust commission items |
| `/api/admin/commissions/runs/[runId]/approve` | POST | Approve items for payout |
| `/api/admin/commissions/runs/[runId]/reject` | POST | Reject items |
| `/api/admin/commissions/payouts` | GET | List all payouts |
| `/api/admin/commissions/audit` | GET | View audit log |

### Payout Status Values

| Status | Description |
|--------|-------------|
| `pending` | Approved, waiting to be sent to Trolley |
| `processing` | Sent to Trolley, awaiting completion |
| `completed` | Payment successfully delivered |
| `failed` | Payment failed (see `failure_reason`) |
| `returned` | Payment was returned/bounced |
| `cancelled` | Payment was cancelled before processing |

## Testing

### Sandbox Environment

Use Trolley's sandbox environment for testing:
- Create test recipients with `test_` prefixed emails
- Use test bank accounts provided by Trolley
- Payments process immediately in sandbox

### Test Scenarios

1. **Happy Path**: Partner onboards, receives commission, payment completes
2. **Failed Payment**: Test with invalid bank details
3. **Returned Payment**: Simulate a returned ACH payment
4. **Batch Processing**: Test multiple payments in a single batch

## Security Considerations

1. **API Keys**: Store Trolley credentials securely in environment variables
2. **Webhook Verification**: Always verify webhook signatures
3. **PII Handling**: Minimize storage of sensitive payment data
4. **Access Control**: Restrict commission approval to authorized admins
5. **Audit Trail**: All payment actions are logged in `commission_audit_log`

## Support

- Trolley Documentation: https://docs.trolley.com/
- Trolley Support: support@trolley.com
- SkyYield Admin: Check the Commission Management section in Admin Portal
