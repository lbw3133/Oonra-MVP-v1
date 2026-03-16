-- Auto-create clinic + profile when a new user signs up
-- Reads full_name and clinic_name from auth user metadata

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  new_clinic_id uuid;
begin
  -- Create a clinic for the new user
  insert into public.clinics (name)
  values (coalesce(new.raw_user_meta_data->>'clinic_name', 'My Clinic'))
  returning id into new_clinic_id;

  -- Create their profile
  insert into public.profiles (id, clinic_id, full_name, email, role)
  values (
    new.id,
    new_clinic_id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.email, ''),
    'admin'
  );

  return new;
end;
$$;

-- Fire after every new auth signup
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
