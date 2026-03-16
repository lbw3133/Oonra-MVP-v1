import { createClient } from "@/lib/supabase/server";
import type { ClinicRole } from "@/lib/types";

interface ProfileResult {
  id: string;
  full_name: string;
  email: string;
  role: string;
  clinic_id: string;
  clinic_name: string;
  clinic_npi: string | null;
  clinic_tax_id: string | null;
  clinic_phone: string | null;
  clinic_address: string | null;
  clinic_address_street: string | null;
  clinic_address_city: string | null;
  clinic_address_state: string | null;
  clinic_address_zip: string | null;
  clinic_taxonomy_code: string | null;
  clinic_role: ClinicRole;
  onboarding_completed_at: string | null;
  subscription_status: string;
}

export async function getProfile(): Promise<ProfileResult | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, clinic_id")
    .eq("id", user.id)
    .single();

  if (!profile) return null;

  const [{ data: clinic }, { data: clinicRole }] = await Promise.all([
    supabase
      .from("clinics")
      .select("name, npi, tax_id, phone, address, address_street, address_city, address_state, address_zip, taxonomy_code, onboarding_completed_at, subscription_status")
      .eq("id", profile.clinic_id)
      .single(),
    supabase.rpc("user_clinic_role", { p_clinic_id: profile.clinic_id }),
  ]);

  return {
    ...profile,
    clinic_name: clinic?.name ?? "My Clinic",
    clinic_npi: clinic?.npi ?? null,
    clinic_tax_id: clinic?.tax_id ?? null,
    clinic_phone: clinic?.phone ?? null,
    clinic_address: clinic?.address ?? null,
    clinic_address_street: clinic?.address_street ?? null,
    clinic_address_city: clinic?.address_city ?? null,
    clinic_address_state: clinic?.address_state ?? null,
    clinic_address_zip: clinic?.address_zip ?? null,
    clinic_taxonomy_code: clinic?.taxonomy_code ?? null,
    clinic_role: (typeof clinicRole === "string" ? clinicRole : "staff") as ClinicRole,
    onboarding_completed_at: clinic?.onboarding_completed_at ?? null,
    subscription_status: clinic?.subscription_status ?? "trialing",
  };
}

export async function getClinicMembers(clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("clinic_memberships")
    .select("id, clinic_id, user_id, role, created_at")
    .eq("clinic_id", clinicId)
    .order("created_at", { ascending: true });

  if (!data || data.length === 0) return [];

  const userIds = data.map((m) => m.user_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", userIds);

  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, p])
  );

  return data.map((m) => ({
    ...m,
    full_name: profileMap.get(m.user_id)?.full_name ?? "",
    email: profileMap.get(m.user_id)?.email ?? "",
  }));
}

export async function getPatients(clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("patients")
    .select("*")
    .eq("clinic_id", clinicId)
    .order("created_at", { ascending: false });

  return data ?? [];
}

export async function getClaims(clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("claims")
    .select("*, patient:patients(id, first_name, last_name, insurance_member_id, consent_signed), payer_record:payers(id, name)")
    .eq("clinic_id", clinicId)
    .order("created_at", { ascending: false });

  return data ?? [];
}

export interface ClaimsFilter {
  q?: string;
  status?: string;
  payer?: string;
  dosFrom?: string;
  dosTo?: string;
  sort?: string;
  outstanding?: boolean;
}

