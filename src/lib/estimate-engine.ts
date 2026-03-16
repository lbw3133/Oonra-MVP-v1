/**
 * Estimate engine for reimbursement predictions.
 *
 * Priority order:
 *   1. Benchmark: payer + CPT + geography (real claims data)
 *   2. Medicare anchor: Medicare fee schedule × payer-type multiplier
 *   3. Benchmark: CPT + payer (no geography)
 *   4. Benchmark: CPT-only (any-payer baseline)
 *   5. Heuristic fallback (hardcoded CPT rates + payer multipliers)
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export interface EstimateInput {
  cpt_code: string;
  payer: string;
  charge_amount: number;
}

export interface EstimateResult {
  estimated_reimbursement_amount: number;
  estimated_patient_responsibility: number;
  estimate_confidence_label: "High" | "Medium" | "Low";
  estimate_notes: string;
}

/* ── CPT base rates ──
 * Average reimbursement rate as a percentage of charged amount.
 * These are seeded values for common therapy CPTs.
 */
const cptBaseRates: Record<string, { rate: number; label: string }> = {
  // Physical Therapy
  "97110": { rate: 0.60, label: "Therapeutic Exercise" },
  "97530": { rate: 0.60, label: "Therapeutic Activities" },
  "97140": { rate: 0.60, label: "Manual Therapy" },
  "97012": { rate: 0.55, label: "Mechanical Traction" },
  "97035": { rate: 0.55, label: "Ultrasound Therapy" },
  "97018": { rate: 0.55, label: "Hot or Cold Packs" },
  "97150": { rate: 0.50, label: "Group Therapeutic Procedures" },
  "97116": { rate: 0.60, label: "Gait Training" },
  "97161": { rate: 0.65, label: "PT Evaluation, Low Complexity" },
  "97162": { rate: 0.65, label: "PT Evaluation, Moderate Complexity" },
  "97163": { rate: 0.65, label: "PT Evaluation, High Complexity" },
  "97164": { rate: 0.60, label: "PT Re-evaluation" },
  // Chiropractic
  "98940": { rate: 0.55, label: "Chiropractic Manipulation (1-2 regions)" },
  "98941": { rate: 0.55, label: "Chiropractic Manipulation (3-4 regions)" },
  "98942": { rate: 0.55, label: "Chiropractic Manipulation (5 regions)" },
  // Modalities
  "97010": { rate: 0.50, label: "Hot/Cold Packs" },
  "97014": { rate: 0.55, label: "Electrical Stimulation" },
};

/* ── Payer-specific rate adjustments ──
 * Multiplier applied to the base rate for known payers.
 * >1.0 = pays more than average, <1.0 = pays less.
 */
const payerAdjustments: Record<
  string,
  { multiplier: number; confidence: "High" | "Medium" | "Low" }
> = {
  aetna: { multiplier: 1.0, confidence: "Medium" },
  cigna: { multiplier: 0.95, confidence: "Medium" },
  "blue cross": { multiplier: 1.05, confidence: "Medium" },
  "blue shield": { multiplier: 1.05, confidence: "Medium" },
  bcbs: { multiplier: 1.05, confidence: "Medium" },
  united: { multiplier: 0.90, confidence: "Medium" },
  unitedhealthcare: { multiplier: 0.90, confidence: "Medium" },
  uhc: { multiplier: 0.90, confidence: "Medium" },
  humana: { multiplier: 0.95, confidence: "Low" },
  anthem: { multiplier: 1.0, confidence: "Medium" },
  kaiser: { multiplier: 0.85, confidence: "Low" },
};

/**
 * Look up payer adjustment using case-insensitive partial matching.
 */
function findPayerAdjustment(
  payer: string
): { multiplier: number; confidence: "High" | "Medium" | "Low" } | null {
  const normalized = payer.toLowerCase().trim();
  for (const [key, value] of Object.entries(payerAdjustments)) {
    if (normalized.includes(key)) {
      return value;
    }
  }
  return null;
}

/**
 * Generate a reimbursement estimate from CPT code, payer, and charge amount.
 *
 * Returns null if no rules match (unknown CPT code with no fallback).
 */
