"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordClaimEvent } from "@/lib/claim-events";
import {
  generateEstimateWithBenchmarks,
  fetchBenchmarkRates,
  fetchPayerMultiplier,
  fetchMedicarePrices,
} from "@/lib/estimate-engine";
import { validateNpi, validateTaxonomy, validateIcd10, validateChargeAmount } from "@/lib/validation";

export async function updateClinicInfo(formData: FormData) {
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

  const npi = (formData.get("npi") as string) || "";
  const npiError = validateNpi(npi);
  if (npiError) return { error: npiError };

  const taxonomyCode = (formData.get("taxonomy_code") as string) || "";
  const taxonomyError = validateTaxonomy(taxonomyCode);
  if (taxonomyError) return { error: taxonomyError };

  const { error } = await supabase
    .from("clinics")
    .update({
      name: formData.get("clinic_name") as string,
      npi: npi || null,
      tax_id: (formData.get("tax_id") as string) || null,
      phone: (formData.get("phone") as string) || null,
      taxonomy_code: taxonomyCode || null,
      address_street: (formData.get("address_street") as string) || null,
      address_city: (formData.get("address_city") as string) || null,
      address_state: (formData.get("address_state") as string)?.toUpperCase() || null,
      address_zip: (formData.get("address_zip") as string) || null,
    })
    .eq("id", profile.clinic_id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/onboarding");
  return { success: true };
}

export async function onboardingCreatePayer(formData: FormData) {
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

  const { data: payer, error } = await supabase
    .from("payers")
    .insert({
      clinic_id: profile.clinic_id,
      name: formData.get("name") as string,
      claims_address: (formData.get("claims_address") as string) || null,
      portal_url: (formData.get("portal_url") as string) || null,
    })
    .select("id, name")
    .single();

  if (error) {
    return { error: error.message };
  }

  return { success: true, payer };
}

export async function onboardingCreatePatient(formData: FormData) {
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

  const { data: patient, error } = await supabase
    .from("patients")
    .insert({
      clinic_id: profile.clinic_id,
      first_name: formData.get("first_name") as string,
      last_name: formData.get("last_name") as string,
      date_of_birth: formData.get("date_of_birth") as string,
      email: (formData.get("email") as string) || null,
      phone: (formData.get("phone") as string) || null,
      insurance_payer: (formData.get("insurance_payer") as string) || null,
      insurance_member_id:
        (formData.get("insurance_member_id") as string) || null,
    })
    .select("id, first_name, last_name")
    .single();

  if (error) {
    return { error: error.message };
  }

  return { success: true, patient };
}

export async function onboardingCreateClaim(formData: FormData) {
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

  const payerId = (formData.get("payer_id") as string) || null;

  const diagnosisCode = (formData.get("diagnosis_code") as string) || "";
  const icdError = validateIcd10(diagnosisCode);
  if (icdError) return { error: icdError };

  const chargeAmount = parseFloat(formData.get("charge_amount") as string);
  const chargeError = validateChargeAmount(chargeAmount);
  if (chargeError) return { error: chargeError };

  const { data: claim, error } = await supabase
    .from("claims")
    .insert({
      clinic_id: profile.clinic_id,
      patient_id: formData.get("patient_id") as string,
      payer: formData.get("payer") as string,
      payer_id: payerId,
      cpt_code: formData.get("cpt_code") as string,
      diagnosis_code: diagnosisCode,
      charge_amount: chargeAmount,
      date_of_service: formData.get("date_of_service") as string,
      status: "draft",
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  await recordClaimEvent(claim.id, "claim_created", "Claim created");

  // Auto-generate estimate (benchmark-first, heuristic fallback)
  const cptCode = formData.get("cpt_code") as string;
  const payer = formData.get("payer") as string;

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

  // Complete onboarding
  await supabase
    .from("clinics")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", profile.clinic_id);

  revalidatePath("/dashboard");
  return { success: true };
}

export async function completeOnboarding() {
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

  const { error } = await supabase
    .from("clinics")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", profile.clinic_id);

  if (error) return { error: error.message, success: false };

  revalidatePath("/dashboard");
  return { success: true };
}
