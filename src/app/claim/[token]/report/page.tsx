import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { ReimbursementReport } from "./reimbursement-report";
import type { PublicClaimData } from "@/lib/types";

interface PeerComparison {
  averageRate: number;
  claimCount: number;
  medianReimbursement: number;
}

async function getPeerComparison(
  payer: string,
  cptCode: string
): Promise<PeerComparison> {
  let supabase;
  try {
    supabase = createServiceClient();
  } catch (err) {
    console.warn("[getPeerComparison] Service client unavailable:", err instanceof Error ? err.message : err);
    return { averageRate: 0, claimCount: 0, medianReimbursement: 0 };
  }

  // Fetch all reimbursed claims with the same payer for comparison
  const { data: claims } = await supabase
    .from("claims")
    .select("charge_amount, id")
    .eq("payer", payer)
    .eq("cpt_code", cptCode)
    .in("status", ["reimbursed", "insurance_paid", "patient_paid"]);

  if (!claims || claims.length === 0) {
    return { averageRate: 0, claimCount: 0, medianReimbursement: 0 };
  }

  const claimIds = claims.map((c) => c.id);

  // Get reimbursements for these claims
  const { data: reimbursements } = await supabase
    .from("reimbursements")
    .select("claim_id, amount")
    .in("claim_id", claimIds);

  // Also check patient_reimbursements
  const { data: patientReimbursements } = await supabase
    .from("patient_reimbursements")
    .select("claim_id, amount")
    .in("claim_id", claimIds);

  // Sum reimbursements per claim
  const totalByClaimId = new Map<string, number>();
  for (const r of reimbursements ?? []) {
    totalByClaimId.set(
      r.claim_id,
      (totalByClaimId.get(r.claim_id) ?? 0) + Number(r.amount)
    );
  }
  for (const r of patientReimbursements ?? []) {
    totalByClaimId.set(
      r.claim_id,
      (totalByClaimId.get(r.claim_id) ?? 0) + Number(r.amount)
    );
  }

  // Calculate rates
  const rates: number[] = [];
  const reimbursementAmounts: number[] = [];

  for (const c of claims) {
    const reimbursed = totalByClaimId.get(c.id) ?? 0;
    if (reimbursed > 0) {
      rates.push(reimbursed / Number(c.charge_amount));
      reimbursementAmounts.push(reimbursed);
    }
  }

  if (rates.length === 0) {
    return { averageRate: 0, claimCount: 0, medianReimbursement: 0 };
  }

  const averageRate = rates.reduce((a, b) => a + b, 0) / rates.length;

  // Median
  reimbursementAmounts.sort((a, b) => a - b);
  const mid = Math.floor(reimbursementAmounts.length / 2);
  const medianReimbursement =
    reimbursementAmounts.length % 2 === 0
      ? (reimbursementAmounts[mid - 1] + reimbursementAmounts[mid]) / 2
      : reimbursementAmounts[mid];

  return {
    averageRate,
    claimCount: rates.length,
    medianReimbursement,
  };
}

export default async function ReimbursementReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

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

  const claim = data as unknown as PublicClaimData;

  // Must have at least one reimbursement or EOB to view the report
  const hasPatientReimbursement = claim.patient_reimbursements.length > 0;
  const hasProviderReimbursement = claim.reimbursements.length > 0;

  if (!hasPatientReimbursement && !hasProviderReimbursement) {
    notFound();
  }

  const peerComparison = await getPeerComparison(claim.payer, claim.cpt_code);

  return (
    <ReimbursementReport
      claim={claim}
      peerComparison={peerComparison}
      token={token}
    />
  );
}
