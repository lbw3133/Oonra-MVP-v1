-- Benchmark data tables for the estimate engine

-- Sources: metadata about where benchmark data came from
create table if not exists benchmark_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  source_type text not null default 'manual',
  imported_at timestamptz not null default now(),
  imported_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Rates: actual reimbursement rate data
create table if not exists benchmark_rates (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references benchmark_sources(id) on delete cascade,
  cpt_code text not null,
  payer text,
  state text,
  zip_prefix text,
  provider_type text,
  rate numeric(5,4) not null,
  confidence text not null default 'Medium',
  effective_date date,
  notes text,
  created_at timestamptz not null default now()
);

-- Indexes for efficient lookups
create index if not exists idx_benchmark_rates_cpt on benchmark_rates(cpt_code);
create index if not exists idx_benchmark_rates_payer on benchmark_rates(payer);
create index if not exists idx_benchmark_rates_cpt_payer on benchmark_rates(cpt_code, payer);

-- RLS: authenticated users can read, service role manages writes
alter table benchmark_sources enable row level security;
alter table benchmark_rates enable row level security;

create policy "Authenticated users can view benchmark sources"
  on benchmark_sources for select
  using (auth.role() = 'authenticated');

create policy "Authenticated users can view benchmark rates"
  on benchmark_rates for select
  using (auth.role() = 'authenticated');
