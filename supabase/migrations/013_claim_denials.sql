-- Structured denial and appeal tracking
create table if not exists claim_denials (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  denial_reason text not null,
  denial_code text,
  denial_date date not null,
  appeal_deadline date,
  appeal_submitted_at timestamptz,
  appeal_notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_claim_denials_claim on claim_denials(claim_id);

-- RLS
alter table claim_denials enable row level security;

create policy "Users can view own clinic denials"
  on claim_denials for select
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can insert own clinic denials"
  on claim_denials for insert
  with check (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can update own clinic denials"
  on claim_denials for update
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));
