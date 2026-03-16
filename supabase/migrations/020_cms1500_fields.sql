-- CMS-1500 core fields for claim submission readiness

-- Patients: address + sex
ALTER TABLE patients ADD COLUMN IF NOT EXISTS address_street text;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS address_city text;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS address_state text;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS address_zip text;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS sex text;

-- Claims: place of service, units, rendering provider
ALTER TABLE claims ADD COLUMN IF NOT EXISTS place_of_service text DEFAULT '11';
ALTER TABLE claims ADD COLUMN IF NOT EXISTS service_units integer DEFAULT 1;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS rendering_provider_name text;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS rendering_provider_npi text;

-- Clinics: taxonomy code
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS taxonomy_code text;
