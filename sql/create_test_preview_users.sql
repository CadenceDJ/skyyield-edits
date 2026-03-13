-- ============================================
-- TEST PREVIEW USERS FOR SKYYIELD PORTAL
-- Run this in Supabase SQL Editor
-- ============================================
--
-- These test users allow admins to preview each portal type
-- with the correct role-based permissions applied.
--
-- Test accounts use test+xxx@skyyield.io email pattern
-- for easy identification and cleanup.
--
-- ============================================

-- Start transaction
BEGIN;

-- ============================================
-- 1. TEST LOCATION PARTNER
-- ============================================

-- Create location partner record
INSERT INTO location_partners (
  id,
  company_legal_name,
  dba_name,
  contact_full_name,
  contact_first_name,
  contact_last_name,
  contact_email,
  contact_phone,
  pipeline_stage,
  notes
) VALUES (
  'a0000000-0000-0000-0000-000000000001'::uuid,
  'Test Location Partner LLC',
  'Test Location Partner',
  'Test Location',
  'Test',
  'Location',
  'test+location@skyyield.io',
  '555-100-0001',
  'active',
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (id) DO UPDATE SET
  contact_email = EXCLUDED.contact_email,
  notes = EXCLUDED.notes;

-- Create user record for location partner
INSERT INTO users (
  id,
  email,
  first_name,
  last_name,
  user_type,
  user_roles,
  is_admin,
  is_approved,
  portal_status,
  location_partner_ids,
  notes
) VALUES (
  'b0000000-0000-0000-0000-000000000001'::uuid,
  'test+location@skyyield.io',
  'Test',
  'Location',
  'location_partner',
  ARRAY['location_partner'],
  false,
  true,
  'account_active',
  ARRAY['a0000000-0000-0000-0000-000000000001'::uuid],
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (email) DO UPDATE SET
  user_type = EXCLUDED.user_type,
  user_roles = EXCLUDED.user_roles,
  location_partner_ids = EXCLUDED.location_partner_ids,
  notes = EXCLUDED.notes;

-- ============================================
-- 2. TEST REFERRAL PARTNER
-- ============================================

-- Create referral partner record
INSERT INTO referral_partners (
  id,
  company_name,
  contact_full_name,
  contact_first_name,
  contact_last_name,
  contact_email,
  contact_phone,
  referral_code,
  commission_percentage,
  pipeline_stage,
  notes
) VALUES (
  'a0000000-0000-0000-0000-000000000002'::uuid,
  'Test Referral Partner Inc',
  'Test Referral',
  'Test',
  'Referral',
  'test+referral@skyyield.io',
  '555-100-0002',
  'TEST-REF-001',
  15.00,
  'active',
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (id) DO UPDATE SET
  contact_email = EXCLUDED.contact_email,
  notes = EXCLUDED.notes;

-- Create user record for referral partner
INSERT INTO users (
  id,
  email,
  first_name,
  last_name,
  user_type,
  user_roles,
  is_admin,
  is_approved,
  portal_status,
  referral_partner_id,
  notes
) VALUES (
  'b0000000-0000-0000-0000-000000000002'::uuid,
  'test+referral@skyyield.io',
  'Test',
  'Referral',
  'referral_partner',
  ARRAY['referral_partner'],
  false,
  true,
  'account_active',
  'a0000000-0000-0000-0000-000000000002'::uuid,
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (email) DO UPDATE SET
  user_type = EXCLUDED.user_type,
  user_roles = EXCLUDED.user_roles,
  referral_partner_id = EXCLUDED.referral_partner_id,
  notes = EXCLUDED.notes;

-- ============================================
-- 3. TEST CHANNEL PARTNER
-- ============================================

-- Create channel partner record
INSERT INTO channel_partners (
  id,
  company_name,
  contact_name,
  contact_email,
  contact_phone,
  pipeline_stage,
  commission_percentage,
  notes
) VALUES (
  'a0000000-0000-0000-0000-000000000003'::uuid,
  'Test Channel Partner Corp',
  'Test Channel',
  'test+channel@skyyield.io',
  '555-100-0003',
  'active',
  10.00,
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (id) DO UPDATE SET
  contact_email = EXCLUDED.contact_email,
  notes = EXCLUDED.notes;

-- Create user record for channel partner
INSERT INTO users (
  id,
  email,
  first_name,
  last_name,
  user_type,
  user_roles,
  is_admin,
  is_approved,
  portal_status,
  channel_partner_id,
  notes
) VALUES (
  'b0000000-0000-0000-0000-000000000003'::uuid,
  'test+channel@skyyield.io',
  'Test',
  'Channel',
  'channel_partner',
  ARRAY['channel_partner'],
  false,
  true,
  'account_active',
  'a0000000-0000-0000-0000-000000000003'::uuid,
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (email) DO UPDATE SET
  user_type = EXCLUDED.user_type,
  user_roles = EXCLUDED.user_roles,
  channel_partner_id = EXCLUDED.channel_partner_id,
  notes = EXCLUDED.notes;

-- ============================================
-- 4. TEST RELATIONSHIP PARTNER
-- ============================================

-- Create relationship partner record
INSERT INTO relationship_partners (
  id,
  company_name,
  contact_name,
  contact_email,
  contact_phone,
  pipeline_stage,
  revenue_share_percentage,
  notes
) VALUES (
  'a0000000-0000-0000-0000-000000000004'::uuid,
  'Test Relationship Partner LLC',
  'Test Relationship',
  'test+relationship@skyyield.io',
  '555-100-0004',
  'active',
  15.00,
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (id) DO UPDATE SET
  contact_email = EXCLUDED.contact_email,
  notes = EXCLUDED.notes;

-- Create user record for relationship partner
INSERT INTO users (
  id,
  email,
  first_name,
  last_name,
  user_type,
  user_roles,
  is_admin,
  is_approved,
  portal_status,
  relationship_partner_id,
  notes
) VALUES (
  'b0000000-0000-0000-0000-000000000004'::uuid,
  'test+relationship@skyyield.io',
  'Test',
  'Relationship',
  'relationship_partner',
  ARRAY['relationship_partner'],
  false,
  true,
  'account_active',
  'a0000000-0000-0000-0000-000000000004'::uuid,
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (email) DO UPDATE SET
  user_type = EXCLUDED.user_type,
  user_roles = EXCLUDED.user_roles,
  relationship_partner_id = EXCLUDED.relationship_partner_id,
  notes = EXCLUDED.notes;

-- ============================================
-- 5. TEST CONTRACTOR
-- ============================================

-- Create contractor record
INSERT INTO contractors (
  id,
  legal_name,
  dba_name,
  contact_email,
  contact_phone,
  pipeline_stage,
  hourly_rate,
  per_install_rate,
  notes
) VALUES (
  'a0000000-0000-0000-0000-000000000005'::uuid,
  'Test Contractor Services',
  'Test Contractor',
  'test+contractor@skyyield.io',
  '555-100-0005',
  'active',
  50.00,
  150.00,
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (id) DO UPDATE SET
  contact_email = EXCLUDED.contact_email,
  notes = EXCLUDED.notes;

-- Create user record for contractor
INSERT INTO users (
  id,
  email,
  first_name,
  last_name,
  user_type,
  user_roles,
  is_admin,
  is_approved,
  portal_status,
  contractor_id,
  notes
) VALUES (
  'b0000000-0000-0000-0000-000000000005'::uuid,
  'test+contractor@skyyield.io',
  'Test',
  'Contractor',
  'contractor',
  ARRAY['contractor'],
  false,
  true,
  'account_active',
  'a0000000-0000-0000-0000-000000000005'::uuid,
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (email) DO UPDATE SET
  user_type = EXCLUDED.user_type,
  user_roles = EXCLUDED.user_roles,
  contractor_id = EXCLUDED.contractor_id,
  notes = EXCLUDED.notes;

-- ============================================
-- 6. TEST EMPLOYEE
-- ============================================

-- Create employee record
INSERT INTO employees (
  id,
  legal_name,
  preferred_name,
  email,
  phone,
  department,
  job_title,
  employment_type,
  status,
  notes
) VALUES (
  'a0000000-0000-0000-0000-000000000006'::uuid,
  'Test Employee User',
  'Test Employee',
  'test+employee@skyyield.io',
  '555-100-0006',
  'Operations',
  'Test Position',
  'full_time',
  'active',
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  notes = EXCLUDED.notes;

-- Create user record for employee
INSERT INTO users (
  id,
  email,
  first_name,
  last_name,
  user_type,
  user_roles,
  is_admin,
  is_approved,
  portal_status,
  employee_id,
  notes
) VALUES (
  'b0000000-0000-0000-0000-000000000006'::uuid,
  'test+employee@skyyield.io',
  'Test',
  'Employee',
  'employee',
  ARRAY['employee'],
  false,
  true,
  'account_active',
  'a0000000-0000-0000-0000-000000000006'::uuid,
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (email) DO UPDATE SET
  user_type = EXCLUDED.user_type,
  user_roles = EXCLUDED.user_roles,
  employee_id = EXCLUDED.employee_id,
  notes = EXCLUDED.notes;

-- ============================================
-- 7. TEST STORE CUSTOMER
-- ============================================

-- Store customers don't need a separate partner record
-- Just create the user with store_customer role

INSERT INTO users (
  id,
  email,
  first_name,
  last_name,
  user_type,
  user_roles,
  is_admin,
  is_approved,
  portal_status,
  notes
) VALUES (
  'b0000000-0000-0000-0000-000000000007'::uuid,
  'test+store@skyyield.io',
  'Test',
  'Store',
  'store_customer',
  ARRAY['store_customer'],
  false,
  true,
  'account_active',
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (email) DO UPDATE SET
  user_type = EXCLUDED.user_type,
  user_roles = EXCLUDED.user_roles,
  notes = EXCLUDED.notes;

-- ============================================
-- 8. TEST CALCULATOR SUBSCRIBER
-- ============================================

-- Create calculator user record
INSERT INTO calculator_users (
  id,
  full_name,
  email,
  phone,
  company_name,
  subscription_status,
  subscription_tier,
  notes
) VALUES (
  'a0000000-0000-0000-0000-000000000008'::uuid,
  'Test Calculator User',
  'test+calculator@skyyield.io',
  '555-100-0008',
  'Test Calculator Company',
  'active',
  'pro',
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  notes = EXCLUDED.notes;

-- Create user record for calculator subscriber
INSERT INTO users (
  id,
  email,
  first_name,
  last_name,
  user_type,
  user_roles,
  is_admin,
  is_approved,
  portal_status,
  notes
) VALUES (
  'b0000000-0000-0000-0000-000000000008'::uuid,
  'test+calculator@skyyield.io',
  'Test',
  'Calculator',
  'calculator_subscriber',
  ARRAY['calculator_subscriber'],
  false,
  true,
  'account_active',
  'TEST ACCOUNT - For admin preview mode testing'
) ON CONFLICT (email) DO UPDATE SET
  user_type = EXCLUDED.user_type,
  user_roles = EXCLUDED.user_roles,
  notes = EXCLUDED.notes;

-- Commit transaction
COMMIT;

-- ============================================
-- VERIFICATION QUERY
-- ============================================
-- Run this to verify the test users were created:

SELECT
  u.email,
  u.user_type,
  u.user_roles,
  u.portal_status,
  CASE
    WHEN u.location_partner_ids IS NOT NULL AND array_length(u.location_partner_ids, 1) > 0 THEN 'location_partners'
    WHEN u.referral_partner_id IS NOT NULL THEN 'referral_partners'
    WHEN u.channel_partner_id IS NOT NULL THEN 'channel_partners'
    WHEN u.relationship_partner_id IS NOT NULL THEN 'relationship_partners'
    WHEN u.contractor_id IS NOT NULL THEN 'contractors'
    WHEN u.employee_id IS NOT NULL THEN 'employees'
    ELSE 'none'
  END as linked_entity_table
FROM users u
WHERE u.email LIKE 'test+%@skyyield.io'
ORDER BY u.email;

-- ============================================
-- CLEANUP QUERY (if needed)
-- ============================================
-- Uncomment and run to remove all test users:
/*
BEGIN;

-- Delete users
DELETE FROM users WHERE email LIKE 'test+%@skyyield.io';

-- Delete partner records
DELETE FROM location_partners WHERE contact_email = 'test+location@skyyield.io';
DELETE FROM referral_partners WHERE contact_email = 'test+referral@skyyield.io';
DELETE FROM channel_partners WHERE contact_email = 'test+channel@skyyield.io';
DELETE FROM relationship_partners WHERE contact_email = 'test+relationship@skyyield.io';
DELETE FROM contractors WHERE contact_email = 'test+contractor@skyyield.io';
DELETE FROM employees WHERE email = 'test+employee@skyyield.io';
DELETE FROM calculator_users WHERE email = 'test+calculator@skyyield.io';

COMMIT;
*/