export function generateEstimate(input: EstimateInput): EstimateResult | null {
  const { cpt_code, payer, charge_amount } = input;

  // Look up CPT base rate
  const cptRule = cptBaseRates[cpt_code];
  const baseRate = cptRule?.rate ?? null;

  if (baseRate === null) {
    // Unknown CPT — use a conservative fallback
    const fallbackRate = 0.55;
    const payerAdj = findPayerAdjustment(payer);
    const effectiveRate = fallbackRate * (payerAdj?.multiplier ?? 1.0);
    const reimbursement = Math.round(charge_amount * effectiveRate * 100) / 100;
    const patientCost =
      Math.round((charge_amount - reimbursement) * 100) / 100;

    return {
      estimated_reimbursement_amount: reimbursement,
      estimated_patient_responsibility: Math.max(0, patientCost),
      estimate_confidence_label: "Low",
      estimate_notes: `Estimated using a general reimbursement rate (${Math.round(effectiveRate * 100)}%). CPT ${cpt_code} is not in our standard rate tables — accuracy may be lower.`,
    };
  }

  // Apply payer adjustment
  const payerAdj = findPayerAdjustment(payer);
  const effectiveRate = baseRate * (payerAdj?.multiplier ?? 1.0);

  // Heuristic estimates always get "Low" confidence — these are standard
  // rate tables, not real claims data
  const reimbursement = Math.round(charge_amount * effectiveRate * 100) / 100;
  const patientCost = Math.round((charge_amount - reimbursement) * 100) / 100;

  const parts: string[] = [];
  parts.push(
    `Estimated using standard rates: ${cptRule.label} at ${Math.round(effectiveRate * 100)}% of $${charge_amount.toFixed(2)}`
  );
  if (payerAdj) {
    parts.push(`Adjusted for ${payer}`);
  } else {
    parts.push(`No payer-specific data for ${payer} — using base rate`);
  }

  return {
    estimated_reimbursement_amount: reimbursement,
    estimated_patient_responsibility: Math.max(0, patientCost),
    estimate_confidence_label: "Low",
    estimate_notes: parts.join(". ") + ".",
  };
}

/* ════════════════════════════════════════════════════════════════════
 * Benchmark-backed estimate layer
 * ════════════════════════════════════════════════════════════════════ */

export interface EstimateInputExtended extends EstimateInput {
  state?: string;
  zip?: string;
  provider_type?: string;
}

export interface BenchmarkRateInput {
  cpt_code: string;
  payer: string | null;
  state: string | null;
  zip_prefix: string | null;
  provider_type: string | null;
  rate: number;
  confidence: string;
  source_name: string;
}

export interface EstimateResultWithSource extends EstimateResult {
  estimate_source: "benchmark" | "medicare" | "auto";
  oon_coverage_status: OonCoverageStatus;
  oon_warning: string | null;
}

/* ── Medicare Fee Schedule lookup with in-memory cache ── */

interface MedicarePrice {
  cpt_code: string;
  description: string;
  medicare_price: number;
}

let medicarePriceCache: Map<string, MedicarePrice> | null = null;
let medicareCacheTimestamp = 0;
/** Cache TTL: 1 hour (prices change infrequently). */
const MEDICARE_CACHE_TTL_MS = 60 * 60 * 1000;

/**
 * Fetch the full Medicare fee schedule into an in-memory cache.
 * Returns the cached map (CPT code → price row).
 */
export async function fetchMedicarePrices(
  supabase: SupabaseClient
): Promise<Map<string, MedicarePrice>> {
  const now = Date.now();
  if (medicarePriceCache && now - medicareCacheTimestamp < MEDICARE_CACHE_TTL_MS) {
    return medicarePriceCache;
  }

  const { data } = await supabase
    .from("medicare_fee_schedule")
    .select("cpt_code, description, medicare_price");

  const map = new Map<string, MedicarePrice>();
  for (const row of data ?? []) {
    map.set(row.cpt_code, {
      cpt_code: row.cpt_code,
      description: row.description,
      medicare_price: Number(row.medicare_price),
    });
  }

  medicarePriceCache = map;
  medicareCacheTimestamp = now;
  return map;
}

/**
 * Get a single Medicare price from the cache.
 * Returns null if the CPT code is not in the fee schedule.
 */
