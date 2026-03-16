interface AnalyticsClaim {
  id: string;
  cpt_code: string;
  payer: string;
  charge_amount: number;
  date_of_service: string;
  status: string;
  submitted_at: string | null;
  insurance_paid_amount: number | null;
  patient_paid_amount: number | null;
  patient?: {
    first_name: string;
    last_name: string;
  } | null;
}

interface AnalyticsReimbursement {
  claim_id: string;
  amount: number;
}

interface AgingBucket {
  label: string;
  claimCount: number;
  outstandingAmount: number;
}

interface AttentionClaim {
  id: string;
  patientName: string;
  payer: string;
  dateOfService: string;
  submittedAt: string;
  outstandingAmount: number;
  status: string;
}

interface PayerBreakdown {
  payer: string;
  claimCount: number;
  totalCharged: number;
}

export interface CptPerformance {
  cpt_code: string;
  generated: number;
  patientSubmitted: number;
  reimbursed: number;
  avgReimbursement: number;
  reimbursementRate: number;
}

export interface AnalyticsResult {
  kpis: {
    totalClaims: number;
    submittedClaims: number;
    totalReimbursed: number;
    outstandingAmount: number;
    awaitingPatientPayment: number;
    sentToPatient: number;
    awaitingOutcome: number;
    outcomeRate: number;
  };
  funnel: {
    generated: { count: number; billed: number };
    sentToPatient: { count: number; billed: number };
    patientSubmitted: { count: number; billed: number };
    reimbursedCount: number;
    deniedCount: number;
    avgReimbursementPerClaim: number;
    reimbursementRate: number;
  };
  cptPerformance: CptPerformance[];
  aging: AgingBucket[];
  attentionClaims: AttentionClaim[];
  payerBreakdown: PayerBreakdown[];
}

