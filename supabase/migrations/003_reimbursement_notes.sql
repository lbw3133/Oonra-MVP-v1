-- Add notes column to reimbursements (if not already present from 001)
-- Also add insert policy for reimbursements (if not already present from 001)
-- This migration is safe to run on both fresh and existing databases.

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'reimbursements' and column_name = 'notes'
  ) then
    alter table reimbursements add column notes text;
  end if;
end $$;

-- Ensure insert policy exists for reimbursements
do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'reimbursements' and policyname = 'Users can insert clinic reimbursements'
  ) then
    create policy "Users can insert clinic reimbursements"
      on reimbursements for insert
      with check (claim_id in (
        select id from claims
        where clinic_id in (select clinic_id from profiles where id = auth.uid())
      ));
  end if;
end $$;
