/**
 * Seed benchmark data for the estimate engine.
 *
 * Usage:
 *   npx tsx scripts/seed-benchmarks.ts
 *
 * Requires environment variables (reads from .env.local automatically):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */

import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

// Load .env.local
config({ path: ".env.local" });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

const SOURCE = {
  name: "Oonra Therapy Benchmarks 2025",
  description:
    "Initial benchmark rates for common therapy CPT codes based on industry averages.",
  source_type: "manual",
};

const RATES: Array<{
  cpt_code: string;
  payer: string | null;
  rate: number;
  confidence: string;
  notes: string;
}> = [
  // ── 90837: Psychotherapy, 60 min ──
  {
    cpt_code: "90837",
    payer: null,
    rate: 0.65,
    confidence: "Medium",
    notes: "Base rate, 60-min psychotherapy",
  },
  {
    cpt_code: "90837",
    payer: "Aetna",
    rate: 0.65,
    confidence: "Medium",
    notes: "Aetna, 60-min psychotherapy",
  },
  {
    cpt_code: "90837",
    payer: "Cigna",
    rate: 0.62,
    confidence: "Medium",
    notes: "Cigna, 60-min psychotherapy",
  },
  {
    cpt_code: "90837",
    payer: "Blue Shield",
    rate: 0.68,
    confidence: "Medium",
    notes: "Blue Shield, 60-min psychotherapy",
  },
  {
    cpt_code: "90837",
    payer: "United",
    rate: 0.58,
    confidence: "Medium",
    notes: "UnitedHealthcare, 60-min psychotherapy",
  },

  // ── 90834: Psychotherapy, 45 min ──
  {
    cpt_code: "90834",
    payer: null,
    rate: 0.65,
    confidence: "Medium",
    notes: "Base rate, 45-min psychotherapy",
  },
  {
    cpt_code: "90834",
    payer: "Aetna",
    rate: 0.65,
    confidence: "Medium",
    notes: "Aetna, 45-min psychotherapy",
  },
  {
    cpt_code: "90834",
    payer: "Cigna",
    rate: 0.62,
    confidence: "Medium",
    notes: "Cigna, 45-min psychotherapy",
  },
  {
    cpt_code: "90834",
    payer: "Blue Shield",
    rate: 0.68,
    confidence: "Medium",
    notes: "Blue Shield, 45-min psychotherapy",
  },
  {
    cpt_code: "90834",
    payer: "United",
    rate: 0.59,
    confidence: "Medium",
    notes: "UnitedHealthcare, 45-min psychotherapy",
  },

  // ── 90791: Psychiatric diagnostic evaluation ──
  {
    cpt_code: "90791",
    payer: null,
    rate: 0.6,
    confidence: "Medium",
    notes: "Base rate, psychiatric diagnostic evaluation",
  },
  {
    cpt_code: "90791",
    payer: "Aetna",
    rate: 0.6,
    confidence: "Medium",
    notes: "Aetna, psychiatric diagnostic evaluation",
  },
  {
    cpt_code: "90791",
    payer: "Cigna",
    rate: 0.57,
    confidence: "Medium",
    notes: "Cigna, psychiatric diagnostic evaluation",
  },
  {
    cpt_code: "90791",
    payer: "Blue Shield",
    rate: 0.63,
    confidence: "Medium",
    notes: "Blue Shield, psychiatric diagnostic evaluation",
  },
  {
    cpt_code: "90791",
    payer: "United",
    rate: 0.54,
    confidence: "Medium",
    notes: "UnitedHealthcare, psychiatric diagnostic evaluation",
  },
];

async function main() {
  console.log("Seeding benchmark data...\n");

  // Insert source
  const { data: source, error: sourceError } = await supabase
    .from("benchmark_sources")
    .insert(SOURCE)
    .select("id")
    .single();

  if (sourceError || !source) {
    console.error("Failed to insert benchmark source:", sourceError?.message);
    process.exit(1);
  }

  console.log(`Created benchmark source: ${source.id}`);
  console.log(`  Name: ${SOURCE.name}`);

  // Insert rates
  const ratesToInsert = RATES.map((r) => ({
    source_id: source.id,
    ...r,
    state: null,
    zip_prefix: null,
    provider_type: null,
    effective_date: "2025-01-01",
  }));

  const { error: ratesError } = await supabase
    .from("benchmark_rates")
    .insert(ratesToInsert);

  if (ratesError) {
    console.error("Failed to insert benchmark rates:", ratesError.message);
    process.exit(1);
  }

  console.log(`Inserted ${ratesToInsert.length} benchmark rates:`);
  console.log(`  CPT 90837: 5 rates (base + 4 payers)`);
  console.log(`  CPT 90834: 5 rates (base + 4 payers)`);
  console.log(`  CPT 90791: 5 rates (base + 4 payers)`);
  console.log("\nDone!");
}

main();
