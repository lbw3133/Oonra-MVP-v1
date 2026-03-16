-- Add onboarding tracking to clinics
alter table clinics
  add column if not exists onboarding_completed_at timestamptz;
