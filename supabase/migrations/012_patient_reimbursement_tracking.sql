-- Track insurance-to-patient and patient-to-provider payment details
alter table claims
  add column if not exists insurance_paid_at timestamptz,
  add column if not exists insurance_paid_amount numeric(10,2),
  add column if not exists patient_paid_at timestamptz,
  add column if not exists patient_paid_amount numeric(10,2),
  add column if not exists collection_notes text;
