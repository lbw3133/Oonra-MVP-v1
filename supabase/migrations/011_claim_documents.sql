-- Claim document metadata
create table if not exists claim_documents (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  file_path text not null,
  file_name text not null,
  file_size bigint not null,
  mime_type text not null,
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_claim_documents_claim_id on claim_documents(claim_id);

alter table claim_documents enable row level security;

create policy "Users can view clinic documents"
  on claim_documents for select
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can insert clinic documents"
  on claim_documents for insert
  with check (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can delete clinic documents"
  on claim_documents for delete
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));

-- Supabase Storage bucket for claim documents
insert into storage.buckets (id, name, public)
values ('claim-documents', 'claim-documents', false)
on conflict (id) do nothing;

-- Storage RLS: users can upload to their clinic's folder
create policy "Users can upload clinic documents"
  on storage.objects for insert
  with check (
    bucket_id = 'claim-documents'
    and (storage.foldername(name))[1] in (
      select clinic_id::text from profiles where id = auth.uid()
    )
  );

-- Storage RLS: users can read their clinic's files
create policy "Users can read clinic documents"
  on storage.objects for select
  using (
    bucket_id = 'claim-documents'
    and (storage.foldername(name))[1] in (
      select clinic_id::text from profiles where id = auth.uid()
    )
  );

-- Storage RLS: users can delete their clinic's files
create policy "Users can delete clinic documents"
  on storage.objects for delete
  using (
    bucket_id = 'claim-documents'
    and (storage.foldername(name))[1] in (
      select clinic_id::text from profiles where id = auth.uid()
    )
  );
