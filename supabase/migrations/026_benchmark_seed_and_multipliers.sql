-- Priority 2: Seed benchmark_rates with CMS Physician Fee Schedule data
--            and add payer_multipliers table

-- ═══════════════════════════════════════════════════════════════════
-- 1. payer_multipliers table
-- ═══════════════════════════════════════════════════════════════════

create table if not exists payer_multipliers (
  id uuid primary key default gen_random_uuid(),
  payer_name text not null,
  payer_name_normalized text not null,
  multiplier numeric(4,2) not null,
  confidence text not null default 'Medium',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_payer_multipliers_normalized
  on payer_multipliers(payer_name_normalized);

alter table payer_multipliers enable row level security;

-- Anyone can read (used by public estimate widget)
create policy "Anyone can view payer multipliers"
  on payer_multipliers for select
  using (true);

-- Also allow anon to read benchmark data (for public estimate widget)
create policy "Anyone can view benchmark sources"
  on benchmark_sources for select
  using (true);

drop policy if exists "Authenticated users can view benchmark sources" on benchmark_sources;

create policy "Anyone can view benchmark rates"
  on benchmark_rates for select
  using (true);

drop policy if exists "Authenticated users can view benchmark rates" on benchmark_rates;

-- ═══════════════════════════════════════════════════════════════════
-- 2. Seed payer multipliers (commercial payer rates relative to Medicare)
-- ═══════════════════════════════════════════════════════════════════

insert into payer_multipliers (payer_name, payer_name_normalized, multiplier, confidence, notes) values
  ('Aetna',             'aetna',             1.40, 'Medium', 'Typical OON reimbursement ~1.4x Medicare'),
  ('Blue Cross Blue Shield', 'blue cross blue shield', 1.45, 'Medium', 'Typical OON reimbursement ~1.45x Medicare'),
  ('Blue Shield',       'blue shield',       1.45, 'Medium', 'Typical OON reimbursement ~1.45x Medicare'),
  ('Cigna',             'cigna',             1.35, 'Medium', 'Typical OON reimbursement ~1.35x Medicare'),
  ('UnitedHealthcare',  'unitedhealthcare',  1.30, 'Medium', 'Typically lower OON rates ~1.3x Medicare'),
  ('Humana',            'humana',            1.25, 'Low',    'Limited OON data ~1.25x Medicare'),
  ('Anthem',            'anthem',            1.40, 'Medium', 'Typical OON reimbursement ~1.4x Medicare'),
  ('Kaiser Permanente', 'kaiser permanente', 1.10, 'Low',    'Limited OON coverage ~1.1x Medicare')
on conflict do nothing;

-- ═══════════════════════════════════════════════════════════════════
-- 3. Seed benchmark source (CMS Physician Fee Schedule)
-- ═══════════════════════════════════════════════════════════════════

insert into benchmark_sources (id, name, description, source_type) values
  ('a0000000-0000-0000-0000-000000000001',
   'CMS Physician Fee Schedule 2025',
   'Medicare Physician Fee Schedule rates as fraction of typical OON charges. National and state-level rates for common PT CPT codes.',
   'cms_fee_schedule')
on conflict (id) do nothing;

-- ═══════════════════════════════════════════════════════════════════
-- 4. Seed benchmark rates
--    Rates are Medicare reimbursement as a fraction of typical OON charge.
--    payer = NULL means "Medicare baseline" (use payer_multipliers for commercial).
-- ═══════════════════════════════════════════════════════════════════

-- 97110 — Therapeutic Exercise ($95 typical OON charge, ~$32 Medicare = 0.34)
insert into benchmark_rates (source_id, cpt_code, payer, state, rate, confidence, notes) values
  ('a0000000-0000-0000-0000-000000000001', '97110', null, null, 0.3400, 'Medium', 'National average'),
  ('a0000000-0000-0000-0000-000000000001', '97110', null, 'CA', 0.3800, 'Medium', 'California — higher UCR'),
  ('a0000000-0000-0000-0000-000000000001', '97110', null, 'NY', 0.3700, 'Medium', 'New York — higher UCR'),
  ('a0000000-0000-0000-0000-000000000001', '97110', null, 'TX', 0.3200, 'Medium', 'Texas'),
  ('a0000000-0000-0000-0000-000000000001', '97110', null, 'FL', 0.3200, 'Medium', 'Florida')
on conflict do nothing;

-- 97530 — Therapeutic Activities ($95 typical, ~$30 Medicare = 0.32)
insert into benchmark_rates (source_id, cpt_code, payer, state, rate, confidence, notes) values
  ('a0000000-0000-0000-0000-000000000001', '97530', null, null, 0.3200, 'Medium', 'National average'),
  ('a0000000-0000-0000-0000-000000000001', '97530', null, 'CA', 0.3600, 'Medium', 'California'),
  ('a0000000-0000-0000-0000-000000000001', '97530', null, 'NY', 0.3500, 'Medium', 'New York'),
  ('a0000000-0000-0000-0000-000000000001', '97530', null, 'TX', 0.3000, 'Medium', 'Texas'),
  ('a0000000-0000-0000-0000-000000000001', '97530', null, 'FL', 0.3000, 'Medium', 'Florida')
on conflict do nothing;

-- 97140 — Manual Therapy ($100 typical, ~$30 Medicare = 0.30)
insert into benchmark_rates (source_id, cpt_code, payer, state, rate, confidence, notes) values
  ('a0000000-0000-0000-0000-000000000001', '97140', null, null, 0.3000, 'Medium', 'National average'),
  ('a0000000-0000-0000-0000-000000000001', '97140', null, 'CA', 0.3400, 'Medium', 'California'),
  ('a0000000-0000-0000-0000-000000000001', '97140', null, 'NY', 0.3300, 'Medium', 'New York'),
  ('a0000000-0000-0000-0000-000000000001', '97140', null, 'TX', 0.2800, 'Medium', 'Texas'),
  ('a0000000-0000-0000-0000-000000000001', '97140', null, 'FL', 0.2800, 'Medium', 'Florida')
on conflict do nothing;

-- 97012 — Mechanical Traction ($50 typical, ~$17 Medicare = 0.34)
insert into benchmark_rates (source_id, cpt_code, payer, state, rate, confidence, notes) values
  ('a0000000-0000-0000-0000-000000000001', '97012', null, null, 0.3400, 'Medium', 'National average'),
  ('a0000000-0000-0000-0000-000000000001', '97012', null, 'CA', 0.3800, 'Medium', 'California'),
  ('a0000000-0000-0000-0000-000000000001', '97012', null, 'NY', 0.3700, 'Medium', 'New York'),
  ('a0000000-0000-0000-0000-000000000001', '97012', null, 'TX', 0.3200, 'Medium', 'Texas'),
  ('a0000000-0000-0000-0000-000000000001', '97012', null, 'FL', 0.3200, 'Medium', 'Florida')
on conflict do nothing;

-- 97035 — Ultrasound ($50 typical, ~$18 Medicare = 0.36)
insert into benchmark_rates (source_id, cpt_code, payer, state, rate, confidence, notes) values
  ('a0000000-0000-0000-0000-000000000001', '97035', null, null, 0.3600, 'Medium', 'National average'),
  ('a0000000-0000-0000-0000-000000000001', '97035', null, 'CA', 0.4000, 'Medium', 'California'),
  ('a0000000-0000-0000-0000-000000000001', '97035', null, 'NY', 0.3900, 'Medium', 'New York'),
  ('a0000000-0000-0000-0000-000000000001', '97035', null, 'TX', 0.3400, 'Medium', 'Texas'),
  ('a0000000-0000-0000-0000-000000000001', '97035', null, 'FL', 0.3400, 'Medium', 'Florida')
on conflict do nothing;

-- 97018 — Hot or Cold Packs ($30 typical, ~$10 Medicare = 0.33)
insert into benchmark_rates (source_id, cpt_code, payer, state, rate, confidence, notes) values
  ('a0000000-0000-0000-0000-000000000001', '97018', null, null, 0.3300, 'Medium', 'National average'),
  ('a0000000-0000-0000-0000-000000000001', '97018', null, 'CA', 0.3700, 'Medium', 'California'),
  ('a0000000-0000-0000-0000-000000000001', '97018', null, 'NY', 0.3600, 'Medium', 'New York'),
  ('a0000000-0000-0000-0000-000000000001', '97018', null, 'TX', 0.3100, 'Medium', 'Texas'),
  ('a0000000-0000-0000-0000-000000000001', '97018', null, 'FL', 0.3100, 'Medium', 'Florida')
on conflict do nothing;

-- 97150 — Group Therapy ($50 typical, ~$15 Medicare = 0.30)
insert into benchmark_rates (source_id, cpt_code, payer, state, rate, confidence, notes) values
  ('a0000000-0000-0000-0000-000000000001', '97150', null, null, 0.3000, 'Medium', 'National average'),
  ('a0000000-0000-0000-0000-000000000001', '97150', null, 'CA', 0.3400, 'Medium', 'California'),
  ('a0000000-0000-0000-0000-000000000001', '97150', null, 'NY', 0.3300, 'Medium', 'New York'),
  ('a0000000-0000-0000-0000-000000000001', '97150', null, 'TX', 0.2800, 'Medium', 'Texas'),
  ('a0000000-0000-0000-0000-000000000001', '97150', null, 'FL', 0.2800, 'Medium', 'Florida')
on conflict do nothing;

-- 97116 — Gait Training ($90 typical, ~$30 Medicare = 0.33)
insert into benchmark_rates (source_id, cpt_code, payer, state, rate, confidence, notes) values
  ('a0000000-0000-0000-0000-000000000001', '97116', null, null, 0.3300, 'Medium', 'National average'),
  ('a0000000-0000-0000-0000-000000000001', '97116', null, 'CA', 0.3700, 'Medium', 'California'),
  ('a0000000-0000-0000-0000-000000000001', '97116', null, 'NY', 0.3600, 'Medium', 'New York'),
  ('a0000000-0000-0000-0000-000000000001', '97116', null, 'TX', 0.3100, 'Medium', 'Texas'),
  ('a0000000-0000-0000-0000-000000000001', '97116', null, 'FL', 0.3100, 'Medium', 'Florida')
on conflict do nothing;
