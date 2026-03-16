-- Multi-user clinic memberships
create table if not exists clinic_memberships (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'staff' check (role in ('owner', 'admin', 'staff')),
  created_at timestamptz not null default now(),
  unique(clinic_id, user_id)
);

create index idx_memberships_user on clinic_memberships(user_id);
create index idx_memberships_clinic on clinic_memberships(clinic_id);

alter table clinic_memberships enable row level security;

create policy "Members can view clinic memberships"
  on clinic_memberships for select
  using (clinic_id in (
    select cm.clinic_id from clinic_memberships cm where cm.user_id = auth.uid()
  ));

-- Backfill: every existing profile becomes 'owner' of their clinic
insert into clinic_memberships (clinic_id, user_id, role)
select clinic_id, id, 'owner' from profiles
on conflict (clinic_id, user_id) do nothing;

-- Helper function: get user's clinic_ids (replaces profiles lookup in RLS)
create or replace function public.user_clinic_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select clinic_id from public.clinic_memberships where user_id = auth.uid();
$$;

-- Update auto-signup trigger to also create a membership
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

-- SECURITY DEFINER functions for member management

create or replace function public.invite_clinic_member(
  p_clinic_id uuid, p_email text, p_role text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller_role text;
  target_user_id uuid;
begin
  select role into caller_role from public.clinic_memberships
  where clinic_id = p_clinic_id and user_id = auth.uid();

  if caller_role is null or caller_role = 'staff' then
    return jsonb_build_object('error', 'Not authorized');
  end if;
  if p_role = 'admin' and caller_role != 'owner' then
    return jsonb_build_object('error', 'Only owners can add admins');
  end if;
  if p_role = 'owner' then
    return jsonb_build_object('error', 'Cannot add owners');
  end if;

  select id into target_user_id from auth.users where email = p_email;

  if target_user_id is null then
    return jsonb_build_object('error', 'No account found with that email. They must sign up first.');
  end if;
  if exists (
    select 1 from public.clinic_memberships
    where clinic_id = p_clinic_id and user_id = target_user_id
  ) then
    return jsonb_build_object('error', 'User is already a member of this clinic');
  end if;

  insert into public.clinic_memberships (clinic_id, user_id, role)
  values (p_clinic_id, target_user_id, p_role);

  update public.profiles
  set clinic_id = p_clinic_id, updated_at = now()
  where id = target_user_id;

  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.remove_clinic_member(
  p_clinic_id uuid, p_member_user_id uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller_role text;
  member_role text;
begin
  select role into caller_role from public.clinic_memberships
  where clinic_id = p_clinic_id and user_id = auth.uid();

  if caller_role is null or caller_role = 'staff' then
    return jsonb_build_object('error', 'Not authorized');
  end if;

  select role into member_role from public.clinic_memberships
  where clinic_id = p_clinic_id and user_id = p_member_user_id;

  if member_role is null then
    return jsonb_build_object('error', 'Member not found');
  end if;
  if member_role = 'owner' then
    return jsonb_build_object('error', 'Cannot remove the clinic owner');
  end if;
  if member_role = 'admin' and caller_role != 'owner' then
    return jsonb_build_object('error', 'Only owners can remove admins');
  end if;

  delete from public.clinic_memberships
  where clinic_id = p_clinic_id and user_id = p_member_user_id;

  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.update_member_role(
  p_clinic_id uuid, p_member_user_id uuid, p_new_role text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller_role text;
  member_role text;
begin
  select role into caller_role from public.clinic_memberships
  where clinic_id = p_clinic_id and user_id = auth.uid();

  if caller_role != 'owner' then
    return jsonb_build_object('error', 'Only owners can change roles');
  end if;
  if p_new_role not in ('admin', 'staff') then
    return jsonb_build_object('error', 'Invalid role');
  end if;
  if p_member_user_id = auth.uid() then
    return jsonb_build_object('error', 'Cannot change your own role');
  end if;

  select role into member_role from public.clinic_memberships
  where clinic_id = p_clinic_id and user_id = p_member_user_id;

  if member_role is null then
    return jsonb_build_object('error', 'Member not found');
  end if;
  if member_role = 'owner' then
    return jsonb_build_object('error', 'Cannot change owner role');
  end if;

  update public.clinic_memberships set role = p_new_role
  where clinic_id = p_clinic_id and user_id = p_member_user_id;

  return jsonb_build_object('success', true);
end;
$$;

-- ============================================================
-- UPDATE ALL RLS POLICIES: replace profiles-based lookup
-- with user_clinic_ids() function
-- ============================================================

-- CLINICS
drop policy if exists "Users can view own clinic" on clinics;
create policy "Users can view own clinic" on clinics for select
  using (id in (select user_clinic_ids()));

-- PATIENTS
drop policy if exists "Users can view clinic patients" on patients;
create policy "Users can view clinic patients" on patients for select
  using (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can insert clinic patients" on patients;
create policy "Users can insert clinic patients" on patients for insert
  with check (clinic_id in (select user_clinic_ids()));

-- CLAIMS
drop policy if exists "Users can view clinic claims" on claims;
create policy "Users can view clinic claims" on claims for select
  using (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can insert clinic claims" on claims;
create policy "Users can insert clinic claims" on claims for insert
  with check (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can update clinic claims" on claims;
create policy "Users can update clinic claims" on claims for update
  using (clinic_id in (select user_clinic_ids()));

-- REIMBURSEMENTS (via claim join)
drop policy if exists "Users can view clinic reimbursements" on reimbursements;
create policy "Users can view clinic reimbursements" on reimbursements for select
  using (claim_id in (
    select id from claims where clinic_id in (select user_clinic_ids())
  ));

drop policy if exists "Users can insert clinic reimbursements" on reimbursements;
create policy "Users can insert clinic reimbursements" on reimbursements for insert
  with check (claim_id in (
    select id from claims where clinic_id in (select user_clinic_ids())
  ));

-- CLAIM_EVENTS (via claim join)
drop policy if exists "Users can view events for their clinic claims" on claim_events;
create policy "Users can view events for their clinic claims" on claim_events for select
  using (claim_id in (
    select id from claims where clinic_id in (select user_clinic_ids())
  ));

drop policy if exists "Users can insert events for their clinic claims" on claim_events;
create policy "Users can insert events for their clinic claims" on claim_events for insert
  with check (claim_id in (
    select id from claims where clinic_id in (select user_clinic_ids())
  ));

-- PAYERS
drop policy if exists "Users can view their clinic payers" on payers;
create policy "Users can view their clinic payers" on payers for select
  using (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can insert payers for their clinic" on payers;
create policy "Users can insert payers for their clinic" on payers for insert
  with check (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can update their clinic payers" on payers;
create policy "Users can update their clinic payers" on payers for update
  using (clinic_id in (select user_clinic_ids()));

-- CLAIM_FOLLOWUPS
drop policy if exists "Users can view clinic follow-ups" on claim_followups;
create policy "Users can view clinic follow-ups" on claim_followups for select
  using (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can insert clinic follow-ups" on claim_followups;
create policy "Users can insert clinic follow-ups" on claim_followups for insert
  with check (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can update clinic follow-ups" on claim_followups;
create policy "Users can update clinic follow-ups" on claim_followups for update
  using (clinic_id in (select user_clinic_ids()));

-- CLAIM_DOCUMENTS
drop policy if exists "Users can view clinic documents" on claim_documents;
create policy "Users can view clinic documents" on claim_documents for select
  using (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can insert clinic documents" on claim_documents;
create policy "Users can insert clinic documents" on claim_documents for insert
  with check (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can delete clinic documents" on claim_documents;
create policy "Users can delete clinic documents" on claim_documents for delete
  using (clinic_id in (select user_clinic_ids()));

-- STORAGE (claim-documents bucket)
drop policy if exists "Users can upload clinic documents" on storage.objects;
create policy "Users can upload clinic documents" on storage.objects for insert
  with check (
    bucket_id = 'claim-documents'
    and (storage.foldername(name))[1] in (
      select clinic_id::text from clinic_memberships where user_id = auth.uid()
    )
  );

drop policy if exists "Users can read clinic documents" on storage.objects;
create policy "Users can read clinic documents" on storage.objects for select
  using (
    bucket_id = 'claim-documents'
    and (storage.foldername(name))[1] in (
      select clinic_id::text from clinic_memberships where user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete clinic documents" on storage.objects;
create policy "Users can delete clinic documents" on storage.objects for delete
  using (
    bucket_id = 'claim-documents'
    and (storage.foldername(name))[1] in (
      select clinic_id::text from clinic_memberships where user_id = auth.uid()
    )
  );

-- CLAIM_DENIALS
drop policy if exists "Users can view own clinic denials" on claim_denials;
create policy "Users can view own clinic denials" on claim_denials for select
  using (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can insert own clinic denials" on claim_denials;
create policy "Users can insert own clinic denials" on claim_denials for insert
  with check (clinic_id in (select user_clinic_ids()));

drop policy if exists "Users can update own clinic denials" on claim_denials;
create policy "Users can update own clinic denials" on claim_denials for update
  using (clinic_id in (select user_clinic_ids()));

-- Allow profiles to be viewable by clinic members (for team page)
create policy "Members can view clinic profiles"
  on profiles for select
  using (clinic_id in (select user_clinic_ids()));
