-- Lightweight follow-up tasks tied to claims
create table if not exists claim_followups (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  note text not null,
  due_date date,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_claim_followups_claim_id on claim_followups(claim_id);
create index if not exists idx_claim_followups_clinic_due on claim_followups(clinic_id, due_date) where not completed;

alter table claim_followups enable row level security;

create policy "Users can view clinic follow-ups"
  on claim_followups for select
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can insert clinic follow-ups"
  on claim_followups for insert
  with check (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can update clinic follow-ups"
  on claim_followups for update
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));
