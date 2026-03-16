-- Add submission tracking fields to claims
alter table claims
  add column if not exists submitted_at timestamptz,
  add column if not exists submission_reference text;
