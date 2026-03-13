-- =============================================================================
-- ROI Tracking Migration for Devices and Venues
-- =============================================================================

-- =====================
-- DEVICES TABLE UPDATES
-- =====================

-- Add ROI tracking columns to devices table
ALTER TABLE devices
ADD COLUMN IF NOT EXISTS purchase_date DATE,
ADD COLUMN IF NOT EXISTS purchase_cost DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS installed_date DATE;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_devices_mac_address ON devices(mac_address);
CREATE INDEX IF NOT EXISTS idx_devices_venue_id ON devices(venue_id);
CREATE INDEX IF NOT EXISTS idx_devices_purchase_date ON devices(purchase_date);

-- =====================
-- VENUES TABLE UPDATES
-- =====================

-- Add ROI tracking columns to venues table
ALTER TABLE venues
ADD COLUMN IF NOT EXISTS total_device_cost DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS breakeven_hit BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS breakeven_date DATE;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_venues_location_partner_id ON venues(location_partner_id);

-- =====================
-- EARNINGS TABLE INDEXES (for ROI calculations)
-- =====================

-- Ensure earnings tables have proper indexes for ROI queries
CREATE INDEX IF NOT EXISTS idx_xnet_earnings_mac_address ON xnet_earnings(mac_address);
CREATE INDEX IF NOT EXISTS idx_xnet_earnings_venue_id ON xnet_earnings(venue_id);
CREATE INDEX IF NOT EXISTS idx_helium_earnings_mac_address ON helium_earnings(mac_address);
CREATE INDEX IF NOT EXISTS idx_helium_earnings_venue_id ON helium_earnings(venue_id);

-- =====================
-- COMMENTS
-- =====================

COMMENT ON COLUMN devices.purchase_date IS 'Date the device was purchased';
COMMENT ON COLUMN devices.purchase_cost IS 'Cost of the device in USD';
COMMENT ON COLUMN devices.installed_date IS 'Date the device was installed at venue';

COMMENT ON COLUMN venues.total_device_cost IS 'Sum of all device costs at this venue';
COMMENT ON COLUMN venues.breakeven_hit IS 'Whether the venue has hit breakeven';
COMMENT ON COLUMN venues.breakeven_date IS 'Date when venue hit breakeven (earnings >= cost)';

-- =====================
-- VERIFICATION
-- =====================

-- Verify columns were added
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'devices'
  AND column_name IN ('purchase_date', 'purchase_cost', 'installed_date');

SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'venues'
  AND column_name IN ('total_device_cost', 'breakeven_hit', 'breakeven_date');