export async function getFilteredClaims(
  clinicId: string,
  filters: ClaimsFilter,
  page = 1,
  pageSize = 25
) {
  const supabase = await createClient();

  let query = supabase
    .from("claims")
    .select("*, patient:patients!inner(id, first_name, last_name, insurance_member_id, consent_signed), payer_record:payers(id, name)", { count: "exact" })
    .eq("clinic_id", clinicId);

  // Status filter
  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  // Payer filter
  if (filters.payer) {
    query = query.eq("payer", filters.payer);
  }

  // Date of service range
  if (filters.dosFrom) {
    query = query.gte("date_of_service", filters.dosFrom);
  }
  if (filters.dosTo) {
    query = query.lte("date_of_service", filters.dosTo);
  }

  // Search (patient name, payer, CPT code)
  if (filters.q) {
    const term = filters.q.trim();
    query = query.or(
      `payer.ilike.%${term}%,cpt_code.ilike.%${term}%,patient.first_name.ilike.%${term}%,patient.last_name.ilike.%${term}%`
    );
  }

  // Sorting
  switch (filters.sort) {
    case "dos_asc":
      query = query.order("date_of_service", { ascending: true });
      break;
    case "dos_desc":
      query = query.order("date_of_service", { ascending: false });
      break;
    case "charge_asc":
      query = query.order("charge_amount", { ascending: true });
      break;
    case "charge_desc":
      query = query.order("charge_amount", { ascending: false });
      break;
    case "submitted_desc":
      query = query.order("submitted_at", { ascending: false, nullsFirst: false });
      break;
    default:
      query = query.order("created_at", { ascending: false });
      break;
  }

  // Outstanding filter requires fetching all then filtering client-side
  if (filters.outstanding) {
    const { data } = await query;
    let claims = data ?? [];

    const claimIds = claims.map((c) => c.id);
    if (claimIds.length > 0) {
      const { data: reimbursements } = await supabase
        .from("reimbursements")
        .select("claim_id, amount")
        .in("claim_id", claimIds);

      const reimbursedByClaimId = new Map<string, number>();
      for (const r of reimbursements ?? []) {
        reimbursedByClaimId.set(
          r.claim_id,
          (reimbursedByClaimId.get(r.claim_id) ?? 0) + Number(r.amount)
        );
      }

      claims = claims.filter((c) => {
        const reimbursed = reimbursedByClaimId.get(c.id) ?? 0;
        return Number(c.charge_amount) - reimbursed > 0;
      });
    }

    const totalCount = claims.length;
    const start = (page - 1) * pageSize;
    return { claims: claims.slice(start, start + pageSize), totalCount };
  }

  // Normal path: paginate via Supabase range
  const start = (page - 1) * pageSize;
  query = query.range(start, start + pageSize - 1);

  const { data, count } = await query;
  return { claims: data ?? [], totalCount: count ?? 0 };
}

export async function getPatient(patientId: string, clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("patients")
    .select("*")
    .eq("id", patientId)
    .eq("clinic_id", clinicId)
    .single();

  return data;
}

export async function getPatientClaims(patientId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("claims")
    .select("id, payer, cpt_code, charge_amount, date_of_service, status, created_at")
    .eq("patient_id", patientId)
    .order("date_of_service", { ascending: false });

  return data ?? [];
}

export async function getClaim(claimId: string, clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("claims")
    .select(
      "*, patient:patients(id, first_name, last_name, date_of_birth, email, phone, insurance_payer, insurance_member_id, insurance_group_id, subscriber_name, subscriber_dob, relationship_to_subscriber, address_street, address_city, address_state, address_zip, sex, consent_signed), payer_record:payers(id, name, claims_address, portal_url, notes)"
    )
    .eq("id", claimId)
    .eq("clinic_id", clinicId)
    .single();

  return data;
}

export async function getReimbursements(claimId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reimbursements")
    .select("*")
    .eq("claim_id", claimId)
    .order("paid_date", { ascending: false });

  return data ?? [];
}

export async function getPayers(clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("payers")
    .select("*")
    .eq("clinic_id", clinicId)
    .order("name", { ascending: true });

  return data ?? [];
}

export async function getAllReimbursements(clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reimbursements")
    .select("id, claim_id, amount, paid_date, eob_reference, notes, created_at, claim:claims!inner(id, clinic_id, payer, charge_amount, patient:patients(first_name, last_name))")
    .eq("claim.clinic_id", clinicId)
    .order("paid_date", { ascending: false, nullsFirst: false });

  return data ?? [];
}

export async function getClaimEvents(claimId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("claim_events")
    .select("*")
    .eq("claim_id", claimId)
    .order("created_at", { ascending: false });

  return data ?? [];
}

export async function getClaimDocuments(claimId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("claim_documents")
    .select("*")
    .eq("claim_id", claimId)
    .order("uploaded_at", { ascending: false });

  return data ?? [];
}