export function getMedicarePrice(
  cache: Map<string, MedicarePrice>,
  cptCode: string
): MedicarePrice | null {
  return cache.get(cptCode) ?? null;
}

/**
 * Payer-type multiplier applied to Medicare prices.
 *
 * Commercial payers typically reimburse ~150% of Medicare rates.
 * Medicare itself is 1.0×. Medicaid is ~80% of Medicare.
 * Unknown payers get a conservative 1.3× estimate.
 */
const PAYER_TYPE_MULTIPLIERS: Record<string, number> = {
  medicare: 1.0,
  medicaid: 0.8,
  commercial: 1.5,
};
const DEFAULT_PAYER_TYPE_MULTIPLIER = 1.3;

/**
 * Classify a payer name into a payer type for Medicare multiplier lookup.
 */
function classifyPayerType(payer: string): "medicare" | "medicaid" | "commercial" {
  const normalized = payer.toLowerCase().trim();
  if (normalized.includes("medicare")) return "medicare";
  if (normalized.includes("medicaid") || normalized.includes("medi-cal")) return "medicaid";
  return "commercial";
}

/* ── Out-of-network coverage classification ── */

export type OonCoverageStatus = "supported" | "unlikely" | "unknown";

const OON_WARNINGS: Record<OonCoverageStatus, string | null> = {
  supported: null,
  unlikely:
    "This plan may not include out-of-network reimbursement. Some HMO and EPO plans do not cover non-emergency out-of-network care.",
  unknown:
    "We could not determine whether this plan includes out-of-network benefits. Reimbursement may vary based on your plan design, deductible, and coinsurance.",
};

/**
 * Best-effort classification of whether a payer/plan name suggests
 * out-of-network reimbursement is available.
 *
 * This is a directional classification only — it does NOT verify
 * benefits in real time.
 */
export function classifyOutOfNetworkCoverage(
  planOrPayerName: string
): OonCoverageStatus {
  const normalized = planOrPayerName.toUpperCase().trim();
  if (normalized.includes("PPO") || normalized.includes("POS")) return "supported";
  if (normalized.includes("HMO") || normalized.includes("EPO")) return "unlikely";
  return "unknown";
}

/**
 * Get the appropriate OON warning message for a coverage status.
 * Returns null for "supported" (no warning needed).
 */
export function getOonWarning(status: OonCoverageStatus): string | null {
  return OON_WARNINGS[status];
}

export interface PayerMultiplierRow {
  payer_name: string;
  payer_name_normalized: string;
  multiplier: number;
  confidence: string;
}

/**
 * Fetch benchmark rates for a given CPT code from the database.
 */
export async function fetchBenchmarkRates(
  supabase: SupabaseClient,
  cptCode: string
): Promise<BenchmarkRateInput[]> {
  const { data } = await supabase
    .from("benchmark_rates")
    .select(
      "cpt_code, payer, state, zip_prefix, provider_type, rate, confidence, source:benchmark_sources(name)"
    )
    .eq("cpt_code", cptCode);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((r: any) => ({
    cpt_code: r.cpt_code,
    payer: r.payer,
    state: r.state,
    zip_prefix: r.zip_prefix,
    provider_type: r.provider_type,
    rate: Number(r.rate),
    confidence: r.confidence,
    source_name: r.source?.name ?? "Unknown",
  }));
}

/**
 * Fetch the payer multiplier for a given payer name.
 * Uses partial matching against payer_name_normalized.
 */
export async function fetchPayerMultiplier(
  supabase: SupabaseClient,
  payer: string
): Promise<PayerMultiplierRow | null> {
  const normalized = payer.toLowerCase().trim();

  const { data } = await supabase
    .from("payer_multipliers")
    .select("payer_name, payer_name_normalized, multiplier, confidence");

  if (!data) return null;

  for (const row of data) {
    if (normalized.includes(row.payer_name_normalized)) {
      return {
        payer_name: row.payer_name,
        payer_name_normalized: row.payer_name_normalized,
        multiplier: Number(row.multiplier),
        confidence: row.confidence,
      };
    }
  }

  return null;
}

/**
 * Pick the best benchmark match using the priority order:
 *   P1: payer + CPT + geography
 *   P2: payer + CPT (no geography) or CPT + geography (any payer)
 *   P3: CPT-only (any payer, any geography)
 */
