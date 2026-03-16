-- Clinic notification preferences

create table if not exists clinic_notification_preferences (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  notify_on_submission boolean not null default true,
  notify_on_reimbursement boolean not null default true,
  notify_on_denial boolean not null default true,
  reminder_days_after_visit integer not null default 7,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(clinic_id)
);

alter table clinic_notification_preferences enable row level security;

create policy "Users can view their clinic notification preferences"
  on clinic_notification_preferences for select
  using (
    clinic_id in (select user_clinic_ids())
  );

create policy "Users can insert their clinic notification preferences"
  on clinic_notification_preferences for insert
  with check (
    clinic_id in (select user_clinic_ids())
  );

create policy "Users can update their clinic notification preferences"
  on clinic_notification_preferences for update
  using (
    clinic_id in (select user_clinic_ids())
  );
