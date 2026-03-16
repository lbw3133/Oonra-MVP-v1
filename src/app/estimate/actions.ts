"use server";

import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/service";
import {
  fetchBenchmarkRates,
  fetchPayerMultiplier,
  fetchMedicarePrices,
  generateEstimateWithBenchmarks,
} from "@/lib/estimate-engine";
import { checkRateLimit } from "@/lib/rate-limit";
import { trackWidgetEvent } from "./track";

/** Typical out-of-network charge per CPT unit (USD). */
const TYPICAL_CHARGES: Record<string, number> = {
  // Physical Therapy
  "97110": 95,
  "97530": 95,
  "97140": 100,
  "97012": 50,
  "97035": 50,
  "97018": 30,
  "97150": 50,
  "97116": 90,
  "97161": 250,
  "97162": 250,
  "97163": 250,
  "97164": 150,
  // Chiropractic
  "98940": 65,
  "98941": 85,
  "98942": 100,
  // Modalities
  "97010": 25,
  "97014": 45,
};

/** Typical processing timeline in days by payer (approximate). */
const PAYER_TIMELINE: Record<string, { min: number; max: number }> = {
  aetna: { min: 14, max: 45 },
  cigna: { min: 14, max: 45 },
  "blue cross": { min: 21, max: 60 },
  "blue shield": { min: 21, max: 60 },
  bcbs: { min: 21, max: 60 },
  united: { min: 21, max: 60 },
  unitedhealthcare: { min: 21, max: 60 },
  uhc: { min: 21, max: 60 },
  humana: { min: 14, max: 45 },
  anthem: { min: 14, max: 45 },
  kaiser: { min: 30, max: 90 },
};

/** Max estimate requests per IP per minute. */
const ESTIMATE_RATE_LIMIT = 25;

export interface PreCheckResult {
  estimatedLow: number;
  estimatedHigh: number;
  pointEstimate: number;
  typicalCharge: number;
  patientResponsibilityLow: number;
  patientResponsibilityHigh: number;
  confidenceLabel: "High" | "Medium" | "Low";
  confidenceExplanation: string;
  timelineMin: number;
  timelineMax: number;
  source: "benchmark" | "medicare" | "auto";
  oonCoverageStatus: "supported" | "unlikely" | "unknown";
  oonWarning: string | null;
}

function findTimeline(payer: string): { min: number; max: number } {
  const normalized = payer.toLowerCase().trim();
  for (const [key, value] of Object.entries(PAYER_TIMELINE)) {
    if (normalized.includes(key)) return value;
  }
  return { min: 21, max: 60 };
}

export async function getPreCheckEstimate(
  payer: string,
  cptCode: string,
  state: string,
  clinicId?: string | null,
  surface?: "standalone" | "embedded"
): Promise<{ data?: PreCheckResult; error?: string }> {
  const surf = surface ?? "standalone";
  const cid = clinicId ?? null;

  // --- Rate limiting ---
  const headersList = await headers();
  const ip =
    headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headersList.get("x-real-ip") ??
    "unknown";

  if (!checkRateLimit(`estimate:${ip}`, ESTIMATE_RATE_LIMIT)) {
    trackWidgetEvent(
      "estimate_failed",
      { payer, cpt_code: cptCode, error: "rate_limited" },
      cid,
      surf
    );
    return { error: "Too many requests. Please wait a moment and try again." };
  }

  // --- Validation ---
  if (!payer || !cptCode) {
    return { error: "Insurance company and visit type are required." };
  }

  const typicalCharge = TYPICAL_CHARGES[cptCode];
  if (!typicalCharge) {
    trackWidgetEvent(
      "estimate_failed",
      { payer, cpt_code: cptCode, error: "Unknown visit type" },
      cid,
      surf
    );
    return { error: "Unknown visit type." };
  }

  // --- Track request ---
  trackWidgetEvent(
    "estimate_requested",
    { payer, cpt_code: cptCode, state: state || null },
    cid,
    surf
  );

  // --- Compute estimate (wrapped to guarantee outcome event) ---
  try {
    const supabase = createServiceClient();
    const [benchmarkRates, payerMultiplier, medicarePrices] = await Promise.all([
      fetchBenchmarkRates(supabase, cptCode),
      fetchPayerMultiplier(supabase, payer),
      fetchMedicarePrices(supabase),
    ]);

    const result = generateEstimateWithBenchmarks(
      benchmarkRates,
      {
        cpt_code: cptCode,
        payer,
        charge_amount: typicalCharge,
        state: state || undefined,
      },
      payerMultiplier,
      medicarePrices
    );

    const variance = result.estimate_confidence_label === "High" ? 0.10 : 0.15;
    const low = Math.round(result.estimated_reimbursement_amount * (1 - variance) * 100) / 100;
    const high = Math.round(result.estimated_reimbursement_amount * (1 + variance) * 100) / 100;

    let confidenceExplanation: string;
    if (result.estimate_source === "benchmark") {
      switch (result.estimate_confidence_label) {
        case "High":
          confidenceExplanation =
            "Based on payer-specific fee schedule data for this procedure and region.";
          break;
        case "Medium":
          confidenceExplanation =
            "Based on fee schedule data adjusted for your insurer. This is a directional estimate.";
          break;
        default:
          confidenceExplanation =
            "Based on fee schedule data. Providing your state may improve accuracy.";
      }
    } else if (result.estimate_source === "medicare") {
      confidenceExplanation =
        "Based on Medicare Physician Fee Schedule data adjusted for your insurer type. This is a directional estimate.";
    } else {
      confidenceExplanation =
        "Based on standard reimbursement rates for this procedure type. Actual amounts may vary significantly based on your plan and benefits.";
    }

    const timeline = findTimeline(payer);

    // --- Track success ---
    trackWidgetEvent(
      "estimate_returned",
      {
        payer,
        cpt_code: cptCode,
        state: state || null,
        confidence: result.estimate_confidence_label,
        source: result.estimate_source,
        estimate_low: low,
        estimate_high: high,
      },
      cid,
      surf
    );

    return {
      data: {
        estimatedLow: low,
        estimatedHigh: high,
        pointEstimate: result.estimated_reimbursement_amount,
        typicalCharge,
        patientResponsibilityLow: Math.max(0, typicalCharge - high),
        patientResponsibilityHigh: Math.max(0, typicalCharge - low),
        confidenceLabel: result.estimate_confidence_label,
        confidenceExplanation,
        timelineMin: timeline.min,
        timelineMax: timeline.max,
        source: result.estimate_source,
        oonCoverageStatus: result.oon_coverage_status,
        oonWarning: result.oon_warning,
      },
    };
  } catch (err) {
    // --- Track failure — guarantees every estimate_requested has an outcome ---
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[getPreCheckEstimate] Estimate computation failed:", message);

    trackWidgetEvent(
      "estimate_failed",
      { payer, cpt_code: cptCode, state: state || null, error: message },
      cid,
      surf
    );

    return { error: "Unable to generate estimate. Please try again." };
  }
}