export function pickBestBenchmarkMatch(
  rates: BenchmarkRateInput[],
  input: EstimateInputExtended
): BenchmarkRateInput | null {
  if (rates.length === 0) return null;

  const normalizedPayer = input.payer.toLowerCase().trim();

  type ScoredRate = { rate: BenchmarkRateInput; priority: number };
  const scored: ScoredRate[] = [];

  for (const r of rates) {
    if (r.cpt_code !== input.cpt_code) continue;

    const payerMatch =
      r.payer !== null &&
      normalizedPayer.includes(r.payer.toLowerCase().trim());
    const geoMatch =
      input.state != null &&
      r.state !== null &&
      r.state.toLowerCase() === input.state.toLowerCase();

    if (payerMatch && geoMatch) {
      scored.push({ rate: r, priority: 1 }); // P1: payer + CPT + geography
    } else if (payerMatch && r.state === null) {
      scored.push({ rate: r, priority: 2 }); // P2: payer + CPT
    } else if (geoMatch && r.payer === null) {
      scored.push({ rate: r, priority: 2 }); // P2: CPT + geography
    } else if (r.payer === null && r.state === null) {
      scored.push({ rate: r, priority: 3 }); // P3: CPT-only baseline
    }
  }

  if (scored.length === 0) return null;

  scored.sort((a, b) => a.priority - b.priority);
  return scored[0].rate;
}

/**
 * Generate an estimate using the layered priority system.
 * Always returns a result (never null).
 *
 * Layered approach:
 *   1. Benchmark rate with payer-specific data → benchmark confidence
 *   2. Medicare fee schedule × payer-type multiplier → "Medium" confidence
 *   3. Benchmark rate (baseline, no payer) × payer multiplier → "Medium" / "Low"
 *   4. Heuristic fallback → "Low" confidence
 *
 * "High" confidence is reserved for when we have 50+ matching claims in our own data.
 */
