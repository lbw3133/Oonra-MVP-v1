-- =============================================================================
-- 031: Critical indexes for dashboard/query performance
-- =============================================================================

-- Claims by clinic + status (dashboard filtered views, status counts)
CREATE INDEX IF NOT EXISTS idx_claims_clinic_status
  ON claims (clinic_id, status);

-- Claims by clinic + created_at (default sort order on claims list)
CREATE INDEX IF NOT EXISTS idx_claims_clinic_created
  ON claims (clinic_id, created_at DESC);

-- Patients by clinic + last_name (patient list search/sort)
CREATE INDEX IF NOT EXISTS idx_patients_clinic_lastname
  ON patients (clinic_id, last_name);

-- Claim events by claim_id + created_at (timeline queries)
CREATE INDEX IF NOT EXISTS idx_claim_events_claim_created
  ON claim_events (claim_id, created_at DESC);

-- Reimbursements by claim_id (claim detail page)
CREATE INDEX IF NOT EXISTS idx_reimbursements_claim
  ON reimbursements (claim_id);

-- Claim followups by clinic + incomplete (dashboard pending followups)
CREATE INDEX IF NOT EXISTS idx_followups_clinic_pending
  ON claim_followups (clinic_id, due_date)
  WHERE NOT completed;

-- Patient submissions by claim (patient portal)
CREATE INDEX IF NOT EXISTS idx_patient_submissions_claim
  ON patient_submissions (claim_id);

-- Patient reimbursements by claim (patient portal)
CREATE INDEX IF NOT EXISTS idx_patient_reimbursements_claim
  ON patient_reimbursements (claim_id);

-- Submission guides lookup by normalized payer name
CREATE INDEX IF NOT EXISTS idx_submission_guides_payer_norm
  ON submission_guides (payer_name_normalized);
