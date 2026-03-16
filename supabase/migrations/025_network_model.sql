-- =============================================================================
-- 025: Network Model — Patient-Submission-First Architecture
-- =============================================================================
-- Adds new tables and status values for the patient-submission workflow.
-- All changes are additive — no existing data is modified or deleted.

-- ---------------------------------------------------------------------------
-- 1. Expand claim status constraint to include network statuses
-- ---------------------------------------------------------------------------
alter table claims drop constraint if exists claims_status_check;
alter table claims add constraint claims_status_check check (
  status in (
    'draft', 'sent_to_patient', 'patient_submitted',
    'submitted', 'processing', 'insurance_paid', 'patient_paid',
    'reimbursed', 'denied'
  )
);

-- Track when claim was sent to patient
alter table claims add column if not exists sent_to_patient_at timestamptz;

-- ---------------------------------------------------------------------------
-- 2. Submission guides — global, payer-level (NOT clinic-scoped)
-- ---------------------------------------------------------------------------
create table if not exists submission_guides (
  id uuid primary key default gen_random_uuid(),
  payer_name text not null,
  payer_name_normalized text not null,
  preferred_method text not null default 'portal',
  portal_url text,
  portal_instructions text,
  mail_address text,
  mail_instructions text,
  fax_number text,
  fax_instructions text,
  requires_cms1500 boolean not null default true,
  requires_superbill boolean not null default false,
  additional_docs_notes text,
  typical_processing_days integer,
  notes text,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_submission_guides_normalized
  on submission_guides(payer_name_normalized);

-- No RLS on submission_guides — accessed via SECURITY DEFINER functions
-- or server-side queries. This is global Oonra data.
alter table submission_guides enable row level security;

-- Authenticated users can read submission guides
create policy "Authenticated users can read submission guides"
  on submission_guides for select
  using (auth.role() = 'authenticated');

-- ---------------------------------------------------------------------------
-- 3. Link payers to global submission guides
-- ---------------------------------------------------------------------------
alter table payers add column if not exists submission_guide_id uuid references submission_guides(id);

-- ---------------------------------------------------------------------------
-- 4. Patient submissions — patient records submitting to payer
-- ---------------------------------------------------------------------------
create table if not exists patient_submissions (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims(id) on delete cascade,
  public_token uuid not null,
  submitted_at timestamptz not null default now(),
  submission_method text,
  confirmation_number text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_patient_submissions_claim_id
  on patient_submissions(claim_id);
create index if not exists idx_patient_submissions_token
  on patient_submissions(public_token);

-- No RLS — accessed via SECURITY DEFINER functions (token-based)
alter table patient_submissions enable row level security;

-- Provider can see patient submissions for their clinic's claims
create policy "Users can view patient submissions for clinic claims"
  on patient_submissions for select
  using (
    claim_id in (
      select id from claims where clinic_id in (
        select clinic_id from profiles where id = auth.uid()
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Patient documents — patient uploads EOBs, receipts
-- ---------------------------------------------------------------------------
create table if not exists patient_documents (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims(id) on delete cascade,
  public_token uuid not null,
  document_type text not null,
  file_path text not null,
  file_name text not null,
  file_size bigint not null,
  mime_type text not null,
  notes text,
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_patient_documents_claim_id
  on patient_documents(claim_id);
create index if not exists idx_patient_documents_token
  on patient_documents(public_token);

alter table patient_documents enable row level security;

create policy "Users can view patient documents for clinic claims"
  on patient_documents for select
  using (
    claim_id in (
      select id from claims where clinic_id in (
        select clinic_id from profiles where id = auth.uid()
      )
    )
  );

-- Storage bucket for patient-uploaded documents
insert into storage.buckets (id, name, public)
values ('patient-documents', 'patient-documents', false)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 6. Patient reimbursements — patient records receiving payment
-- ---------------------------------------------------------------------------
create table if not exists patient_reimbursements (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims(id) on delete cascade,
  public_token uuid not null,
  amount numeric(10,2) not null,
  received_date date,
  method text,
  eob_reference text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_patient_reimbursements_claim_id
  on patient_reimbursements(claim_id);
create index if not exists idx_patient_reimbursements_token
  on patient_reimbursements(public_token);

alter table patient_reimbursements enable row level security;

create policy "Users can view patient reimbursements for clinic claims"
  on patient_reimbursements for select
  using (
    claim_id in (
      select id from claims where clinic_id in (
        select clinic_id from profiles where id = auth.uid()
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 7. SECURITY DEFINER functions for patient portal actions
-- ---------------------------------------------------------------------------

-- 7a. Record patient submission (patient confirms they submitted to payer)
create or replace function record_patient_submission(
  p_token uuid,
  p_method text default null,
  p_confirmation text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_claim_id uuid;
  v_submission_id uuid;
begin
  -- Find claim by public token
  select id into v_claim_id
  from claims
  where public_token = p_token
    and status = 'sent_to_patient';

  if v_claim_id is null then
    return jsonb_build_object('error', 'Claim not found or not in correct status');
  end if;

  -- Insert patient submission record
  insert into patient_submissions (claim_id, public_token, submission_method, confirmation_number, notes)
  values (v_claim_id, p_token, p_method, p_confirmation, p_notes)
  returning id into v_submission_id;

  -- Update claim status
  update claims
  set status = 'patient_submitted',
      updated_at = now()
  where id = v_claim_id;

  -- Record event
  insert into claim_events (claim_id, event_type, event_description)
  values (v_claim_id, 'patient_submitted', 'Patient confirmed claim submission to payer');

  return jsonb_build_object('success', true, 'id', v_submission_id);
end;
$$;

-- 7b. Record patient reimbursement (patient received payment)
create or replace function record_patient_reimbursement(
  p_token uuid,
  p_amount numeric,
  p_received_date date default null,
  p_method text default null,
  p_eob_reference text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_claim_id uuid;
  v_reimbursement_id uuid;
begin
  -- Find claim by public token
  select id into v_claim_id
  from claims
  where public_token = p_token;

  if v_claim_id is null then
    return jsonb_build_object('error', 'Claim not found');
  end if;

  -- Insert patient reimbursement record
  insert into patient_reimbursements (claim_id, public_token, amount, received_date, method, eob_reference, notes)
  values (v_claim_id, p_token, p_amount, p_received_date, p_method, p_eob_reference, p_notes)
  returning id into v_reimbursement_id;

  -- Update claim status to reimbursed
  update claims
  set status = 'reimbursed',
      updated_at = now()
  where id = v_claim_id;

  -- Record event
  insert into claim_events (claim_id, event_type, event_description)
  values (v_claim_id, 'patient_reimbursement_recorded',
    'Patient reported reimbursement of $' || p_amount::text);

  return jsonb_build_object('success', true, 'id', v_reimbursement_id);
end;
$$;

-- 7c. Report patient denial
create or replace function report_patient_denial(
  p_token uuid,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_claim_id uuid;
begin
  -- Find claim by public token
  select id into v_claim_id
  from claims
  where public_token = p_token;

  if v_claim_id is null then
    return jsonb_build_object('error', 'Claim not found');
  end if;

  -- Update claim status
  update claims
  set status = 'denied',
      updated_at = now()
  where id = v_claim_id;

  -- Record event
  insert into claim_events (claim_id, event_type, event_description)
  values (v_claim_id, 'patient_denial_reported',
    'Patient reported claim denial' || coalesce(': ' || p_reason, ''));

  return jsonb_build_object('success', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Update get_public_claim() to return network data
-- ---------------------------------------------------------------------------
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
    'sent_to_patient_at', c.sent_to_patient_at,
    'insurance_paid_amount', c.insurance_paid_amount,
    'patient_paid_amount', c.patient_paid_amount,
    'estimated_reimbursement_amount', c.estimated_reimbursement_amount,
    'estimated_patient_responsibility', c.estimated_patient_responsibility,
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
        'patient_payment_recorded', 'claim_sent_to_patient',
        'patient_submitted', 'patient_reimbursement_recorded',
        'patient_denial_reported'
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
    ), '[]'::jsonb),
    'submission_guide', (
      select jsonb_build_object(
        'id', sg.id,
        'payer_name', sg.payer_name,
        'preferred_method', sg.preferred_method,
        'portal_url', sg.portal_url,
        'portal_instructions', sg.portal_instructions,
        'mail_address', sg.mail_address,
        'mail_instructions', sg.mail_instructions,
        'fax_number', sg.fax_number,
        'fax_instructions', sg.fax_instructions,
        'requires_cms1500', sg.requires_cms1500,
        'requires_superbill', sg.requires_superbill,
        'additional_docs_notes', sg.additional_docs_notes,
        'typical_processing_days', sg.typical_processing_days,
        'notes', sg.notes
      )
      from submission_guides sg
      where sg.payer_name_normalized = lower(trim(c.payer))
      limit 1
    ),
    'patient_submissions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ps.id,
        'submitted_at', ps.submitted_at,
        'submission_method', ps.submission_method,
        'confirmation_number', ps.confirmation_number,
        'notes', ps.notes
      ) order by ps.submitted_at desc)
      from patient_submissions ps where ps.claim_id = c.id
    ), '[]'::jsonb),
    'patient_documents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pd.id,
        'document_type', pd.document_type,
        'file_name', pd.file_name,
        'file_size', pd.file_size,
        'file_path', pd.file_path,
        'uploaded_at', pd.uploaded_at,
        'notes', pd.notes
      ) order by pd.uploaded_at desc)
      from patient_documents pd where pd.claim_id = c.id
    ), '[]'::jsonb),
    'patient_reimbursements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pr.id,
        'amount', pr.amount,
        'received_date', pr.received_date,
        'method', pr.method,
        'eob_reference', pr.eob_reference,
        'notes', pr.notes,
        'created_at', pr.created_at
      ) order by pr.created_at desc)
      from patient_reimbursements pr where pr.claim_id = c.id
    ), '[]'::jsonb)
  ) into result
  from claims c
  join patients p on p.id = c.patient_id
  where c.public_token = p_token;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Seed initial submission guides (top 5 payers)
