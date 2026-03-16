-- Add missing UPDATE policy on clinics table.
-- Without this, clinic updates via RLS-bound queries silently do nothing.
-- Application-level checks (owner/admin only) still enforce role restrictions.
create policy "Members can update own clinic"
  on clinics for update
  using (id in (select user_clinic_ids()));
