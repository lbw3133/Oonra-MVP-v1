"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { recordClaimEvent } from "@/lib/claim-events";
import {
  generateEstimateWithBenchmarks,
  fetchBenchmarkRates,
  fetchPayerMultiplier,
  fetchMedicarePrices,
} from "@/lib/estimate-engine";
import { validateIcd10, validateChargeAmount, validateNpi, validateCptCode, normalizeCptCode } from "@/lib/validation";
import { captureException } from "@/lib/error-reporting";

export async function createClaim(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("clinic_id")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  // Validate
  const rawCptCode = formData.get("cpt_code") as string;
  const cptError = validateCptCode(rawCptCode);
  if (cptError) return { error: cptError };
  const cptCode = normalizeCptCode(rawCptCode);

  const diagnosisCode = formData.get("diagnosis_code") as string;
  const icdError = validateIcd10(diagnosisCode);
  if (icdError) return { error: icdError };

  const chargeAmount = parseFloat(formData.get("charge_amount") as string);
  const chargeError = validateChargeAmount(chargeAmount);
  if (chargeError) return { error: chargeError };

  const renderingNpi = (formData.get("rendering_provider_npi") as string) || null;
  if (renderingNpi) {
    const npiError = validateNpi(renderingNpi);
    if (npiError) return { error: npiError };
  }

  const payerId = (formData.get("payer_id") as string) || null;

  const { data: claim, error } = await supabase
    .from("claims")
    .insert({
      clinic_id: profile.clinic_id,
      patient_id: formData.get("patient_id") as string,
      payer: formData.get("payer") as string,
      payer_id: payerId,
      cpt_code: cptCode,
      diagnosis_code: formData.get("diagnosis_code") as string,
      charge_amount: parseFloat(formData.get("charge_amount") as string),
      date_of_service: formData.get("date_of_service") as string,
      notes: (formData.get("notes") as string) || null,
      place_of_service: (formData.get("place_of_service") as string) || "11",
      service_units: parseInt(formData.get("service_units") as string) || 1,
      rendering_provider_name: (formData.get("rendering_provider_name") as string) || null,
      rendering_provider_npi: (formData.get("rendering_provider_npi") as string) || null,
      modifiers: (formData.get("modifiers") as string) || null,
      status: "draft",
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  await recordClaimEvent(claim.id, "claim_created", "Claim created");

  // Auto-generate estimate (benchmark-first, heuristic fallback)
  const payer = formData.get("payer") as string;

  try {
    const [benchmarkRates, payerMult, medicarePrices] = await Promise.all([
      fetchBenchmarkRates(supabase, cptCode),
      fetchPayerMultiplier(supabase, payer),
      fetchMedicarePrices(supabase),
    ]);
    const { estimate_source, oon_coverage_status: _oon, oon_warning: _oonW, ...estimateFields } =
      generateEstimateWithBenchmarks(
        benchmarkRates,
        { cpt_code: cptCode, payer, charge_amount: chargeAmount },
        payerMult,
        medicarePrices
      );

    await supabase
      .from("claims")
      .update({
        ...estimateFields,
        estimate_source,
        updated_at: new Date().toISOString(),
      })
      .eq("id", claim.id);

    const sourceLabel =
      estimate_source === "benchmark"
        ? "benchmark data"
        : estimate_source === "medicare"
          ? "Medicare fee schedule"
          : "heuristic rules";
    await recordClaimEvent(
      claim.id,
      "estimate_added",
      `Reimbursement estimate generated from ${sourceLabel}`
    );
  } catch (err) {
    captureException(err, { claimId: claim.id, action: "createClaim_estimate" });
  }

  redirect("/claims?created=true");
}
