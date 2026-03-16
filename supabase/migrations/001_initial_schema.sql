-- Oonra MVP Schema
-- Out-of-Network Reimbursement Platform

create extension if not exists "uuid-ossp";

-- Clinics
create table clinics (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  npi text,
  tax_id text,
  phone text,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Profiles (linked to Supabase Auth users)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'provider' check (role in ('admin', 'provider')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Patients
create table patients (
  id uuid primary key default uuid_generate_v4(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  first_name text not null,
  last_name text not null,
  date_of_birth date not null,
  email text,
  phone text,
  insurance_payer text,
  insurance_member_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Claims
create table claims (
  id uuid primary key default uuid_generate_v4(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  payer text not null,
  cpt_code text not null,
  diagnosis_code text not null,
  charge_amount numeric(10,2) not null,
  date_of_service date not null,
  status text not null default 'draft' check (
    status in ('draft', 'submitted', 'processing', 'reimbursed', 'denied')
  ),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reimbursements
create table reimbursements (
  id uuid primary key default uuid_generate_v4(),
  claim_id uuid not null references claims(id) on delete cascade,
  amount numeric(10,2) not null,
  paid_date date,
  eob_reference text,
  notes text,
  created_at timestamptz not null default now()
);

-- Indexes
create index idx_profiles_clinic on profiles(clinic_id);
create index idx_patients_clinic on patients(clinic_id);
create index idx_claims_clinic on claims(clinic_id);
create index idx_claims_patient on claims(patient_id);
create index idx_claims_status on claims(status);
create index idx_reimbursements_claim on reimbursements(claim_id);

-- Row Level Security
alter table clinics enable row level security;
alter table profiles enable row level security;
alter table patients enable row level security;
alter table claims enable row level security;
alter table reimbursements enable row level security;

-- RLS Policies
create policy "Users can view own clinic"
  on clinics for select
  using (id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can view own profile"
  on profiles for select
  using (id = auth.uid());

create policy "Users can view clinic patients"
  on patients for select
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can insert clinic patients"
  on patients for insert
  with check (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can view clinic claims"
  on claims for select
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can insert clinic claims"
  on claims for insert
  with check (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can update clinic claims"
  on claims for update
  using (clinic_id in (select clinic_id from profiles where id = auth.uid()));

create policy "Users can view clinic reimbursements"
  on reimbursements for select
  using (claim_id in (
    select id from claims
    where clinic_id in (select clinic_id from profiles where id = auth.uid())
  ));

create policy "Users can insert clinic reimbursements"
  on reimbursements for insert
  with check (claim_id in (
    select id from claims
    where clinic_id in (select clinic_id from profiles where id = auth.uid())
  ));