export async function getClaimFollowups(claimId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("claim_followups")
    .select("*")
    .eq("claim_id", claimId)
    .order("completed", { ascending: true })
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  return data ?? [];
}

export async function getDueFollowups(clinicId: string) {
  const supabase = await createClient();
  const today = new Date().toISOString().split("T")[0];
  const { data } = await supabase
    .from("claim_followups")
    .select(
      "*, claim:claims!inner(id, payer, patient:patients(first_name, last_name))"
    )
    .eq("clinic_id", clinicId)
    .eq("completed", false)
    .not("due_date", "is", null)
    .lte("due_date", today)
    .order("due_date", { ascending: true });

  return data ?? [];
}

export async function getClaimDenial(claimId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("claim_denials")
    .select("*")
    .eq("claim_id", claimId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data;
}

export async function getPendingAppeals(clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("claim_denials")
    .select(
      "*, claim:claims!inner(id, payer, patient:patients(first_name, last_name))"
    )
    .eq("clinic_id", clinicId)
    .is("appeal_submitted_at", null)
    .order("appeal_deadline", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  return data ?? [];
}

export async function getSubmissionGuide(payerName: string) {
  const supabase = await createClient();
  const normalized = payerName.toLowerCase().trim();

  // 1. Exact match
  const { data: exact } = await supabase
    .from("submission_guides")
    .select("*")
    .eq("payer_name_normalized", normalized)
    .single();

  if (exact) return exact;

  // 2. Alias match
  const { data: alias } = await supabase
    .from("payer_aliases")
    .select("guide_id")
    .eq("alias_normalized", normalized)
    .single();

  if (alias) {
    const { data: aliasGuide } = await supabase
      .from("submission_guides")
      .select("*")
      .eq("id", alias.guide_id)
      .single();

    if (aliasGuide) return aliasGuide;
  }

  // 3. Generic fallback
  const { data: generic } = await supabase
    .from("submission_guides")
    .select("*")
    .eq("payer_name_normalized", "__generic_oon__")
    .single();

  return generic;
}

export async function getPatientSubmissions(claimId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("patient_submissions")
    .select("*")
    .eq("claim_id", claimId)
    .order("submitted_at", { ascending: false });

  return data ?? [];
}

export async function getPatientDocuments(claimId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("patient_documents")
    .select("*")
    .eq("claim_id", claimId)
    .order("uploaded_at", { ascending: false });

  return data ?? [];
}

export async function getPatientReimbursements(claimId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("patient_reimbursements")
    .select("*")
    .eq("claim_id", claimId)
    .order("created_at", { ascending: false });

  return data ?? [];
}

export async function getAllPatientReimbursements(clinicId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("patient_reimbursements")
    .select("id, claim_id, amount, received_date, method, eob_reference, notes, created_at, claim:claims!inner(id, clinic_id, payer, charge_amount, patient:patients(first_name, last_name))")
    .eq("claim.clinic_id", clinicId)
    .order("created_at", { ascending: false });

  return data ?? [];
}

export async function getOnboardingStatus(clinicId: string) {
  const supabase = await createClient();
  const [{ count: payerCount }, { count: patientCount }, { count: claimCount }] =
    await Promise.all([
      supabase.from("payers").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId),
      supabase.from("patients").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId),
      supabase.from("claims").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId),
    ]);
  return {
    hasPayers: (payerCount ?? 0) > 0,
    hasPatients: (patientCount ?? 0) > 0,
    hasClaims: (claimCount ?? 0) > 0,
  };
}

