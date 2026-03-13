/**
 * Test script for notification flow
 * Run with: npx tsx scripts/test-notification-flow.ts
 */

import { config } from 'dotenv'
config({ path: '.env.local' })
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function testGetRecipientUserId() {
  console.log('\n=== Testing getRecipientUserId logic ===\n')

  // Test 1: Location partner (array field)
  console.log('Test 1: Location partner lookup (uses array field)')
  const { data: lpUser, error: lpError } = await supabase
    .from('users')
    .select('id, email, location_partner_ids')
    .not('location_partner_ids', 'is', null)
    .limit(1)
    .single()

  if (lpUser) {
    console.log(`  Found user: ${lpUser.email}`)
    console.log(`  location_partner_ids: ${JSON.stringify(lpUser.location_partner_ids)}`)

    if (lpUser.location_partner_ids?.length > 0) {
      const testPartnerId = lpUser.location_partner_ids[0]
      const { data: lookupResult } = await supabase
        .from('users')
        .select('id, email')
        .contains('location_partner_ids', [testPartnerId])
        .single()

      console.log(`  Lookup by partner ID ${testPartnerId}: ${lookupResult?.email || 'NOT FOUND'}`)
      console.log(`  PASS: ${lookupResult?.id === lpUser.id ? 'YES' : 'NO - IDs do not match!'}`)
    }
  } else {
    console.log('  No users with location_partner_ids found')
  }

  // Test 2: Referral partner (single field)
  console.log('\nTest 2: Referral partner lookup (uses single field)')
  const { data: rpUser } = await supabase
    .from('users')
    .select('id, email, referral_partner_id')
    .not('referral_partner_id', 'is', null)
    .limit(1)
    .single()

  if (rpUser) {
    console.log(`  Found user: ${rpUser.email}`)
    console.log(`  referral_partner_id: ${rpUser.referral_partner_id}`)

    const { data: lookupResult } = await supabase
      .from('users')
      .select('id, email')
      .eq('referral_partner_id', rpUser.referral_partner_id)
      .single()

    console.log(`  Lookup result: ${lookupResult?.email || 'NOT FOUND'}`)
    console.log(`  PASS: ${lookupResult?.id === rpUser.id ? 'YES' : 'NO - IDs do not match!'}`)
  } else {
    console.log('  No users with referral_partner_id found')
  }

  // Test 3: Employee (single field)
  console.log('\nTest 3: Employee lookup (uses single field)')
  const { data: empUser } = await supabase
    .from('users')
    .select('id, email, employee_id')
    .not('employee_id', 'is', null)
    .limit(1)
    .single()

  if (empUser) {
    console.log(`  Found user: ${empUser.email}`)
    console.log(`  employee_id: ${empUser.employee_id}`)

    const { data: lookupResult } = await supabase
      .from('users')
      .select('id, email')
      .eq('employee_id', empUser.employee_id)
      .single()

    console.log(`  Lookup result: ${lookupResult?.email || 'NOT FOUND'}`)
    console.log(`  PASS: ${lookupResult?.id === empUser.id ? 'YES' : 'NO - IDs do not match!'}`)
  } else {
    console.log('  No users with employee_id found')
  }
}

async function testNotificationPreferences() {
  console.log('\n=== Testing notification_preferences ===\n')

  const { data: prefs, count } = await supabase
    .from('notification_preferences')
    .select('user_id, email, partner_type', { count: 'exact' })
    .limit(5)

  console.log(`Total preferences records: ${count}`)
  if (prefs?.length) {
    console.log('Sample records:')
    prefs.forEach(p => {
      console.log(`  - user_id: ${p.user_id}, email: ${p.email}, type: ${p.partner_type}`)
    })
  }
}

async function testNotificationTemplates() {
  console.log('\n=== Testing notification templates ===\n')

  const requiredTemplates = [
    'LP_USER_ADDED', 'RP_USER_ADDED', 'CP_USER_ADDED', 'CON_USER_ADDED', 'REL_USER_ADDED', 'EMP_USER_ADDED',
    'LP_APPLICATION_INVITE', 'RP_APPLICATION_INVITE', 'CP_APPLICATION_INVITE', 'CON_APPLICATION_INVITE', 'REL_APPLICATION_INVITE',
    'LP_PORTAL_ACCESS', 'RP_PORTAL_ACCESS', 'CP_PORTAL_ACCESS', 'CON_PORTAL_ACCESS', 'REL_PORTAL_ACCESS', 'EMP_PORTAL_ACCESS',
    'LP_INVITE_SENT', 'RP_INVITE_SENT', 'CP_INVITE_SENT', 'CON_INVITE_SENT', 'REL_INVITE_SENT',
  ]

  const { data: templates } = await supabase
    .from('notification_templates')
    .select('notification_key, name, is_active, email_enabled')
    .in('notification_key', requiredTemplates)

  const foundKeys = templates?.map(t => t.notification_key) || []
  const missingKeys = requiredTemplates.filter(k => !foundKeys.includes(k))

  console.log(`Found ${templates?.length || 0} of ${requiredTemplates.length} required templates`)

  if (templates?.length) {
    console.log('\nFound templates:')
    templates.forEach(t => {
      const status = t.is_active ? 'ACTIVE' : 'inactive'
      const email = t.email_enabled ? 'email:ON' : 'email:OFF'
      console.log(`  [${status}] ${t.notification_key} - ${t.name} (${email})`)
    })
  }

  if (missingKeys.length) {
    console.log('\nMISSING templates (need to create):')
    missingKeys.forEach(k => console.log(`  - ${k}`))
  }
}

async function testResendConfig() {
  console.log('\n=== Testing Resend configuration ===\n')

  if (process.env.RESEND_API_KEY) {
    console.log('RESEND_API_KEY: SET')
    console.log(`FROM_NAME: ${process.env.FROM_NAME || 'SkyYield (default)'}`)
    console.log(`FROM_EMAIL: ${process.env.FROM_EMAIL || 'noreply@mail.skyyield.io (default)'}`)
  } else {
    console.log('RESEND_API_KEY: NOT SET - emails will not send!')
  }
}

async function main() {
  console.log('========================================')
  console.log('  Notification Flow Test Script')
  console.log('========================================')

  try {
    await testResendConfig()
    await testGetRecipientUserId()
    await testNotificationPreferences()
    await testNotificationTemplates()

    console.log('\n========================================')
    console.log('  Tests Complete')
    console.log('========================================\n')
  } catch (error) {
    console.error('Test failed:', error)
    process.exit(1)
  }
}

main()
