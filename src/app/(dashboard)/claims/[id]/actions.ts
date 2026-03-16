"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordClaimEvent } from "@/lib/claim-events";
import { notifyPatient, sendPatientNotification } from "@/lib/claim-notifications";
import {
  generateEstimateWithBenchmarks,
  fetchBenchmarkRates,
  fetchPayerMultiplier,
  fetchMedicarePrices,
} from "@/lib/estimate-engine";
import {
  validateIcd10,
  validateChargeAmount,
  validateNpi,
  validatePaymentAmount,
  validateFileUpload,
  validateCptCode,
  normalizeCptCode,
} from "@/lib/validation";
import { mapToCMS1500 } from "@/lib/cms1500-mapper";
import { validateCMS1500 } from "@/lib/cms1500-validation";
import { renderCMS1500 } from "@/lib/cms1500-renderer";
import { renderSuperbill } from "@/lib/superbill-renderer";
import { captureException } from "@/lib/error-reporting";
import { requireAuth, verifyClaimOwnership } from "@/lib/auth-helpers";

const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ["sent_to_patient"],
  sent_to_patient: ["patient_submitted", "denied"],
  patient_submitted: ["processing", "reimbursed", "denied"],
  submitted: ["processing", "denied"],
  processing: ["insurance_paid", "reimbursed", "denied"],
  insurance_paid: ["patient_paid", "reimbursed"],
  patient_paid: ["reimbursed"],
  denied: ["processing"],
  reimbursed: [],
};

export async function updateClaimStatus(claimId: string, status: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  // Verify ownership and get current status
  const ownershipResult = await verifyClaimOwnership(claimId, clinicId, "id, clinic_id, status");
  if ("error" in ownershipResult) return { error: ownershipResult.error };
  const claim = ownershipResult.claim;

  const currentStatus = claim.status as string;
  const allowed = VALID_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(status)) {
    return { error: `Cannot change status from ${currentStatus} to ${status}.` };
  }

  const { error } = await supabase
    .from("claims")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", claimId);

  if (error) {
    return { error: error.message };
  }

  const statusLabels: Record<string, string> = {
    draft: "Draft",
    sent_to_patient: "Sent to Patient",
    patient_submitted: "Patient Submitted",
    submitted: "Submitted",
    processing: "Processing",
    insurance_paid: "Insurance Paid",
    patient_paid: "Patient Paid",
    reimbursed: "Reimbursed",
    denied: "Denied",
  };
  const label = statusLabels[status] ?? status;
  await recordClaimEvent(
    claimId,
    "status_changed",
    `Status changed to ${label}`
  );

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function createReimbursement(formData: FormData) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const claimId = formData.get("claim_id") as string;
  const amount = parseFloat(formData.get("amount") as string);

  // Verify ownership and validate payment amount
  const ownershipResult = await verifyClaimOwnership(claimId, clinicId, "id, clinic_id, charge_amount");
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const amountError = validatePaymentAmount(amount, ownershipResult.claim.charge_amount as number);
  if (amountError) return { error: amountError };

  const { error } = await supabase.from("reimbursements").insert({
    claim_id: claimId,
    amount,
    paid_date: (formData.get("paid_date") as string) || null,
    notes: (formData.get("notes") as string) || null,
  });

  if (error) {
    return { error: error.message };
  }

  await recordClaimEvent(
    claimId,
    "reimbursement_added",
    `Reimbursement of $${amount.toFixed(2)} recorded`
  );

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function assignPayer(
  claimId: string,
  payerId: string,
  payerName: string,
  previousPayerName: string | null
) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const { error } = await supabase
    .from("claims")
    .update({
      payer_id: payerId,
      payer: payerName,
      updated_at: new Date().toISOString(),
    })
    .eq("id", claimId);

  if (error) {
    return { error: error.message };
  }

  const description = previousPayerName
    ? `Payer changed: ${previousPayerName} → ${payerName}`
    : `Payer assigned: ${payerName}`;

  await recordClaimEvent(claimId, "payer_changed", description);

  // Auto-refresh estimate if source is not manual
  const { data: claim } = await supabase
    .from("claims")
    .select("cpt_code, charge_amount, estimate_source")
    .eq("id", claimId)
    .single();

  if (claim && claim.estimate_source !== "manual") {
    try {
      const [benchmarkRates, payerMult, medicarePrices] = await Promise.all([
        fetchBenchmarkRates(supabase, claim.cpt_code),
        fetchPayerMultiplier(supabase, payerName),
        fetchMedicarePrices(supabase),
      ]);
      const { estimate_source, oon_coverage_status: _oon, oon_warning: _oonW, ...estimateFields } =
        generateEstimateWithBenchmarks(
          benchmarkRates,
          { cpt_code: claim.cpt_code, payer: payerName, charge_amount: claim.charge_amount },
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
        .eq("id", claimId);

      const sourceLabel =
        estimate_source === "benchmark"
          ? "benchmark data"
          : estimate_source === "medicare"
            ? "Medicare fee schedule"
            : "heuristic rules";
      await recordClaimEvent(
        claimId,
        "estimate_updated",
        `Estimate auto-refreshed after payer change using ${sourceLabel}`
      );
    } catch (err) {
      captureException(err, { claimId, action: "assignPayer_estimateRefresh" });
    }
  }

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  return { success: true };
}