export async function getClaimsWithStats(clinicId: string) {
  const supabase = await createClient();

  const { data: claims } = await supabase
    .from("claims")
    .select("*, patient:patients(id, first_name, last_name)")
    .eq("clinic_id", clinicId)
    .order("created_at", { ascending: false });

  const { data: reimbursements } = await supabase
    .from("reimbursements")
    .select("amount, claim:claims!inner(clinic_id)")
    .eq("claim.clinic_id", clinicId);

  const claimList = claims ?? [];
  const reimbursementList = reimbursements ?? [];

  const totalClaims = claimList.length;
  const pendingClaims = claimList.filter(
    (c) =>
      c.status === "sent_to_patient" ||
      c.status === "patient_submitted" ||
      c.status === "submitted" ||
      c.status === "processing" ||
      c.status === "insurance_paid" ||
      c.status === "patient_paid"
  ).length;
  const deniedClaims = claimList.filter((c) => c.status === "denied").length;
  const sentToPatient = claimList.filter((c) => c.status === "sent_to_patient").length;
  const awaitingOutcome = claimList.filter((c) => c.status === "patient_submitted").length;
  const totalCharged = claimList.reduce(
    (sum, c) => sum + Number(c.charge_amount),
    0
  );
  const totalReimbursed = reimbursementList.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const reimbursedCharged = claimList
    .filter((c) => c.status === "reimbursed")
    .reduce((sum, c) => sum + Number(c.charge_amount), 0);
  const reimbursementRate =
    reimbursedCharged > 0
      ? Math.round((totalReimbursed / reimbursedCharged) * 100)
      : 0;

  return {
    claims: claimList,
    stats: {
      totalClaims,
      pendingClaims,
      deniedClaims,
      sentToPatient,
      awaitingOutcome,
      totalCharged,
      totalReimbursed,
      reimbursementRate,
    },
  };
}

export interface BenchmarkResult {
  matchingClaims: number;
  medianReimbursement: number;
  reimbursementRate: number;
  medianDaysToReimbursement: number;
}

export async function getNetworkBenchmark(
  cptCode: string,
  payer: string,
  excludeClinicId: string
): Promise<BenchmarkResult | null> {
  const { createServiceClient } = await import("@/lib/supabase/service");
  const supabase = createServiceClient();

  // Find all reimbursed claims with same CPT+payer across network (excluding this clinic)
  const { data: claims } = await supabase
    .from("claims")
    .select("id, charge_amount, created_at, clinic_id")
    .eq("cpt_code", cptCode)
    .ilike("payer", payer)
    .eq("status", "reimbursed")
    .neq("clinic_id", excludeClinicId);

  if (!claims || claims.length < 5) return null;

  const claimIds = claims.map((c) => c.id);

  // Get reimbursements for those claims
  const { data: reimbursements } = await supabase
    .from("reimbursements")
    .select("claim_id, amount, paid_date")
    .in("claim_id", claimIds);

  if (!reimbursements || reimbursements.length === 0) return null;

  // Aggregate by claim
  const claimTotals = new Map<string, { total: number; earliestPaid: string | null }>();
  for (const r of reimbursements) {
    const existing = claimTotals.get(r.claim_id) ?? { total: 0, earliestPaid: null };
    existing.total += Number(r.amount);
    if (r.paid_date && (!existing.earliestPaid || r.paid_date < existing.earliestPaid)) {
      existing.earliestPaid = r.paid_date;
    }
    claimTotals.set(r.claim_id, existing);
  }

  const claimMap = new Map(claims.map((c) => [c.id, c]));
  const totals = Array.from(claimTotals.entries()).map(([claimId, data]) => {
    const claim = claimMap.get(claimId);
    const charge = claim ? Number(claim.charge_amount) : 0;
    const daysToReimburse =
      data.earliestPaid && claim
        ? Math.max(
            0,
            Math.round(
              (new Date(data.earliestPaid).getTime() -
                new Date(claim.created_at).getTime()) /
                (1000 * 60 * 60 * 24)
            )
          )
        : null;
    return { total: data.total, charge, daysToReimburse };
  });

  // Median helper
  const median = (arr: number[]) => {
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  };

  const amounts = totals.map((t) => t.total);
  const rates = totals.filter((t) => t.charge > 0).map((t) => (t.total / t.charge) * 100);
  const days = totals.map((t) => t.daysToReimburse).filter((d): d is number => d !== null);

  return {
    matchingClaims: claims.length,
    medianReimbursement: Math.round(median(amounts) * 100) / 100,
    reimbursementRate: rates.length > 0 ? Math.round(median(rates)) : 0,
    medianDaysToReimbursement: days.length > 0 ? Math.round(median(days)) : 0,
  };
}

/* ── Reimbursement Benchmarks ── */