export function computeAnalytics(
  claims: AnalyticsClaim[],
  reimbursements: AnalyticsReimbursement[]
): AnalyticsResult {
  // Build reimbursement totals per claim
  const reimbursedByClaimId = new Map<string, number>();
  let totalReimbursed = 0;

  for (const r of reimbursements) {
    const current = reimbursedByClaimId.get(r.claim_id) ?? 0;
    const amount = Number(r.amount);
    reimbursedByClaimId.set(r.claim_id, current + amount);
    totalReimbursed += amount;
  }

  // Status sets
  const ACTIVE_STATUSES = new Set([
    "sent_to_patient", "patient_submitted",
    "submitted", "processing", "insurance_paid", "patient_paid",
  ]);

  const SENT_OR_BEYOND = new Set([
    "sent_to_patient", "patient_submitted", "submitted", "processing",
    "insurance_paid", "patient_paid", "reimbursed", "denied",
  ]);

  const PATIENT_SUBMITTED_OR_BEYOND = new Set([
    "patient_submitted", "submitted", "processing",
    "insurance_paid", "patient_paid", "reimbursed", "denied",
  ]);

  // KPIs
  const totalClaims = claims.length;
  const submittedClaims = claims.filter((c) => c.status !== "draft").length;

  let outstandingAmount = 0;
  for (const c of claims) {
    if (ACTIVE_STATUSES.has(c.status)) {
      const reimbursed = reimbursedByClaimId.get(c.id) ?? 0;
      outstandingAmount += Math.max(0, Number(c.charge_amount) - reimbursed);
    }
  }

  // Funnel metrics
  let generatedBilled = 0;
  let sentCount = 0, sentBilled = 0;
  let pSubmittedCount = 0, pSubmittedBilled = 0;
  let reimbursedCount = 0, deniedCount = 0;

  for (const c of claims) {
    const amt = Number(c.charge_amount);
    generatedBilled += amt;

    if (SENT_OR_BEYOND.has(c.status)) {
      sentCount++;
      sentBilled += amt;
    }
    if (PATIENT_SUBMITTED_OR_BEYOND.has(c.status)) {
      pSubmittedCount++;
      pSubmittedBilled += amt;
    }
    if (c.status === "reimbursed") reimbursedCount++;
    if (c.status === "denied") deniedCount++;
  }

  // Average reimbursement per reimbursed claim
  const reimbursedClaimIds = new Set(
    claims.filter((c) => c.status === "reimbursed").map((c) => c.id)
  );
  let reimbursedClaimTotal = 0;
  for (const r of reimbursements) {
    if (reimbursedClaimIds.has(r.claim_id)) {
      reimbursedClaimTotal += Number(r.amount);
    }
  }
  const avgReimbursementPerClaim =
    reimbursedCount > 0
      ? Math.round((reimbursedClaimTotal / reimbursedCount) * 100) / 100
      : 0;

  // Reimbursement rate = reimbursed / patient_submitted_or_beyond
  const reimbursementRate =
    pSubmittedCount > 0
      ? Math.round((reimbursedCount / pSubmittedCount) * 100)
      : 0;

  // CPT performance (full funnel per CPT)
  const cptPerfMap = new Map<string, {
    generated: number;
    patientSubmitted: number;
    reimbursed: number;
    reimbursedTotal: number;
  }>();
  for (const c of claims) {
    const existing = cptPerfMap.get(c.cpt_code) ?? {
      generated: 0, patientSubmitted: 0, reimbursed: 0, reimbursedTotal: 0,
    };
    existing.generated++;
    if (PATIENT_SUBMITTED_OR_BEYOND.has(c.status)) existing.patientSubmitted++;
    if (c.status === "reimbursed") {
      existing.reimbursed++;
      existing.reimbursedTotal += reimbursedByClaimId.get(c.id) ?? 0;
    }
    cptPerfMap.set(c.cpt_code, existing);
  }
  const cptPerformance: CptPerformance[] = Array.from(cptPerfMap.entries())
    .map(([cpt_code, d]) => ({
      cpt_code,
      generated: d.generated,
      patientSubmitted: d.patientSubmitted,
      reimbursed: d.reimbursed,
      avgReimbursement:
        d.reimbursed > 0
          ? Math.round((d.reimbursedTotal / d.reimbursed) * 100) / 100
          : 0,
      reimbursementRate:
        d.patientSubmitted > 0
          ? Math.round((d.reimbursed / d.patientSubmitted) * 100)
          : 0,
    }))
    .sort((a, b) => b.generated - a.generated);

  // Aging buckets
  const now = Date.now();
  const buckets: AgingBucket[] = [
    { label: "0\u201330 days", claimCount: 0, outstandingAmount: 0 },
    { label: "31\u201360 days", claimCount: 0, outstandingAmount: 0 },
    { label: "61\u201390 days", claimCount: 0, outstandingAmount: 0 },
    { label: "91+ days", claimCount: 0, outstandingAmount: 0 },
  ];

  for (const c of claims) {
    if (!c.submitted_at) continue;
    if (!ACTIVE_STATUSES.has(c.status)) continue;

    const days = Math.floor(
      (now - new Date(c.submitted_at).getTime()) / 86400000
    );
    const reimbursed = reimbursedByClaimId.get(c.id) ?? 0;
    const outstanding = Math.max(0, Number(c.charge_amount) - reimbursed);

    let bucketIndex: number;
    if (days <= 30) bucketIndex = 0;
    else if (days <= 60) bucketIndex = 1;
    else if (days <= 90) bucketIndex = 2;
    else bucketIndex = 3;

    buckets[bucketIndex].claimCount += 1;
    buckets[bucketIndex].outstandingAmount += outstanding;
  }

  // Claims needing attention
  const thirtyDaysAgo = now - 30 * 86400000;
  const attentionClaims: AttentionClaim[] = [];

  for (const c of claims) {
    if (!ACTIVE_STATUSES.has(c.status)) continue;
    if (!c.submitted_at) continue;

    const submittedTime = new Date(c.submitted_at).getTime();
    if (submittedTime > thirtyDaysAgo) continue;

    const reimbursed = reimbursedByClaimId.get(c.id) ?? 0;
    const outstanding = Math.max(0, Number(c.charge_amount) - reimbursed);
    if (outstanding <= 0) continue;

    const patient = c.patient;
    attentionClaims.push({
      id: c.id,
      patientName: patient
        ? `${patient.first_name} ${patient.last_name}`
        : "Unknown",
      payer: c.payer,
      dateOfService: c.date_of_service,
      submittedAt: c.submitted_at,
      outstandingAmount: outstanding,
      status: c.status,
    });
  }

  attentionClaims.sort(
    (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
  );

  // Payer breakdown
  const payerMap = new Map<string, { count: number; total: number }>();
  for (const c of claims) {
    const existing = payerMap.get(c.payer) ?? { count: 0, total: 0 };
    existing.count += 1;
    existing.total += Number(c.charge_amount);
    payerMap.set(c.payer, existing);
  }

  const payerBreakdown: PayerBreakdown[] = Array.from(payerMap.entries())
    .map(([payer, data]) => ({
      payer,
      claimCount: data.count,
      totalCharged: data.total,
    }))
    .sort((a, b) => b.totalCharged - a.totalCharged);

  // Claims where insurance paid but patient hasn't paid provider yet
  const awaitingPatientPayment = claims.filter(
    (c) =>
      Number(c.insurance_paid_amount ?? 0) > 0 &&
      (c.patient_paid_amount == null || Number(c.patient_paid_amount) === 0)
  ).length;

  // Outcome pipeline metrics
  const sentToPatient = claims.filter((c) => c.status === "sent_to_patient").length;
  const awaitingOutcome = claims.filter((c) => c.status === "patient_submitted").length;

  const NETWORK_STATUSES = new Set(["sent_to_patient", "patient_submitted", "reimbursed", "denied"]);
  const TERMINAL_STATUSES = new Set(["reimbursed", "denied"]);
  const networkFlowClaims = claims.filter((c) => NETWORK_STATUSES.has(c.status)).length;
  const terminalClaims = claims.filter((c) => TERMINAL_STATUSES.has(c.status)).length;
  const outcomeRate = networkFlowClaims > 0
    ? Math.round((terminalClaims / networkFlowClaims) * 100)
    : 0;

  return {
    kpis: {
      totalClaims, submittedClaims, totalReimbursed, outstandingAmount,
      awaitingPatientPayment, sentToPatient, awaitingOutcome, outcomeRate,
    },
    funnel: {
      generated: { count: totalClaims, billed: generatedBilled },
      sentToPatient: { count: sentCount, billed: sentBilled },
      patientSubmitted: { count: pSubmittedCount, billed: pSubmittedBilled },
      reimbursedCount,
      deniedCount,
      avgReimbursementPerClaim,
      reimbursementRate,
    },
    cptPerformance,
    aging: buckets,
    attentionClaims,
    payerBreakdown,
  };
}
