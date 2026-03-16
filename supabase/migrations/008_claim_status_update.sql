-- Add new reimbursement workflow statuses: insurance_paid, patient_paid
-- These represent the out-of-network money flow:
--   draft → submitted → processing → insurance_paid → patient_paid → reimbursed
--   (denied can occur at any point)

alter table claims drop constraint if exists claims_status_check;
alter table claims add constraint claims_status_check check (
  status in ('draft', 'submitted', 'processing', 'insurance_paid', 'patient_paid', 'reimbursed', 'denied')
);