export interface CptBenchmark {
  cpt_code: string;
  clinic_avg: number;
  clinic_claim_count: number;
  regional_avg: number;
  regional_claim_count: number;
  match_scope: "zip3" | "state" | "national";
  difference_pct: number;
  regional_reimbursement_rate: number | null;
}

export interface BenchmarkData {
  cptBenchmarks: CptBenchmark[];
  regionalReimbursementRate: number | null;
}

export async function getReimbursementBenchmarks(
  clinicId: string,
  clinicState: string | null,
  clinicZip: string | null
): Promise<BenchmarkData | null> {
  // Service client requires SUPABASE_SERVICE_ROLE_KEY — gracefully return null if unavailable
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return null;
  }

  const { createServiceClient } = await import("@/lib/supabase/service");
  const supabase = createServiceClient();

  // 1. Get this clinic's reimbursed claims with reimbursement totals
  const { data: clinicClaims } = await supabase
    .from("claims")
    .select("id, cpt_code, charge_amount")
    .eq("clinic_id", clinicId)
    .eq("status", "reimbursed");

  const empty: BenchmarkData = { cptBenchmarks: [], regionalReimbursementRate: null };

  if (!clinicClaims || clinicClaims.length === 0) return empty;

  const clinicClaimIds = clinicClaims.map((c) => c.id);
  const { data: clinicReimbursements } = await supabase
    .from("reimbursements")
    .select("claim_id, amount")
    .in("claim_id", clinicClaimIds);

  if (!clinicReimbursements || clinicReimbursements.length === 0) return empty;

  // Aggregate clinic reimbursements by claim
  const clinicClaimTotals = new Map<string, number>();
  for (const r of clinicReimbursements) {
    clinicClaimTotals.set(r.claim_id, (clinicClaimTotals.get(r.claim_id) ?? 0) + Number(r.amount));
  }

  // Group by CPT code
  const clinicByCpt = new Map<string, { total: number; count: number }>();
  for (const c of clinicClaims) {
    const reimb = clinicClaimTotals.get(c.id);
    if (reimb == null) continue;
    const existing = clinicByCpt.get(c.cpt_code) ?? { total: 0, count: 0 };
    existing.total += reimb;
    existing.count += 1;
    clinicByCpt.set(c.cpt_code, existing);
  }

  const cptCodes = Array.from(clinicByCpt.keys());
  if (cptCodes.length === 0) return empty;

  // 2. Get network claims (all clinics) for the same CPT codes, with geographic fallback
  const zipPrefix = clinicZip ? clinicZip.slice(0, 3) : null;

  // Fetch reimbursed network claims + all pipeline claims (for per-CPT rate)
  const PIPELINE_STATUSES = [
    "patient_submitted", "submitted", "processing",
    "insurance_paid", "patient_paid", "reimbursed", "denied",
  ];
  const [{ data: networkClaims }, { data: networkPipelineClaims }] = await Promise.all([
    supabase
      .from("claims")
      .select("id, cpt_code, clinic_id, patient:patients(address_state, address_zip)")
      .in("cpt_code", cptCodes)
      .eq("status", "reimbursed")
      .neq("clinic_id", clinicId),
    supabase
      .from("claims")
      .select("id, cpt_code, patient:patients(address_state, address_zip)")
      .in("cpt_code", cptCodes)
      .neq("clinic_id", clinicId)
      .in("status", PIPELINE_STATUSES),
  ]);

  // Fetch network reimbursements in batches (Supabase .in() limit ~300)
  const networkClaimTotals = new Map<string, number>();
  if (networkClaims && networkClaims.length > 0) {
    const networkIds = networkClaims.map((c) => c.id);
    const BATCH_SIZE = 250;
    for (let i = 0; i < networkIds.length; i += BATCH_SIZE) {
      const batch = networkIds.slice(i, i + BATCH_SIZE);
      const { data: batchReimb } = await supabase
        .from("reimbursements")
        .select("claim_id, amount")
        .in("claim_id", batch);
      if (batchReimb) {
        for (const r of batchReimb) {
          networkClaimTotals.set(r.claim_id, (networkClaimTotals.get(r.claim_id) ?? 0) + Number(r.amount));
        }
      }
    }
  }

  // Build benchmarks per CPT code with geographic fallback
  const results: CptBenchmark[] = [];

  for (const cptCode of cptCodes) {
    const clinicData = clinicByCpt.get(cptCode)!;
    const clinicAvg = clinicData.total / clinicData.count;

    // Filter network claims for this CPT and compute geographic tiers
    const cptNetworkClaims = (networkClaims ?? []).filter((c) => c.cpt_code === cptCode);

    // Try ZIP3 → state → national
    let matchedClaims: { id: string }[] = [];
    let matchScope: "zip3" | "state" | "national" = "national";

    if (zipPrefix) {
      const zip3Matches = cptNetworkClaims.filter((c) => {
        const patient = c.patient as unknown as { address_zip: string | null } | null;
        return patient?.address_zip?.startsWith(zipPrefix);
      });
      if (zip3Matches.length >= 5) {
        matchedClaims = zip3Matches;
        matchScope = "zip3";
      }
    }

    if (matchedClaims.length < 5 && clinicState) {
      const stateMatches = cptNetworkClaims.filter((c) => {
        const patient = c.patient as unknown as { address_state: string | null } | null;
        return patient?.address_state?.toLowerCase() === clinicState.toLowerCase();
      });
      if (stateMatches.length >= 5) {
        matchedClaims = stateMatches;
        matchScope = "state";
      }
    }

    if (matchedClaims.length < 5) {
      if (cptNetworkClaims.length >= 5) {
        matchedClaims = cptNetworkClaims;
        matchScope = "national";
      } else {
        continue; // Not enough data
      }
    }

    // Compute regional average
    let regionalTotal = 0;
    let regionalCount = 0;
    for (const c of matchedClaims) {
      const reimb = networkClaimTotals.get(c.id);
      if (reimb != null) {
        regionalTotal += reimb;
        regionalCount += 1;
      }
    }

    if (regionalCount < 5) continue;

    const regionalAvg = regionalTotal / regionalCount;
    const differencePct = regionalAvg > 0
      ? Math.round(((clinicAvg - regionalAvg) / regionalAvg) * 1000) / 10
      : 0;

    // Compute per-CPT regional reimbursement rate using same geographic scope
    const cptPipelineClaims = (networkPipelineClaims ?? []).filter((c) => c.cpt_code === cptCode);
    let pipelineInScope: typeof cptPipelineClaims = [];
    if (matchScope === "zip3" && zipPrefix) {
      pipelineInScope = cptPipelineClaims.filter((c) => {
        const patient = c.patient as unknown as { address_zip: string | null } | null;
        return patient?.address_zip?.startsWith(zipPrefix);
      });
    } else if (matchScope === "state" && clinicState) {
      pipelineInScope = cptPipelineClaims.filter((c) => {
        const patient = c.patient as unknown as { address_state: string | null } | null;
        return patient?.address_state?.toLowerCase() === clinicState.toLowerCase();
      });
    } else {
      pipelineInScope = cptPipelineClaims;
    }

    const reimbursedInScope = matchedClaims.length;
    const regionalReimbRate = pipelineInScope.length >= 5
      ? Math.round((reimbursedInScope / pipelineInScope.length) * 100)
      : null;

    results.push({
      cpt_code: cptCode,
      clinic_avg: Math.round(clinicAvg * 100) / 100,
      clinic_claim_count: clinicData.count,
      regional_avg: Math.round(regionalAvg * 100) / 100,
      regional_claim_count: regionalCount,
      match_scope: matchScope,
      difference_pct: differencePct,
      regional_reimbursement_rate: regionalReimbRate,
    });
  }

  // Sort by clinic claim count descending (most relevant CPTs first)
  results.sort((a, b) => b.clinic_claim_count - a.clinic_claim_count);

  // Regional reimbursement rate: reimbursed / pipeline claims (same CPTs, other clinics)
  const networkReimbursedCount = networkClaims?.length ?? 0;
  const networkPipelineTotal = networkPipelineClaims?.length ?? 0;
  const regionalReimbursementRate =
    networkPipelineTotal >= 10
      ? Math.round((networkReimbursedCount / networkPipelineTotal) * 100)
      : null;

  return { cptBenchmarks: results, regionalReimbursementRate };
}
