-- Extend patients with richer insurance and consent fields

alter table patients
  add column if not exists insurance_group_id text,
  add column if not exists subscriber_name text,
  add column if not exists subscriber_dob date,
  add column if not exists relationship_to_subscriber text,
  add column if not exists consent_signed boolean not null default false,
  add column if not exists consent_signed_at timestamptz;

-- Allow clinic users to update their patients
do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'patients' and policyname = 'Users can update clinic patients'
  ) then
    create policy "Users can update clinic patients"
      on patients for update
      using (clinic_id in (select clinic_id from profiles where id = auth.uid()));
  end if;
end $$;