-- ---------------------------------------------------------------------------
insert into submission_guides (payer_name, payer_name_normalized, preferred_method, portal_url, portal_instructions, mail_address, requires_cms1500, typical_processing_days, notes)
values
  (
    'Aetna',
    'aetna',
    'portal',
    'https://www.aetna.com/individuals-families/claims-payments/submit-a-claim.html',
    '1. Log in to your Aetna member portal at aetna.com
2. Go to "Claims" > "Submit a Claim"
3. Select "Out-of-Network" claim type
4. Upload your CMS-1500 form and any supporting documents
5. Review and submit
6. Save your confirmation number',
    'Aetna, P.O. Box 981106, El Paso, TX 79998-1106',
    true,
    30,
    'Aetna typically processes out-of-network claims within 30 days. You can check status online.'
  ),
  (
    'Blue Cross Blue Shield',
    'blue cross blue shield',
    'mail',
    null,
    null,
    'Contact your local BCBS plan for the correct claims address — it varies by state.',
    true,
    45,
    'BCBS plans are state-specific. Processing times and submission methods vary. Check the back of your insurance card for your plan''s claims address.'
  ),
  (
    'UnitedHealthcare',
    'unitedhealthcare',
    'portal',
    'https://www.uhc.com/member-resources/submit-a-claim',
    '1. Log in to myuhc.com
2. Navigate to "Claims & Accounts"
3. Click "Submit a Claim"
4. Choose "Medical" claim type
5. Fill in provider and service details
6. Upload your CMS-1500 form
7. Submit and note the confirmation number',
    'UnitedHealthcare, P.O. Box 30555, Salt Lake City, UT 84130-0555',
    true,
    30,
    'UHC offers both online and mail submission. Online is faster.'
  ),
  (
    'Cigna',
    'cigna',
    'portal',
    'https://my.cigna.com/web/public/guest',
    '1. Log in to myCigna.com
2. Go to "Claims" section
3. Click "Submit a Claim"
4. Upload your completed CMS-1500 form
5. Add any supporting documentation
6. Review and submit',
    'Cigna, P.O. Box 188061, Chattanooga, TN 37422',
    true,
    30,
    'Cigna processes most out-of-network claims within 30 days.'
  ),
  (
    'Anthem',
    'anthem',
    'portal',
    'https://www.anthem.com/claims',
    '1. Log in to anthem.com
2. Navigate to "Claims" > "Submit a Claim"
3. Select out-of-network claim
4. Upload your CMS-1500 form
5. Submit and save confirmation',
    'Anthem, P.O. Box 105187, Atlanta, GA 30348',
    true,
    30,
    'Anthem is part of the BCBS network. Check your specific Anthem plan for details.'
  )
on conflict do nothing;