export function generateEstimateWithBenchmarks(
  benchmarkRates: BenchmarkRateInput[],
  input: EstimateInputExtended,
  payerMultiplier?: PayerMultiplierRow | null,
  medicarePrices?: Map<string, MedicarePrice> | null
): EstimateResultWithSource {
  // Classify OON coverage once — included in every return path
  const oon_coverage_status = classifyOutOfNetworkCoverage(input.payer);
  const oon_warning = getOonWarning(oon_coverage_status);

  // Try benchmark match
  const match = pickBestBenchmarkMatch(benchmarkRates, input);

  // P1: Payer-specific benchmark (real observed data)
  if (match && match.payer) {
    const effectiveRate = Number(match.rate);
    const parts: string[] = [];
    parts.push(
      `Based on fee schedule data: ${match.cpt_code} at ${Math.round(effectiveRate * 100)}% of $${input.charge_amount.toFixed(2)}`
    );
    parts.push(`Payer-specific data for ${input.payer}`);
    const confidence: "High" | "Medium" | "Low" =
      (match.confidence as "High" | "Medium" | "Low") || "Medium";

    if (match.state) parts.push(`Geography: ${match.state}`);
    parts.push(`Source: ${match.source_name}`);

    const reimbursement =
      Math.round(input.charge_amount * effectiveRate * 100) / 100;
    const patientCost =
      Math.round((input.charge_amount - reimbursement) * 100) / 100;

    return {
      estimated_reimbursement_amount: reimbursement,
      estimated_patient_responsibility: Math.max(0, patientCost),
      estimate_confidence_label: confidence,
      estimate_notes: parts.join(". ") + ".",
      estimate_source: "benchmark",
      oon_coverage_status,
      oon_warning,
    };
  }

  // P2: Medicare fee schedule anchor
  const medicareEntry = medicarePrices
    ? getMedicarePrice(medicarePrices, input.cpt_code)
    : null;

  if (medicareEntry) {
    const payerType = classifyPayerType(input.payer);
    const multiplier =
      PAYER_TYPE_MULTIPLIERS[payerType] ?? DEFAULT_PAYER_TYPE_MULTIPLIER;
    const estimatedReimbursement =
      Math.round(medicareEntry.medicare_price * multiplier * 100) / 100;
    const patientCost =
      Math.round((input.charge_amount - estimatedReimbursement) * 100) / 100;

    const parts: string[] = [];
    parts.push(
      `Based on Medicare fee schedule: ${medicareEntry.description} (${input.cpt_code}) at $${medicareEntry.medicare_price.toFixed(2)}`
    );
    parts.push(
      `Adjusted for ${payerType} payer type (${multiplier}x Medicare rate)`
    );

    return {
      estimated_reimbursement_amount: estimatedReimbursement,
      estimated_patient_responsibility: Math.max(0, patientCost),
      estimate_confidence_label: "Medium",
      estimate_notes: parts.join(". ") + ".",
      estimate_source: "medicare",
      oon_coverage_status,
      oon_warning,
    };
  }

  // P3: Non-payer-specific benchmark (baseline rate × payer multiplier)
  if (match) {
    let effectiveRate = Number(match.rate);
    const parts: string[] = [];
    let confidence: "High" | "Medium" | "Low";

    if (payerMultiplier) {
      effectiveRate = effectiveRate * payerMultiplier.multiplier;
      parts.push(
        `Based on Medicare fee schedule: ${match.cpt_code} at ${Math.round(effectiveRate * 100)}% of $${input.charge_amount.toFixed(2)}`
      );
      parts.push(
        `Medicare baseline adjusted for ${payerMultiplier.payer_name} (${payerMultiplier.multiplier}x)`
      );
      confidence = "Medium";
    } else {
      parts.push(
        `Based on Medicare fee schedule: ${match.cpt_code} at ${Math.round(effectiveRate * 100)}% of $${input.charge_amount.toFixed(2)}`
      );
      parts.push(`Medicare baseline only — no payer-specific adjustment available`);
      confidence = "Low";
    }

    if (match.state) parts.push(`Geography: ${match.state}`);
    parts.push(`Source: ${match.source_name}`);

    const reimbursement =
      Math.round(input.charge_amount * effectiveRate * 100) / 100;
    const patientCost =
      Math.round((input.charge_amount - reimbursement) * 100) / 100;

    return {
      estimated_reimbursement_amount: reimbursement,
      estimated_patient_responsibility: Math.max(0, patientCost),
      estimate_confidence_label: confidence,
      estimate_notes: parts.join(". ") + ".",
      estimate_source: "benchmark",
      oon_coverage_status,
      oon_warning,
    };
  }

  // P4: Heuristic fallback
  const heuristicResult = generateEstimate(input);

  if (heuristicResult) {
    return { ...heuristicResult, estimate_source: "auto", oon_coverage_status, oon_warning };
  }

  // P5: Absolute fallback
  const fallback =
    Math.round(input.charge_amount * 0.55 * 100) / 100;
  return {
    estimated_reimbursement_amount: fallback,
    estimated_patient_responsibility: Math.max(
      0,
      Math.round((input.charge_amount - fallback) * 100) / 100
    ),
    estimate_confidence_label: "Low",
    estimate_notes:
      "Estimated using a general reimbursement rate. No specific data available for this procedure and payer combination.",
    estimate_source: "auto",
    oon_coverage_status,
    oon_warning,
  };
}

/* ════════════════════════════════════════════════════════════════════
 * Patient-facing predictability layer
 *
 * Uses a 4-tier geographic matching hierarchy:
 *   Tier 1: same CPT + same payer + same county (zip prefix)
 *   Tier 2: same CPT + same payer + same state
 *   Tier 3: same CPT + same payer nationwide
 *   Tier 4: same CPT nationwide (any payer)
 *
 * Falls back to stored/heuristic estimates when < 5 comparable claims.
 * ════════════════════════════════════════════════════════════════════ */

import type { MatchScope } from "@/lib/types";

export interface PredictionResult {
  reimbursement_estimate: number;
  patient_cost_estimate: number;
  reimbursement_timeline_estimate: string;
  confidence_score: "Low" | "Medium" | "High";
  comparable_claim_count: number;
  match_scope: MatchScope;
  match_scope_label: string;
}

/**
 * Default timeline ranges based on confidence level.
 * Used when actual historical timeline data is unavailable.
 */
