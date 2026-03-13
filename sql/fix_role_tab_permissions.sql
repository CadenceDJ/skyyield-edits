-- ============================================================================
-- FIX ROLE TAB PERMISSIONS - Ensure only 27 authorized tabs exist
-- Run this in Supabase SQL Editor
-- ============================================================================

-- Step 1: Delete any unauthorized tabs from role_tab_permissions
DELETE FROM role_tab_permissions
WHERE tab_id NOT IN (
  -- OVERVIEW (6 tabs)
  'lp_overview',
  'rp_overview',
  'cp_overview',
  'relp_overview',
  'con_overview',
  'emp_overview',
  -- PARTNER (7 tabs)
  'venues',
  'devices',
  'referrals',
  'clients',
  'jobs',
  'payments',
  'materials',
  -- ADMIN (10 tabs)
  'pipeline',
  'crm',
  'users',
  'follow_ups',
  'commissions',
  'forms',
  'analytics',
  'device_purchases',
  'store_products',
  'approved_products',
  -- TOOLS (4 tabs)
  'blog',
  'calculators',
  'purchases',
  'settings'
);

-- Step 2: Delete orphaned tabs that were removed (subscriptions, documents, purchase_history, activity_log, alerts)
DELETE FROM role_tab_permissions WHERE tab_id IN (
  'subscriptions',
  'documents',
  'purchase_history',
  'activity_log',
  'alerts'
);

-- Step 3: Ensure all 9 roles exist with proper permissions for the 27 tabs
-- This uses UPSERT to avoid duplicates

-- Helper: Create a function to seed permissions for a role
DO $
DECLARE
  r_role TEXT;
  r_tab TEXT;
  r_can_view BOOLEAN;
  r_can_edit BOOLEAN;
BEGIN
  -- Loop through each role
  FOR r_role IN SELECT unnest(ARRAY[
    'admin', 'employee', 'location_partner', 'referral_partner',
    'channel_partner', 'relationship_partner', 'contractor',
    'store_customer', 'calculator_subscriber'
  ])
  LOOP
    -- Loop through each of the 27 tabs
    FOR r_tab IN SELECT unnest(ARRAY[
      'lp_overview', 'rp_overview', 'cp_overview', 'relp_overview', 'con_overview', 'emp_overview',
      'venues', 'devices', 'referrals', 'clients', 'jobs', 'payments', 'materials',
      'pipeline', 'crm', 'users', 'follow_ups', 'commissions', 'forms', 'analytics',
      'device_purchases', 'store_products', 'approved_products',
      'blog', 'calculators', 'purchases', 'settings'
    ])
    LOOP
      -- Determine default permissions based on role and tab
      -- Admin gets everything
      IF r_role = 'admin' THEN
        r_can_view := true;
        r_can_edit := true;
      -- Employee gets pipeline access
      ELSIF r_role = 'employee' THEN
        r_can_view := r_tab IN ('emp_overview', 'pipeline', 'analytics', 'materials', 'settings');
        r_can_edit := r_tab IN ('pipeline', 'settings');
      -- Location Partner
      ELSIF r_role = 'location_partner' THEN
        r_can_view := r_tab IN ('lp_overview', 'venues', 'devices', 'referrals', 'payments', 'materials', 'forms', 'analytics', 'calculators', 'settings', 'follow_ups', 'crm');
        r_can_edit := r_tab IN ('settings');
      -- Referral Partner
      ELSIF r_role = 'referral_partner' THEN
        r_can_view := r_tab IN ('rp_overview', 'referrals', 'payments', 'materials', 'forms', 'analytics', 'settings');
        r_can_edit := r_tab IN ('referrals', 'settings');
      -- Channel Partner
      ELSIF r_role = 'channel_partner' THEN
        r_can_view := r_tab IN ('cp_overview', 'referrals', 'clients', 'payments', 'materials', 'forms', 'analytics', 'settings');
        r_can_edit := r_tab IN ('clients', 'settings');
      -- Relationship Partner
      ELSIF r_role = 'relationship_partner' THEN
        r_can_view := r_tab IN ('relp_overview', 'referrals', 'clients', 'payments', 'materials', 'forms', 'analytics', 'settings');
        r_can_edit := r_tab IN ('referrals', 'settings');
      -- Contractor
      ELSIF r_role = 'contractor' THEN
        r_can_view := r_tab IN ('con_overview', 'jobs', 'payments', 'materials', 'forms', 'analytics', 'settings');
        r_can_edit := r_tab IN ('jobs', 'settings');
      -- Store Customer
      ELSIF r_role = 'store_customer' THEN
        r_can_view := r_tab IN ('purchases', 'settings', 'store_products');
        r_can_edit := r_tab IN ('settings');
      -- Calculator Subscriber
      ELSIF r_role = 'calculator_subscriber' THEN
        r_can_view := r_tab IN ('calculators', 'settings');
        r_can_edit := r_tab IN ('calculators', 'settings');
      ELSE
        r_can_view := false;
        r_can_edit := false;
      END IF;

      -- Insert or update the permission
      INSERT INTO role_tab_permissions (role, tab_id, can_view, can_edit, created_at, updated_at)
      VALUES (r_role, r_tab, r_can_view, r_can_edit, NOW(), NOW())
      ON CONFLICT (role, tab_id)
      DO UPDATE SET
        can_view = EXCLUDED.can_view,
        can_edit = EXCLUDED.can_edit,
        updated_at = NOW()
      WHERE role_tab_permissions.can_view IS DISTINCT FROM EXCLUDED.can_view
         OR role_tab_permissions.can_edit IS DISTINCT FROM EXCLUDED.can_edit;
    END LOOP;
  END LOOP;
END $;

-- Step 4: Verify the cleanup
SELECT
  role,
  COUNT(*) as tab_count,
  SUM(CASE WHEN can_view THEN 1 ELSE 0 END) as viewable_tabs
FROM role_tab_permissions
GROUP BY role
ORDER BY role;

-- Step 5: Show all tabs for location_partner (for verification)
SELECT tab_id, can_view, can_edit
FROM role_tab_permissions
WHERE role = 'location_partner'
ORDER BY tab_id;
