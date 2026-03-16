"use server";

import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { validateFileUpload } from "@/lib/validation";
import { parseEobText, type EobParseResult } from "@/lib/eob-parser";
import { checkRateLimit } from "@/lib/rate-limit";
import { notifyProvider } from "@/lib/claim-notifications";

/** Max requests per token per minute for public claim actions. */
const CLAIM_PORTAL_RATE_LIMIT = 30;
/** Max document uploads per token per minute. */
const UPLOAD_RATE_LIMIT = 10;

/** Resolve a public token to a claim ID for provider notifications. */
async function resolveClaimId(token: string): Promise<string | null> {
  try {
    const service = createServiceClient();
    const { data } = await service
      .from("claims")
      .select("id")
      .eq("public_token", token)
      .single();
    return data?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Document download uses service client (direct storage access).
 * Validates that the requested file path belongs to the claim
 * associated with the provided token before generating a signed URL.
 */
export async function getPublicDocumentUrl(token: string, filePath: string) {
  if (!checkRateLimit(`claim:${token}`, CLAIM_PORTAL_RATE_LIMIT)) return null;

  try {
    const service = createServiceClient();

    // Look up the claim for this token to get the claim ID
    const { data: claim, error: claimError } = await service
      .from("claims")
      .select("id, clinic_id")
      .eq("public_token", token)
      .single();

    if (claimError || !claim) {
      console.error("[getPublicDocumentUrl] Claim not found for token");
      return null;
    }

    // Validate the file path belongs to this claim
    // Storage path pattern: ${clinicId}/${claimId}/${uuid}.${ext}
    const expectedPrefix = `${claim.clinic_id}/${claim.id}/`;
    if (!filePath.startsWith(expectedPrefix)) {
      console.error("[getPublicDocumentUrl] Path traversal blocked: file path does not match claim");
      return null;
    }

    const { data, error } = await service.storage
      .from("claim-documents")
      .createSignedUrl(filePath, 60);

    if (error) {
      console.error("[getPublicDocumentUrl] Storage error:", error.message);
      return null;
    }

    return data?.signedUrl ?? null;
  } catch (err) {
    console.error(
      "[getPublicDocumentUrl] Service client error:",
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

/**
 * Patient marks claim as submitted.
 * Uses anon client → SECURITY DEFINER RPC (no service key needed).
 */
export async function recordSubmission(
  token: string,
  method: string | null,
  confirmationNumber: string | null,
  notes: string | null
) {
  if (!checkRateLimit(`claim:${token}`, CLAIM_PORTAL_RATE_LIMIT)) {
    return { error: "Too many requests. Please wait a moment and try again." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("record_patient_submission", {
      p_token: token,
      p_method: method,
      p_confirmation: confirmationNumber,
      p_notes: notes,
    });

    if (error) return { error: error.message };
    const result = data as unknown as { error?: string; success?: boolean };
    if (result?.error) return { error: result.error };

    // Fire-and-forget provider notification
    resolveClaimId(token).then((claimId) => {
      if (claimId) notifyProvider(claimId, "patient_confirmed_submission");
    });

    return { success: true };
  } catch (err) {
    console.error("[recordSubmission]", err instanceof Error ? err.message : err);
    return { error: "Unable to record submission. Please try again." };
  }
}

/**
 * Patient records reimbursement receipt.
 * Uses anon client → SECURITY DEFINER RPC (no service key needed).
 */
export async function recordReimbursementReceipt(
  token: string,
  amount: number,
  receivedDate: string | null,
  method: string | null,
  eobReference: string | null,
  notes: string | null
) {
  if (!checkRateLimit(`claim:${token}`, CLAIM_PORTAL_RATE_LIMIT)) {
    return { error: "Too many requests. Please wait a moment and try again." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("record_patient_reimbursement", {
      p_token: token,
      p_amount: amount,
      p_received_date: receivedDate,
      p_method: method,
      p_eob_reference: eobReference,
      p_notes: notes,
    });

    if (error) return { error: error.message };
    const result = data as unknown as { error?: string; success?: boolean };
    if (result?.error) return { error: result.error };

    // Fire-and-forget provider notification
    resolveClaimId(token).then((claimId) => {
      if (claimId) notifyProvider(claimId, "patient_recorded_reimbursement");
    });

    return { success: true };
  } catch (err) {
    console.error("[recordReimbursementReceipt]", err instanceof Error ? err.message : err);
    return { error: "Unable to record reimbursement. Please try again." };
  }
}

/**
 * Patient reports claim denial.
 * Uses anon client → SECURITY DEFINER RPC (no service key needed).
 */
export async function reportDenial(token: string, reason: string | null) {
  if (!checkRateLimit(`claim:${token}`, CLAIM_PORTAL_RATE_LIMIT)) {
    return { error: "Too many requests. Please wait a moment and try again." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("report_patient_denial", {
      p_token: token,
      p_reason: reason,
    });

    if (error) return { error: error.message };
    const result = data as unknown as { error?: string; success?: boolean };
    if (result?.error) return { error: result.error };

    // Fire-and-forget provider notification
    resolveClaimId(token).then((claimId) => {
      if (claimId) notifyProvider(claimId, "patient_reported_denial");
    });

    return { success: true };
  } catch (err) {
    console.error("[reportDenial]", err instanceof Error ? err.message : err);
    return { error: "Unable to report denial. Please try again." };
  }
}

/**
 * Patient uploads EOB / document.
 * Requires service client for direct storage + table writes.
 * For EOB PDFs, attempts to extract reimbursement data automatically.
 * Wrapped in try/catch for graceful error handling.
 */
export async function uploadPatientDocument(
  token: string,
  claimId: string,
  formData: FormData
): Promise<{
  success?: boolean;
  error?: string;
  parsed?: EobParseResult | null;
}> {
  if (!checkRateLimit(`upload:${token}`, UPLOAD_RATE_LIMIT)) {
    return { error: "Too many uploads. Please wait a moment and try again." };
  }

  const file = formData.get("file") as File;
  const fileError = validateFileUpload(file);
  if (fileError) return { error: fileError };

  try {
    const service = createServiceClient();
    const documentType = (formData.get("document_type") as string) || "eob";
    const notes = (formData.get("notes") as string) || null;

    // Verify token matches claim
    const { data: claim } = await service
      .from("claims")
      .select("id, public_token")
      .eq("public_token", token)
      .single();

    if (!claim) return { error: "Claim not found." };

    const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
    const storagePath = `patient/${claim.id}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await service.storage
      .from("patient-documents")
      .upload(storagePath, file);

    if (uploadError) return { error: uploadError.message };

    // Insert document record
    const { data: docRow, error: dbError } = await service
      .from("patient_documents")
      .insert({
        claim_id: claim.id,
        public_token: token,
        document_type: documentType,
        file_path: storagePath,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type || "application/octet-stream",
        notes,
        parse_status: "pending",
      })
      .select("id")
      .single();

    if (dbError) return { error: dbError.message };

    // Record event
    await service.from("claim_events").insert({
      claim_id: claim.id,
      event_type: "patient_document_uploaded",
      event_description: `Patient uploaded ${documentType === "eob" ? "EOB" : "document"}: ${file.name}`,
    });

    // Fire-and-forget provider notification
    notifyProvider(claim.id, "patient_uploaded_eob");

    // Attempt EOB parsing for PDF uploads of type 'eob'
    if (documentType === "eob" && ext === "pdf") {
      try {
        const { PDFParse } = await import("pdf-parse");
        const buffer = Buffer.from(await file.arrayBuffer());
        const pdf = new PDFParse({ data: new Uint8Array(buffer) });
        const pdfData = await pdf.getText();
        await pdf.destroy();
        const parsed = parseEobText(pdfData.text);

        // Only auto-create reimbursement for high/medium confidence with a paid amount.
        // Low confidence means we found some amounts but couldn't reliably identify them.
        const shouldCreateRecord =
          (parsed.confidence === "high" || parsed.confidence === "medium") &&
          parsed.paid_amount !== null;

        if (shouldCreateRecord) {
          // The RPC has a source_document_id dedup guard — safe to call idempotently
          const supabase = await createClient();
          await supabase.rpc("record_patient_reimbursement", {
            p_token: token,
            p_amount: parsed.paid_amount,
            p_received_date: parsed.date_processed,
            p_method: "eob_parsed",
            p_eob_reference: parsed.claim_number,
            p_notes: `Auto-extracted from EOB: ${file.name}`,
            p_allowed_amount: parsed.allowed_amount,
            p_patient_responsibility: parsed.patient_responsibility,
            p_eob_claim_number: parsed.claim_number,
            p_processed_date: parsed.date_processed,
            p_source_document_id: docRow.id,
            p_parse_confidence: parsed.confidence,
          });

          await service
            .from("patient_documents")
            .update({ parse_status: "parsed" })
            .eq("id", docRow.id);

          await service.from("claim_events").insert({
            claim_id: claim.id,
            event_type: "eob_parsed",
            event_description: `EOB auto-parsed: $${parsed.paid_amount!.toFixed(2)} paid (${parsed.confidence} confidence)`,
          });

          return { success: true, parsed };
        } else {
          // Parsing returned no actionable data or low confidence
          const parseStatus = parsed.confidence === "low" ? "parsed" : "failed";
          await service
            .from("patient_documents")
            .update({ parse_status: parseStatus })
            .eq("id", docRow.id);

          await service.from("claim_events").insert({
            claim_id: claim.id,
            event_type: parsed.confidence === "low" ? "eob_parsed" : "eob_parsing_failed",
            event_description: parsed.confidence === "low"
              ? `EOB parsed with low confidence — manual review suggested: ${file.name}`
              : `Could not extract reimbursement data from EOB: ${file.name}`,
          });

          // For low confidence, still return the parsed data so patient can review
          return { success: true, parsed: parsed.confidence !== "none" ? parsed : null };
        }
      } catch (parseErr) {
        console.warn(
          "[uploadPatientDocument] EOB parsing failed:",
          parseErr instanceof Error ? parseErr.message : parseErr
        );

        // Update parse status but don't block the upload
        await service
          .from("patient_documents")
          .update({ parse_status: "failed" })
          .eq("id", docRow.id);

        return { success: true, parsed: null };
      }
    }

    // Non-EOB or non-PDF uploads — skip parsing
    if (docRow?.id) {
      await service
        .from("patient_documents")
        .update({ parse_status: "skipped" })
        .eq("id", docRow.id);
    }

    return { success: true, parsed: null };
  } catch (err) {
    console.error("[uploadPatientDocument]", err instanceof Error ? err.message : err);
    return { error: "Unable to upload document. Please try again." };
  }
}
