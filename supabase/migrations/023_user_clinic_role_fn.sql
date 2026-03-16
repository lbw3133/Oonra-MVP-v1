-- Reliable role lookup that bypasses RLS.
-- The direct query on clinic_memberships goes through a self-referencing
-- RLS policy that can fail in edge cases. This SECURITY DEFINER function
-- mirrors the user_clinic_ids() pattern — queries the raw table directly.
create or replace function public.user_clinic_role(p_clinic_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select role from public.clinic_memberships
  where user_id = auth.uid() and clinic_id = p_clinic_id;
$$;

-- Re-backfill: ensure every profile owner has a clinic_memberships row.
-- Safe: ON CONFLICT DO NOTHING preserves existing rows (invited members keep their role).
-- Only profiles without a membership get 'owner' — these are clinic creators
-- whose signup predated the trigger update in migration 014.
insert into clinic_memberships (clinic_id, user_id, role)
select clinic_id, id, 'owner' from profiles
on conflict (clinic_id, user_id) do nothing;

-- Re-apply trigger (idempotent). Ensures new signups always get a membership row,
-- even if migration 014's CREATE OR REPLACE didn't take effect.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  new_clinic_id uuid;
begin
  insert into public.clinics (name)
  values (coalesce(new.raw_user_meta_data->>'clinic_name', 'My Clinic'))
  returning id into new_clinic_id;

  insert into public.profiles (id, clinic_id, full_name, email, role)
  values (
    new.id, new_clinic_id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.email, ''), 'admin'
  );

  insert into public.clinic_memberships (clinic_id, user_id, role)
  values (new_clinic_id, new.id, 'owner');

  return new;
end;
$$;
