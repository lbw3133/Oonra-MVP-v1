-- Add public_token column to claims
alter table claims
  add column if not exists public_token uuid default gen_random_uuid() unique;

-- Backfill existing claims
update claims set public_token = gen_random_uuid() where public_token is null;

-- Make non-nullable after backfill
alter table claims alter column public_token set not null;

-- SECURITY DEFINER function to bypass RLS for public access
-- Returns only patient-safe data (no internal notes, clinic details, etc.)
create or replace function get_public_claim(p_token uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
  result jsonb;
begin
  select jsonb_build_object(
    'id', c.id,
    'status', c.status,
    'payer', c.payer,
    'cpt_code', c.cpt_code,
    'diagnosis_code', c.diagnosis_code,
    'charge_amount', c.charge_amount,
    'date_of_service', c.date_of_service,
    'submitted_at', c.submitted_at,
    'insurance_paid_amount', c.insurance_paid_amount,
    'patient_paid_amount', c.patient_paid_amount,
    'created_at', c.created_at,
    'updated_at', c.updated_at,
    'patient_name', p.first_name || ' ' || p.last_name,
    'reimbursements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'amount', r.amount,
        'paid_date', r.paid_date,
        'eob_reference', r.eob_reference
      ) order by r.created_at desc)
      from reimbursements r where r.claim_id = c.id
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'event_type', e.event_type,
        'event_description', e.event_description,
        'created_at', e.created_at
      ) order by e.created_at desc)
      from claim_events e
      where e.claim_id = c.id
      and e.event_type in (
        'claim_created', 'claim_submitted', 'status_changed',
        'reimbursement_added', 'insurance_payment_recorded',
        'patient_payment_recorded'
      )
    ), '[]'::jsonb),
    'documents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id,
        'file_name', d.file_name,
        'file_size', d.file_size,
        'file_path', d.file_path,
        'uploaded_at', d.uploaded_at
      ) order by d.uploaded_at desc)
      from claim_documents d where d.claim_id = c.id
    ), '[]'::jsonb)
  ) into result
  from claims c
  join patients p on p.id = c.patient_id
  where c.public_token = p_token;

  return result;
end;
$$;
