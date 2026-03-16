-- Add estimate_source to track auto vs manual estimates
ALTER TABLE claims
  ADD COLUMN IF NOT EXISTS estimate_source text;

-- Backfill existing estimates as manual
UPDATE claims
  SET estimate_source = 'manual'
  WHERE estimated_reimbursement_amount IS NOT NULL
     OR estimated_patient_responsibility IS NOT NULL;
