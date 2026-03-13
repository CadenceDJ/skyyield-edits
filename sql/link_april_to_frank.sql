-- Link April (referral partner) to Frank (location partner)
-- Run these queries in Supabase SQL Editor

-- STEP 1: Find April's referral_partner ID
-- Try different search patterns
SELECT id, partner_id, contact_name, company_name, email
FROM referral_partners
WHERE company_name ILIKE '%april%'
   OR contact_name ILIKE '%april%'
   OR email ILIKE '%april%';

-- Also check channel_partners (April might be there)
SELECT id, partner_id, contact_name, company_name, email
FROM channel_partners
WHERE company_name ILIKE '%april%'
   OR contact_name ILIKE '%april%'
   OR email ILIKE '%april%';

-- STEP 2: Find Frank's location_partner ID (Phenix City)
SELECT id, partner_id, company_legal_name, contact_name, referred_by_partner_id
FROM location_partners
WHERE company_legal_name ILIKE '%phenix%'
   OR contact_name ILIKE '%frank%';

-- STEP 3: Update Frank's record to link to April
-- Replace [APRIL_UUID] with the actual UUID from Step 1
-- Example:
-- UPDATE location_partners
-- SET referred_by_partner_id = '[APRIL_UUID]',
--     referral_source = 'referral',
--     updated_at = NOW()
-- WHERE id = '[FRANK_UUID]';

-- Common Frank UUID mentioned in prompt:
-- UPDATE location_partners
-- SET referred_by_partner_id = '[APRIL_UUID]',
--     referral_source = 'referral',
--     updated_at = NOW()
-- WHERE id = '896ae360-57a6-41e8-bc5e-180d143c2758';

-- STEP 4: Verify the update
SELECT
  lp.id,
  lp.partner_id,
  lp.company_legal_name,
  lp.referred_by_partner_id,
  lp.referral_source,
  rp.contact_name as referred_by_name,
  rp.partner_id as referrer_partner_id
FROM location_partners lp
LEFT JOIN referral_partners rp ON lp.referred_by_partner_id = rp.id
WHERE lp.id = '896ae360-57a6-41e8-bc5e-180d143c2758';
