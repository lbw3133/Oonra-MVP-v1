-- Workflow hardening: submission method tracking
ALTER TABLE claims ADD COLUMN IF NOT EXISTS submission_method text;