const TIMELINE_BY_CONFIDENCE: Record<"Low" | "Medium" | "High", string> = {
  Low: "3–6 weeks",
  Medium: "2–4 weeks",
  High: "1–3 weeks",
};

/** Minimum comparable claims to consider a tier usable. */
const MIN_USABLE_CLAIMS = 5;

/** Human-readable labels for each match scope. */
const SCOPE_LABELS: Record<MatchScope, string> = {
  county: "Based on similar claims in your area",
  state: "Based on similar claims in your state",
  national_payer: "Based on similar claims nationwide for your insurer",
  national_cpt: "Based on similar claims nationwide for this service",
  fallback: "Based on standard reimbursement rates for this procedure",
};

/** Resolved statuses worth comparing against. */
const COMPARABLE_STATUSES = [
  "reimbursed",
  "denied",
  "processing",
  "patient_submitted",
];

/**
 * Count comparable claims at a specific geographic tier.
 * Returns null if a required parameter for this tier is missing.
 *
 * Geographic tiers (county, state) join through patients for address data.
 * Non-geographic tiers (national_payer, national_cpt) query claims directly
 * to avoid unnecessary join failures.
 */
async function countAtTier(
  supabase: SupabaseClient,
  cptCode: string,
  normalizedPayer: string | null,
  tier: MatchScope,
  state: string | null,
  zipPrefix: string | null
): Promise<number | null> {
  try {
    switch (tier) {
      case "county": {
        // CPT + payer + zip prefix (3-digit county proxy) — needs patient join
        if (!normalizedPayer || !zipPrefix) return null;
        const { count } = await supabase
          .from("claims")
          .select(
            "id, patients!inner(address_state, address_zip)",
            { count: "exact", head: true }
          )
          .eq("cpt_code", cptCode)
          .in("status", COMPARABLE_STATUSES)
          .ilike("payer", `%${normalizedPayer}%`)
          .like("patients.address_zip", `${zipPrefix}%`);
        return count ?? 0;
      }

      case "state": {
        // CPT + payer + state — needs patient join
        if (!normalizedPayer || !state) return null;
        const { count } = await supabase
          .from("claims")
          .select(
            "id, patients!inner(address_state, address_zip)",
            { count: "exact", head: true }
          )
          .eq("cpt_code", cptCode)
          .in("status", COMPARABLE_STATUSES)
          .ilike("payer", `%${normalizedPayer}%`)
          .eq("patients.address_state", state);
        return count ?? 0;
      }

      case "national_payer": {
        // CPT + payer, any geography — no patient join needed
        if (!normalizedPayer) return null;
        const { count } = await supabase
          .from("claims")
          .select("id", { count: "exact", head: true })
          .eq("cpt_code", cptCode)
          .in("status", COMPARABLE_STATUSES)
          .ilike("payer", `%${normalizedPayer}%`);
        return count ?? 0;
      }

      case "national_cpt": {
        // CPT only, any payer, any geography — no patient join needed
        const { count } = await supabase
          .from("claims")
          .select("id", { count: "exact", head: true })
          .eq("cpt_code", cptCode)
          .in("status", COMPARABLE_STATUSES);
        return count ?? 0;
      }

      default:
        return null;
    }
  } catch {
    return null;
  }
}

/**
 * Derive confidence level from the number of comparable claims.
 *   50+  → High
 *   15–49 → Medium
 *   5–14  → Low
 *   <5   → null (tier not usable)
 */
function confidenceFromCount(
  count: number
): "Low" | "Medium" | "High" | null {
  if (count >= 50) return "High";
  if (count >= 15) return "Medium";
  if (count >= MIN_USABLE_CLAIMS) return "Low";
  return null;
}

/**
 * Build a prediction from stored estimate fields — no DB queries needed.
 * Used when the service client is unavailable or the full prediction path fails.
 * Returns null only if there is literally no estimate data to work with.
 */
