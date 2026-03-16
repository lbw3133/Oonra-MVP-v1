import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { ClaimTracker } from "./claim-tracker";
import { ClaimPortal } from "./claim-portal";
import { predictReimbursement, buildFallbackPrediction } from "@/lib/estimate-engine";
import type { PublicClaimData } from "@/lib/types";

export default async function PublicClaimPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Validate UUID format before querying
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(token)) {
    notFound();
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_claim", {
    p_token: token,
  });

  if (error || !data) {
    notFound();
  }

  // Handle expired tokens
  const parsed = data as Record<string, unknown>;
  if (parsed.expired === true) {
    return (
      <div className="space-y-6 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Link Expired
        </h1>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
          <p className="text-sm text-amber-800">
            This claim link has expired. Please contact your provider to request
            a new link.
          </p>
        </div>
        <p className="text-xs text-muted">Powered by Oonra</p>
      </div>
    );
  }

  const claim = parsed as unknown as PublicClaimData;

  // Compute prediction data.
  // Strategy: try full DB-backed prediction first, fall back to stored estimates.
  // claim.prediction should be non-null whenever any estimate data is available.
  try {
    const serviceClient = createServiceClient();

    // Look up patient geographic data for tiered matching
    let patientState: string | null = null;
    let patientZip: string | null = null;
    try {
      const { data: claimRow, error: geoError } = await serviceClient
        .from("claims")
        .select("patient:patients(address_state, address_zip)")
        .eq("public_token", token)
        .single();

      if (geoError) {
        console.warn("[PublicClaimPage] Geographic lookup error:", geoError.message);
      } else if (claimRow) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const patient = (claimRow as any).patient as {
          address_state: string | null;
          address_zip: string | null;
        } | null;
        patientState = patient?.address_state ?? null;
        patientZip = patient?.address_zip ?? null;
      }
    } catch (geoErr) {
      console.warn("[PublicClaimPage] Geographic lookup exception:", geoErr instanceof Error ? geoErr.message : geoErr);
      // Continue without geographic data — broader tiers will still work
    }

    const prediction = await predictReimbursement(serviceClient, {
      cpt_code: claim.cpt_code,
      payer: claim.payer,
      charge_amount: Number(claim.charge_amount),
      estimated_reimbursement_amount: claim.estimated_reimbursement_amount,
      estimated_patient_responsibility: claim.estimated_patient_responsibility,
      estimate_confidence_label: null,
      state: patientState,
      zip: patientZip,
    });

    claim.prediction = prediction;
  } catch (predErr) {
    // Full prediction path failed (likely missing service client env vars).
    // Build a prediction from the stored estimate data on the claim itself.
    console.warn(
      "[PublicClaimPage] Full prediction unavailable, using stored estimates:",
      predErr instanceof Error ? predErr.message : predErr
    );

    claim.prediction = buildFallbackPrediction({
      charge_amount: Number(claim.charge_amount),
      estimated_reimbursement_amount: claim.estimated_reimbursement_amount,
      estimated_patient_responsibility: claim.estimated_patient_responsibility,
      estimate_confidence_label: null,
    });
  }

  // Network flow claims (sent_to_patient_at set) use the interactive portal
  if (claim.sent_to_patient_at) {
    return <ClaimPortal claim={claim} token={token} />;
  }

  // Legacy flow claims use the read-only tracker
  return <ClaimTracker claim={claim} token={token} />;
}
