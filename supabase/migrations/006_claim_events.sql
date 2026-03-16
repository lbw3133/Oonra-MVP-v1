-- Claim activity events (append-only audit log)
create table if not exists claim_events (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims(id) on delete cascade,
  event_type text not null,
  event_description text not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create index if not exists idx_claim_events_claim_id on claim_events(claim_id);

alter table claim_events enable row level security;

create policy "Users can view events for their clinic claims"
  on claim_events for select using (
    claim_id in (
      select c.id from claims c
      join profiles p on p.clinic_id = c.clinic_id
      where p.id = auth.uid()
    )
  );

create policy "Users can insert events for their clinic claims"
  on claim_events for insert with check (
    claim_id in (
      select c.id from claims c
      join profiles p on p.clinic_id = c.clinic_id
      where p.id = auth.uid()
    )
  );
