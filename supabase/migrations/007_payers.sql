-- Payers table
create table if not exists payers (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null,
  payer_type text,
  claims_address text,
  portal_url text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_payers_clinic_id on payers(clinic_id);

alter table payers enable row level security;

create policy "Users can view their clinic payers"
  on payers for select using (
    clinic_id in (
      select p.clinic_id from profiles p where p.id = auth.uid()
    )
  );

create policy "Users can insert payers for their clinic"
  on payers for insert with check (
    clinic_id in (
      select p.clinic_id from profiles p where p.id = auth.uid()
    )
  );

create policy "Users can update their clinic payers"
  on payers for update using (
    clinic_id in (
      select p.clinic_id from profiles p where p.id = auth.uid()
    )
  );

-- Add nullable payer_id FK on claims
alter table claims add column if not exists payer_id uuid references payers(id);