export function buildFallbackPrediction(opts: {
  charge_amount: number;
  estimated_reimbursement_amount: number | null;
  estimated_patient_responsibility: number | null;
  estimate_confidence_label: string | null;
}): PredictionResult | null {
  const {
    charge_amount,
    estimated_reimbursement_amount,
    estimated_patient_responsibility,
    estimate_confidence_label,
  } = opts;

  // If we have no estimate data at all, generate from heuristic rate
  const reimbursement =
    estimated_reimbursement_amount ??
    Math.round(charge_amount * 0.55 * 100) / 100;
  const patientCost =
    estimated_patient_responsibility ??
    Math.max(0, Math.round((charge_amount - reimbursement) * 100) / 100);

  const confidence: "Low" | "Medium" | "High" =
    estimate_confidence_label === "High"
      ? "High"
      : estimate_confidence_label === "Medium"
        ? "Medium"
        : "Low";

  return {
    reimbursement_estimate: reimbursement,
    patient_cost_estimate: patientCost,
    reimbursement_timeline_estimate: TIMELINE_BY_CONFIDENCE[confidence],
    confidence_score: confidence,
    comparable_claim_count: 0,
    match_scope: "fallback",
    match_scope_label: SCOPE_LABELS.fallback,
  };
}

/**
 * Generate a patient-facing prediction result using a 4-tier geographic
 * matching hierarchy with graceful fallback.
 *
 * The function is designed to evolve: when real median-timeline data is
 * available for a tier, it can replace the confidence-based defaults.
 */
export async function predictReimbursement(
  supabase: SupabaseClient,
  opts: {
    cpt_code: string;
    payer: string;
    charge_amount: number;
    estimated_reimbursement_amount: number | null;
    estimated_patient_responsibility: number | null;
    estimate_confidence_label: string | null;
    state?: string | null;
    zip?: string | null;
  }
): Promise<PredictionResult> {
  const {
    cpt_code,
    payer,
    charge_amount,
    estimated_reimbursement_amount,
    estimated_patient_responsibility,
    estimate_confidence_label,
    state,
    zip,
  } = opts;

  const normalizedPayer = payer.toLowerCase().trim();
  // First 3 digits of zip code approximate county-level geography
  const zipPrefix = zip && zip.length >= 3 ? zip.slice(0, 3) : null;

  // Walk the tier hierarchy: county → state → national_payer → national_cpt
  const tiers: MatchScope[] = [
    "county",
    "state",
    "national_payer",
    "national_cpt",
  ];

  let matchedScope: MatchScope = "fallback";
  let comparableCount = 0;
  let confidence: "Low" | "Medium" | "High" | null = null;

  for (const tier of tiers) {
    const count = await countAtTier(
      supabase,
      cpt_code,
      normalizedPayer,
      tier,
      state ?? null,
      zipPrefix
    );

    // null means this tier's required parameters are missing — skip it
    if (count === null) continue;

    const tierConfidence = confidenceFromCount(count);
    if (tierConfidence !== null) {
      // This tier has enough data
      matchedScope = tier;
      comparableCount = count;
      confidence = tierConfidence;
      break;
    }

    // Tier had some claims but not enough — remember the best so far
    // and continue to broader tiers
    if (count > comparableCount) {
      comparableCount = count;
      matchedScope = tier;
    }
  }

  // If no tier had >= MIN_USABLE_CLAIMS, fall back to stored confidence
  if (confidence === null) {
    if (comparableCount > 0) {
      // We found some claims but fewer than 5 — still show what we have
      confidence = "Low";
    } else {
      matchedScope = "fallback";
      confidence =
        estimate_confidence_label === "High"
          ? "High"
          : estimate_confidence_label === "Medium"
            ? "Medium"
            : "Low";
    }
  }

  // Compute estimate amounts
  const reimbursement =
    estimated_reimbursement_amount ??
    Math.round(charge_amount * 0.55 * 100) / 100;
  const patientCost =
    estimated_patient_responsibility ??
    Math.max(0, Math.round((charge_amount - reimbursement) * 100) / 100);

  // Timeline: use confidence-based defaults for MVP
  // TODO: replace with real median timeline from comparable claims when available
  const timeline = TIMELINE_BY_CONFIDENCE[confidence];

  // Build descriptive label
  const scopeLabel = SCOPE_LABELS[matchedScope];

  return {
    reimbursement_estimate: reimbursement,
    patient_cost_estimate: patientCost,
    reimbursement_timeline_estimate: timeline,
    confidence_score: confidence,
    comparable_claim_count: comparableCount,
    match_scope: matchedScope,
    match_scope_label: scopeLabel,
  };
}