export async function createFollowup(claimId: string, formData: FormData) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const note = (formData.get("note") as string).trim();
  if (!note) return { error: "Note is required." };

  const dueDate = (formData.get("due_date") as string) || null;

  const { error } = await supabase.from("claim_followups").insert({
    claim_id: claimId,
    clinic_id: clinicId,
    note,
    due_date: dueDate,
  });

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    "followup_added",
    `Follow-up added: ${note}`
  );

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/dashboard");
  return { success: true };
}

export async function completeFollowup(followupId: string, claimId: string, note: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const { error } = await supabase
    .from("claim_followups")
    .update({
      completed: true,
      completed_at: new Date().toISOString(),
    })
    .eq("id", followupId);

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    "followup_completed",
    `Follow-up completed: ${note}`
  );

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/dashboard");
  return { success: true };
}

export async function uploadDocument(claimId: string, formData: FormData) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const file = formData.get("file") as File;
  const fileError = validateFileUpload(file);
  if (fileError) return { error: fileError };

  const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
  const storagePath = `${clinicId}/${claimId}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("claim-documents")
    .upload(storagePath, file);

  if (uploadError) return { error: uploadError.message };

  const { error: dbError } = await supabase.from("claim_documents").insert({
    claim_id: claimId,
    clinic_id: clinicId,
    file_path: storagePath,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type || "application/octet-stream",
  });

  if (dbError) return { error: dbError.message };

  await recordClaimEvent(
    claimId,
    "document_uploaded",
    `Document uploaded: ${file.name}`
  );

  revalidatePath(`/claims/${claimId}`);
  return { success: true };
}

export async function recordInsurancePayment(
  claimId: string,
  amount: number,
  paidDate: string
) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId, "id, clinic_id, charge_amount");
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const amountError = validatePaymentAmount(amount, ownershipResult.claim.charge_amount as number);
  if (amountError) return { error: amountError };

  const { error } = await supabase
    .from("claims")
    .update({
      insurance_paid_amount: amount,
      insurance_paid_at: paidDate
        ? new Date(paidDate).toISOString()
        : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", claimId);

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    "insurance_payment_recorded",
    `Insurance payment recorded: $${amount.toFixed(2)}`
  );
  notifyPatient(claimId, "insurance_payment_recorded");

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function recordPatientPayment(
  claimId: string,
  amount: number,
  paidDate: string
) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId, "id, clinic_id, charge_amount");
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const amountError = validatePaymentAmount(amount, ownershipResult.claim.charge_amount as number);
  if (amountError) return { error: amountError };

  const { error } = await supabase
    .from("claims")
    .update({
      patient_paid_amount: amount,
      patient_paid_at: paidDate
        ? new Date(paidDate).toISOString()
        : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", claimId);

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    "patient_payment_recorded",
    `Patient payment recorded: $${amount.toFixed(2)}`
  );

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateCollectionNotes(claimId: string, notes: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const { error } = await supabase
    .from("claims")
    .update({
      collection_notes: notes || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", claimId);

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    "collection_notes_updated",
    "Collection notes updated"
  );

  revalidatePath(`/claims/${claimId}`);
  return { success: true };
}

export async function recordDenial(
  claimId: string,
  formData: FormData
) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const denialReason = (formData.get("denial_reason") as string).trim();
  if (!denialReason) return { error: "Denial reason is required." };

  const denialCode = (formData.get("denial_code") as string) || null;
  const denialDate = formData.get("denial_date") as string;
  if (!denialDate) return { error: "Denial date is required." };

  const appealDeadline = (formData.get("appeal_deadline") as string) || null;

  const { error } = await supabase.from("claim_denials").insert({
    claim_id: claimId,
    clinic_id: clinicId,
    denial_reason: denialReason,
    denial_code: denialCode,
    denial_date: denialDate,
    appeal_deadline: appealDeadline,
  });

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    "denial_recorded",
    `Denial recorded: ${denialReason}`
  );
  notifyPatient(claimId, "denial_recorded");

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateDenial(
  denialId: string,
  claimId: string,
  formData: FormData
) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const denialReason = (formData.get("denial_reason") as string).trim();
  if (!denialReason) return { error: "Denial reason is required." };

  const denialCode = (formData.get("denial_code") as string) || null;
  const denialDate = formData.get("denial_date") as string;
  if (!denialDate) return { error: "Denial date is required." };

  const appealDeadline = (formData.get("appeal_deadline") as string) || null;
  const appealNotes = (formData.get("appeal_notes") as string) || null;

  const { error } = await supabase
    .from("claim_denials")
    .update({
      denial_reason: denialReason,
      denial_code: denialCode,
      denial_date: denialDate,
      appeal_deadline: appealDeadline,
      appeal_notes: appealNotes,
    })
    .eq("id", denialId);

  if (error) return { error: error.message };

  revalidatePath(`/claims/${claimId}`);
  return { success: true };
}

export async function submitAppeal(denialId: string, claimId: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const { error } = await supabase
    .from("claim_denials")
    .update({
      appeal_submitted_at: new Date().toISOString(),
    })
    .eq("id", denialId);

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    "appeal_submitted",
    "Appeal submitted"
  );
  notifyPatient(claimId, "appeal_submitted");

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function saveEstimate(
  claimId: string,
  data: {
    estimated_reimbursement_amount: number | null;
    estimated_patient_responsibility: number | null;
    estimate_confidence_label: string | null;
    estimate_notes: string | null;
  },
  isNew: boolean
) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const { error } = await supabase
    .from("claims")
    .update({
      ...data,
      estimate_source: "manual",
      updated_at: new Date().toISOString(),
    })
    .eq("id", claimId);

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    isNew ? "estimate_added" : "estimate_updated",
    isNew
      ? "Reimbursement estimate added manually"
      : "Reimbursement estimate updated manually"
  );

  revalidatePath(`/claims/${claimId}`);
  return { success: true };
}

export async function updateDraftClaim(claimId: string, formData: FormData) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId, "id, clinic_id, status");
  if ("error" in ownershipResult) return { error: ownershipResult.error };
  if (ownershipResult.claim.status !== "draft") return { error: "Only draft claims can be edited." };

  // Validate fields before building update
  const diagnosisCode = formData.get("diagnosis_code") as string;
  if (diagnosisCode) {
    const icdError = validateIcd10(diagnosisCode);
    if (icdError) return { error: icdError };
  }

  const chargeAmountStr = formData.get("charge_amount") as string;
  if (chargeAmountStr) {
    const chargeError = validateChargeAmount(parseFloat(chargeAmountStr));
    if (chargeError) return { error: chargeError };
  }

  const renderingNpi = (formData.get("rendering_provider_npi") as string) || null;
  if (renderingNpi) {
    const npiError = validateNpi(renderingNpi);
    if (npiError) return { error: npiError };
  }

  const rawCptCode = formData.get("cpt_code") as string;
  if (rawCptCode) {
    const cptError = validateCptCode(rawCptCode);
    if (cptError) return { error: cptError };
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (rawCptCode) updates.cpt_code = normalizeCptCode(rawCptCode);

  if (diagnosisCode) updates.diagnosis_code = diagnosisCode;

  if (chargeAmountStr) updates.charge_amount = parseFloat(chargeAmountStr);

  const dateOfService = formData.get("date_of_service") as string;
  if (dateOfService) updates.date_of_service = dateOfService;

  const placeOfService = formData.get("place_of_service") as string;
  if (placeOfService) updates.place_of_service = placeOfService;

  const serviceUnits = formData.get("service_units") as string;
  if (serviceUnits) updates.service_units = parseInt(serviceUnits) || 1;

  updates.rendering_provider_name = (formData.get("rendering_provider_name") as string) || null;
  updates.rendering_provider_npi = renderingNpi;
  updates.modifiers = (formData.get("modifiers") as string) || null;
  updates.notes = (formData.get("notes") as string) || null;

  const { error } = await supabase
    .from("claims")
    .update(updates)
    .eq("id", claimId);

  if (error) return { error: error.message };

  await recordClaimEvent(claimId, "claim_edited", "Draft claim edited");

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  return { success: true };
}

export async function deleteDraftClaim(claimId: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId, "id, clinic_id, status");
  if ("error" in ownershipResult) return { error: ownershipResult.error };
  if (ownershipResult.claim.status !== "draft") return { error: "Only draft claims can be deleted." };

  const { error } = await supabase
    .from("claims")
    .delete()
    .eq("id", claimId);

  if (error) return { error: error.message };

  redirect("/claims?deleted=true");
}

export async function submitClaim(
  claimId: string,
  submissionReference: string | null,
  submissionMethod: string | null
) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId, "id, clinic_id, status");
  if ("error" in ownershipResult) return { error: ownershipResult.error };
  if (ownershipResult.claim.status !== "draft") return { error: "Claim is no longer a draft." };

  const { error } = await supabase
    .from("claims")
    .update({
      status: "submitted",
      submitted_at: new Date().toISOString(),
      submission_reference: submissionReference || null,
      submission_method: submissionMethod || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", claimId);

  if (error) return { error: error.message };

  const refText = submissionReference
    ? ` (ref: ${submissionReference})`
    : "";
  const methodText = submissionMethod ? ` via ${submissionMethod}` : "";
  await recordClaimEvent(
    claimId,
    "claim_submitted",
    `Claim submitted${methodText}${refText}`
  );
  notifyPatient(claimId, "claim_submitted");

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function duplicateClaim(claimId: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  // Verify ownership before duplicating
  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const { data: original } = await supabase
    .from("claims")
    .select(
      "clinic_id, patient_id, payer, payer_id, cpt_code, diagnosis_code, charge_amount, place_of_service, service_units, modifiers, rendering_provider_name, rendering_provider_npi"
    )
    .eq("id", claimId)
    .single();

  if (!original) return { error: "Claim not found." };

  const today = new Date().toISOString().split("T")[0];

  const { data: newClaim, error } = await supabase
    .from("claims")
    .insert({
      clinic_id: original.clinic_id,
      patient_id: original.patient_id,
      payer: original.payer,
      payer_id: original.payer_id,
      cpt_code: original.cpt_code,
      diagnosis_code: original.diagnosis_code,
      charge_amount: original.charge_amount,
      date_of_service: today,
      status: "draft",
      place_of_service: original.place_of_service,
      service_units: original.service_units,
      modifiers: original.modifiers,
      rendering_provider_name: original.rendering_provider_name,
      rendering_provider_npi: original.rendering_provider_npi,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await recordClaimEvent(
    newClaim.id,
    "claim_created",
    `Claim duplicated from ${claimId}`
  );

  // Auto-generate estimate
  try {
    const [benchmarkRates, payerMult, medicarePrices] = await Promise.all([
      fetchBenchmarkRates(supabase, original.cpt_code),
      fetchPayerMultiplier(supabase, original.payer),
      fetchMedicarePrices(supabase),
    ]);
    const { estimate_source, oon_coverage_status: _oon2, oon_warning: _oonW2, ...estimateFields } =
      generateEstimateWithBenchmarks(
        benchmarkRates,
        { cpt_code: original.cpt_code, payer: original.payer, charge_amount: Number(original.charge_amount) },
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
      .eq("id", newClaim.id);

    const sourceLabel =
      estimate_source === "benchmark"
        ? "benchmark data"
        : estimate_source === "medicare"
          ? "Medicare fee schedule"
          : "heuristic rules";
    await recordClaimEvent(
      newClaim.id,
      "estimate_added",
      `Reimbursement estimate generated from ${sourceLabel}`
    );
  } catch (err) {
    captureException(err, { claimId: newClaim.id, action: "duplicateClaim_estimate" });
  }

  redirect(`/claims/${newClaim.id}`);
}

export async function regeneratePublicToken(claimId: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  const ownershipResult = await verifyClaimOwnership(claimId, clinicId);
  if ("error" in ownershipResult) return { error: ownershipResult.error };

  const newToken = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 90 * 86400000); // 90 days

  const { error } = await supabase
    .from("claims")
    .update({
      public_token: newToken,
      public_token_expires_at: expiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", claimId);

  if (error) return { error: error.message };

  await recordClaimEvent(
    claimId,
    "token_regenerated",
    "Patient portal link regenerated (previous link expired)"
  );

  revalidatePath(`/claims/${claimId}`);
  return { success: true, token: newToken };
}

export async function getDocumentUrl(filePath: string) {
  const { clinicId } = await requireAuth();

  // Verify file path belongs to this clinic (paths are stored as clinicId/claimId/file)
  if (!filePath.startsWith(`${clinicId}/`)) {
    return { error: "Document not found." };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.storage
    .from("claim-documents")
    .createSignedUrl(filePath, 60);

  if (error || !data) return { error: error?.message ?? "Failed to generate URL." };

  return { url: data.signedUrl };
}

export async function sendToPatient(claimId: string) {
  const { clinicId } = await requireAuth();
  const supabase = await createClient();

  console.log(`[sendToPatient] Starting: claimId=${claimId} clinicId=${clinicId}`);

  // Verify ownership and fetch claim data
  const { data: claim } = await supabase
    .from("claims")
    .select("status, clinic_id, payer, public_token, cpt_code, diagnosis_code, charge_amount, date_of_service, place_of_service, service_units, modifiers, rendering_provider_name, rendering_provider_npi, patient:patients(first_name, last_name, email, date_of_birth, sex, address_street, address_city, address_state, address_zip, insurance_member_id, insurance_group_id, subscriber_name, subscriber_dob, relationship_to_subscriber)")
    .eq("id", claimId)
    .single();

  if (!claim) return { error: "Claim not found." };
  if (claim.clinic_id !== clinicId) return { error: "Claim not found." };

  // Allow draft (first send) and sent_to_patient (resend)
  const isResend = claim.status === "sent_to_patient";
  if (claim.status !== "draft" && !isResend) {
    return { error: "Claim cannot be sent in its current status." };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const patient = (claim as any).patient as {
    first_name: string;
    last_name: string;
    email: string | null;
    date_of_birth: string | null;
    sex: string | null;
    address_street: string | null;
    address_city: string | null;
    address_state: string | null;
    address_zip: string | null;
    insurance_member_id: string | null;
    insurance_group_id: string | null;
    subscriber_name: string | null;
    subscriber_dob: string | null;
    relationship_to_subscriber: string | null;
  } | null;

  // Validate patient email before doing anything else
  if (!patient?.email) {
    console.warn(`[sendToPatient] No patient email for claim ${claimId}`);
    return { error: "Patient does not have an email address. Add one in the patient record before sending." };
  }

  console.log(`[sendToPatient] Patient: ${patient.first_name} ${patient.last_name}, email=${patient.email}, isResend=${isResend}`);

  // For first send: auto-generate CMS-1500 PDF
  if (!isResend) {
    try {
      const { data: clinic } = await supabase
        .from("clinics")
        .select("name, npi, tax_id, phone, address_street, address_city, address_state, address_zip, taxonomy_code")
        .eq("id", clinicId)
        .single();

      if (clinic && patient) {
        const cms1500Input = {
          claim: {
            id: claimId,
            cpt_code: claim.cpt_code,
            diagnosis_code: claim.diagnosis_code,
            charge_amount: Number(claim.charge_amount),
            date_of_service: claim.date_of_service,
            place_of_service: claim.place_of_service,
            service_units: claim.service_units,
            modifiers: claim.modifiers,
            rendering_provider_name: claim.rendering_provider_name,
            rendering_provider_npi: claim.rendering_provider_npi,
          },
          patient,
          clinic,
        };

        // Generate Superbill PDF
        try {
          const superbillBytes = await renderSuperbill(cms1500Input);
          const superbillName = `Superbill-${claimId.slice(0, 8).toUpperCase()}.pdf`;
          const superbillPath = `${clinicId}/${claimId}/${crypto.randomUUID()}.pdf`;

          await supabase.storage
            .from("claim-documents")
            .upload(superbillPath, Buffer.from(superbillBytes), {
              contentType: "application/pdf",
            });

          await supabase.from("claim_documents").insert({
            claim_id: claimId,
            clinic_id: clinicId,
            file_path: superbillPath,
            file_name: superbillName,
            file_size: superbillBytes.byteLength,
            mime_type: "application/pdf",
          });

          await recordClaimEvent(
            claimId,
            "document_uploaded",
            `Superbill auto-generated: ${superbillName}`
          );
        } catch (err) {
          captureException(err, { claimId, action: "sendToPatient_superbill" });
        }

        // Generate CMS-1500 PDF
        const validation = validateCMS1500(cms1500Input);
        if (validation.valid) {
          const mapped = mapToCMS1500(cms1500Input);
          const pdfBytes = await renderCMS1500(mapped);

          const fileName = `CMS-1500-${claimId.slice(0, 8).toUpperCase()}.pdf`;
          const storagePath = `${clinicId}/${claimId}/${crypto.randomUUID()}.pdf`;

          await supabase.storage
            .from("claim-documents")
            .upload(storagePath, Buffer.from(pdfBytes), {
              contentType: "application/pdf",
            });

          await supabase.from("claim_documents").insert({
            claim_id: claimId,
            clinic_id: clinicId,
            file_path: storagePath,
            file_name: fileName,
            file_size: pdfBytes.byteLength,
            mime_type: "application/pdf",
          });

          await recordClaimEvent(
            claimId,
            "document_uploaded",
            `CMS-1500 auto-generated: ${fileName}`
          );
        }
      }
    } catch (err) {
      captureException(err, { claimId, action: "sendToPatient_cms1500" });
    }
  }

  // Send email FIRST — only update claim status if email succeeds
  console.log(`[sendToPatient] Sending email for claim ${claimId}...`);
  const emailResult = await sendPatientNotification(claimId, "claim_sent_to_patient");

  if (!emailResult.success) {
    console.error(`[sendToPatient] Email failed for claim ${claimId}: ${emailResult.error}`);
    return { error: emailResult.error || "Failed to send email to patient." };
  }

  console.log(`[sendToPatient] Email sent successfully for claim ${claimId}`);

  // Email succeeded — now update claim status (only for first send)
  if (!isResend) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 90 * 86400000); // 90 days

    const { error } = await supabase
      .from("claims")
      .update({
        status: "sent_to_patient",
        sent_to_patient_at: now.toISOString(),
        public_token_expires_at: expiresAt.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq("id", claimId);

    if (error) return { error: error.message };

    await recordClaimEvent(
      claimId,
      "claim_sent_to_patient",
      "Claim sent to patient for submission"
    );

    // Auto-create reminder followups
    const reminderNotes = [
      "Submission reminder: patient has not yet submitted claim to insurance",
      "EOB reminder: patient has not yet uploaded EOB",
      "Reimbursement reminder: patient has not yet recorded reimbursement",
    ];

    const { data: prefs } = await supabase
      .from("clinic_notification_preferences")
      .select("reminder_days_after_visit")
      .eq("clinic_id", claim.clinic_id)
      .maybeSingle();

    const baseDays = prefs?.reminder_days_after_visit ?? 7;
    const customDays = [baseDays, baseDays + 14, baseDays + 28];

    const followups = customDays.map((days, i) => ({
      claim_id: claimId,
      clinic_id: claim.clinic_id,
      note: reminderNotes[i],
      due_date: new Date(now.getTime() + days * 86400000)
        .toISOString()
        .split("T")[0],
      completed: false,
    }));

    await supabase.from("claim_followups").insert(followups);
  } else {
    // Resend: just log the event
    await recordClaimEvent(
      claimId,
      "claim_resent_to_patient",
      "Claim email resent to patient"
    );
  }

  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  return { success: true };
}
