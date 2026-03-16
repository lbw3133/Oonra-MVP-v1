-- =============================================================================
-- 037: Medicare Physician Fee Schedule anchors
-- =============================================================================
-- Lookup table of Medicare national base prices per CPT code.
-- Used as the primary anchor for reimbursement estimates when no
-- payer-specific benchmark data is available.
--
-- Prices are national averages from the Medicare Physician Fee Schedule.
-- The estimate engine multiplies these by a payer-type multiplier
-- (e.g. commercial ×1.5, Medicaid ×0.8) for the final estimate.
-- =============================================================================

CREATE TABLE IF NOT EXISTS medicare_fee_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cpt_code text NOT NULL UNIQUE,
  description text NOT NULL,
  medicare_price numeric(10,2) NOT NULL,
  effective_year int NOT NULL DEFAULT 2024,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Fast lookup by CPT code (unique constraint already creates an index,
-- but an explicit one is belt-and-suspenders for clarity)
CREATE INDEX IF NOT EXISTS idx_medicare_fee_schedule_cpt
  ON medicare_fee_schedule (cpt_code);

ALTER TABLE medicare_fee_schedule ENABLE ROW LEVEL SECURITY;

-- Read-only for authenticated users (reference data)
CREATE POLICY "Authenticated users can view Medicare fee schedule"
  ON medicare_fee_schedule FOR SELECT
  TO authenticated
  USING (true);

-- No INSERT/UPDATE/DELETE policies — managed via migrations / service client

-- ---------------------------------------------------------------------------
-- Seed data: Medicare national base prices for therapy CPT codes
-- ---------------------------------------------------------------------------
INSERT INTO medicare_fee_schedule (cpt_code, description, medicare_price, effective_year)
VALUES
  ('97110', 'Therapeutic Exercise',           31.40, 2024),
  ('97530', 'Therapeutic Activities',         30.87, 2024),
  ('97140', 'Manual Therapy',                 28.93, 2024),
  ('97012', 'Mechanical Traction',            18.32, 2024),
  ('97035', 'Ultrasound Therapy',             16.59, 2024),
  ('97018', 'Hot or Cold Packs',               7.33, 2024),
  ('97150', 'Group Therapeutic Procedures',   17.86, 2024),
  ('97116', 'Gait Training',                  31.51, 2024),
  ('97161', 'PT Evaluation (Low)',            87.50, 2024),
  ('97162', 'PT Evaluation (Moderate)',       87.50, 2024),
  ('97163', 'PT Evaluation (High)',           87.50, 2024),
  ('98940', 'Chiropractic Manipulation 1-2',  30.63, 2024),
  ('98941', 'Chiropractic Manipulation 3-4',  41.06, 2024),
  ('98942', 'Chiropractic Manipulation 5',    51.49, 2024)
ON CONFLICT (cpt_code) DO UPDATE SET
  description    = EXCLUDED.description,
  medicare_price = EXCLUDED.medicare_price,
  effective_year = EXCLUDED.effective_year;
