-- Pre-CMS-1500 hardening: structured clinic address + claim modifiers

-- Clinics: structured address fields (keeping freeform `address` for backward compat)
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS address_street text;
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS address_city text;
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS address_state text;
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS address_zip text;

-- Claims: CPT modifier(s)
ALTER TABLE claims ADD COLUMN IF NOT EXISTS modifiers text;
