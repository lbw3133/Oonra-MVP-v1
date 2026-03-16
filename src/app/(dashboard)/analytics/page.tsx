import { redirect } from "next/navigation";
import Link from "next/link";
import {
  FileText, Send, DollarSign, AlertCircle, Clock,
  ArrowRightLeft, ShieldAlert, BarChart3, TrendingUp,
  TrendingDown, Minus, CheckCircle2, XCircle, Eye,
  MousePointerClick, Activity, Globe,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import {
  getProfile, getClaims, getAllReimbursements,
  getPendingAppeals, getReimbursementBenchmarks,
} from "@/lib/queries";
import type { CptBenchmark } from "@/lib/queries";
import { computeAnalytics } from "@/lib/analytics";
import { getWidgetStats } from "@/app/(dashboard)/settings/widget/actions";
import type { WidgetStats } from "@/app/(dashboard)/settings/widget/actions";
import type { ClaimStatus } from "@/lib/types";

function fmt(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function AnalyticsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  // Core data — always fetched, page depends on this
  const [claims, reimbursements, pendingAppeals] = await Promise.all([
    getClaims(profile.clinic_id),
    getAllReimbursements(profile.clinic_id),
    getPendingAppeals(profile.clinic_id),
  ]);

  const { kpis, funnel, cptPerformance, aging, attentionClaims, payerBreakdown } =
    computeAnalytics(claims, reimbursements);

  // Optional: benchmarks (returns null when service client unavailable)
  const benchmarkData = await getReimbursementBenchmarks(
    profile.clinic_id,
    profile.clinic_address_state,
    profile.clinic_address_zip
  );

  // Optional: widget stats (degrades gracefully)
  let widgetStats: WidgetStats | null = null;
  try {
    widgetStats = await getWidgetStats(profile.clinic_id);
  } catch {
    // Widget stats are non-critical — silently degrade
  }

  return (
    <div className="space-y-10">
      <PageHeader
        title="Analytics"
        description="Insights into your clinic's reimbursement performance."
      />

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* SECTION A: YOUR PRACTICE                                      */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Your Practice
          </h2>
          <p className="text-sm text-muted mt-0.5">
            Your clinic&apos;s reimbursement pipeline and outcomes.
          </p>
        </div>

        {/* Funnel cards */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard
            label="Claims Generated"
            value={funnel.generated.count.toString()}
            icon={<FileText className="h-5 w-5" />}
            detail={`$${fmt(funnel.generated.billed)} billed`}
          />
          <StatCard
            label="Sent to Patients"
            value={funnel.sentToPatient.count.toString()}
            icon={<Send className="h-5 w-5" />}
            detail={`$${fmt(funnel.sentToPatient.billed)} billed`}
          />
          <StatCard
            label="Patient Submitted"
            value={funnel.patientSubmitted.count.toString()}
            icon={<ArrowRightLeft className="h-5 w-5" />}
            detail={`$${fmt(funnel.patientSubmitted.billed)} billed`}
          />
          <StatCard
            label="Reimbursed"
            value={funnel.reimbursedCount.toString()}
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
          <StatCard
            label="Denied"
            value={funnel.deniedCount.toString()}
            icon={<XCircle className="h-5 w-5" />}
          />
        </div>

        {/* Pipeline Funnel */}
        {funnel.generated.count > 0 && (() => {
          const stages = [
            { label: "Claims Created", count: funnel.generated.count, billed: funnel.generated.billed },
            { label: "Sent to Patient", count: funnel.sentToPatient.count, billed: funnel.sentToPatient.billed },
            { label: "Patient Submitted", count: funnel.patientSubmitted.count, billed: funnel.patientSubmitted.billed },
            { label: "Reimbursed", count: funnel.reimbursedCount, billed: null as number | null },
          ];

          // Stage-to-stage conversion rates and drop-off detection
          const dropoffDescriptions: Record<string, string> = {
            "Sent to Patient": "Sending claims to patients",
            "Patient Submitted": "Patient claim submission",
            "Reimbursed": "Claim reimbursement",
          };
          const conversions: { to: string; rate: number; dropoff: number; description: string }[] = [];
          for (let i = 1; i < stages.length; i++) {
            const prev = stages[i - 1].count;
            const rate = prev > 0 ? Math.round((stages[i].count / prev) * 100) : 0;
            conversions.push({
              to: stages[i].label,
              rate,
              dropoff: prev > 0 ? 1 - stages[i].count / prev : 0,
              description: dropoffDescriptions[stages[i].label] ?? stages[i].label,
            });
          }
          // Prioritize operational bottlenecks (Created→Sent, Sent→Submitted)
          // over outcome lag (Submitted→Reimbursed)
          const operational = conversions.filter((c) => c.to !== "Reimbursed");
          const operationalBottleneck = operational.length > 0
            ? operational.reduce((max, c) => c.dropoff > max.dropoff ? c : max, operational[0])
            : null;
          const bottleneck =
            operationalBottleneck && operationalBottleneck.dropoff > 0
              ? operationalBottleneck
              : conversions.length > 0
                ? conversions.reduce((max, c) => c.dropoff > max.dropoff ? c : max, conversions[0])
                : null;

          // Bar colors: Sent → beige, Submitted → darker accent, Reimbursed → green
          const barColors: Record<string, { bg: string; text: string }> = {
            "Sent to Patient": { bg: "bg-orange-100", text: "text-orange-700" },
            "Patient Submitted": { bg: "bg-orange-200", text: "text-orange-700" },
            "Reimbursed": { bg: "bg-green-100", text: "text-green-700" },
          };

          // Readable previous-stage labels for conversion context
          const prevLabels: Record<string, string> = {
            "Sent to Patient": "claims created",
            "Patient Submitted": "claims sent to patients",
            "Reimbursed": "submitted claims",
          };

          return (
            <div className="rounded-xl border border-border bg-surface p-6">
              <h3 className="text-sm font-semibold text-foreground mb-1">
                Pipeline Funnel
              </h3>
              <p className="text-xs text-muted mb-5">
                How claims progress from creation to reimbursement.
              </p>
              <div className="space-y-4">
                {/* Claims Created — header only, no bar */}
                <div>
                  <span className="text-sm font-medium text-foreground">
                    {stages[0].label}
                  </span>
                  <span className="text-xs text-muted ml-2">
                    {stages[0].count} claim{stages[0].count !== 1 ? "s" : ""}
                    {stages[0].billed !== null && ` · $${fmt(stages[0].billed)} billed`}
                  </span>
                </div>

                {/* Conversion stages — each with a bar */}
                {stages.slice(1).map((stage, idx) => {
                  const conv = conversions[idx];
                  const colors = barColors[stage.label] ?? { bg: "bg-orange-100", text: "text-orange-700" };
                  const widthPct = Math.max(2, conv.rate);

                  return (
                    <div key={stage.label}>
                      <div className="mb-1">
                        <span className="text-sm font-medium text-foreground">
                          {stage.label}
                        </span>
                        <span className="text-xs text-muted ml-2">
                          {stage.count} claim{stage.count !== 1 ? "s" : ""}
                          {stage.billed !== null && ` · $${fmt(stage.billed)} billed`}
                        </span>
                      </div>
                      <p className="text-xs text-muted mb-1">
                        {conv.rate}% of {prevLabels[stage.label] ?? stages[idx].label}
                      </p>
                      <div className="relative">
                        <div className="h-6 rounded bg-gray-100 w-full">
                          {conv.rate > 0 && (
                            <div
                              className={`h-6 rounded ${colors.bg} flex items-center px-2`}
                              style={{ width: `${widthPct}%` }}
                            >
                              <span className={`text-xs font-semibold ${colors.text}`}>
                                {conv.rate}%
                              </span>
                            </div>
                          )}
                        </div>
                        {conv.rate === 0 && (
                          <span className="text-xs text-muted mt-0.5 block">
                            0%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {bottleneck && bottleneck.dropoff > 0 && (
                <p className="text-sm text-muted mt-4">
                  Largest drop-off: {bottleneck.description}
                </p>
              )}
              {funnel.deniedCount > 0 && (
                <p className="text-xs text-muted mt-3">
                  + {funnel.deniedCount} denied claim{funnel.deniedCount !== 1 ? "s" : ""}
                </p>
              )}
            </div>
          );
        })()}

        {/* Outcome cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Avg Reimbursement"
            value={`$${fmt(funnel.avgReimbursementPerClaim)}`}
            icon={<DollarSign className="h-5 w-5" />}
            detail="Per reimbursed claim"
          />
          <StatCard
            label="Reimbursement Rate"
            value={`${funnel.reimbursementRate}%`}
            icon={<TrendingUp className="h-5 w-5" />}
            detail="Reimbursed / patient submitted"
          />
          <StatCard
            label="Active Pipeline"
            value={`$${fmt(kpis.outstandingAmount)}`}
            icon={<Clock className="h-5 w-5" />}
            detail="Billed amount in claims awaiting outcome"
          />
          {pendingAppeals.length > 0 && (
            <StatCard
              label="Pending Appeals"
              value={pendingAppeals.length.toString()}
              icon={<ShieldAlert className="h-5 w-5" />}
              detail="Denied, no appeal submitted"
            />
          )}
        </div>

        {/* CPT Performance */}
        {cptPerformance.length > 0 && (() => {
          // Build benchmark lookup by CPT code (empty map if benchmarks unavailable)
          const benchmarkByCpt = new Map<string, CptBenchmark>();
          if (benchmarkData) {
            for (const b of benchmarkData.cptBenchmarks) {
              benchmarkByCpt.set(b.cpt_code, b);
            }
          }
          const hasRegional = benchmarkByCpt.size > 0;

          return (
            <div className="rounded-xl border border-border bg-surface p-6">
              <h3 className="text-sm font-semibold text-foreground mb-1">
                CPT Performance
              </h3>
              <p className="text-xs text-muted mb-4">
                Which procedure codes tend to get reimbursed, and how well?
                {benchmarkData && !hasRegional && " Regional comparison will appear once network data is available."}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="pb-2 text-left text-xs font-medium text-muted">
                        CPT
                      </th>
                      <th className="pb-2 text-right text-xs font-medium text-muted">
                        Generated
                      </th>
                      <th className="pb-2 text-right text-xs font-medium text-muted">
                        Submitted
                      </th>
                      <th className="pb-2 text-right text-xs font-medium text-muted">
                        Reimbursed
                      </th>
                      <th className="pb-2 text-right text-xs font-medium text-muted">
                        Avg Reimbursed
                      </th>
                      {hasRegional && (
                        <>
                          <th className="pb-2 text-right text-xs font-medium text-muted">
                            Regional Avg
                          </th>
                          <th className="pb-2 text-right text-xs font-medium text-muted">
                            Difference
                          </th>
                        </>
                      )}
                      <th className="pb-2 text-right text-xs font-medium text-muted">
                        Rate
                      </th>
                      {hasRegional && (
                        <th className="pb-2 text-right text-xs font-medium text-muted">
                          Regional Rate
                        </th>
                      )}
                      {hasRegional && (
                        <th className="pb-2 text-left text-xs font-medium text-muted">
                          Scope
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {cptPerformance.map((cpt) => {
                      const bench = benchmarkByCpt.get(cpt.cpt_code);
                      const diffColor = bench
                        ? bench.difference_pct > 0
                          ? "text-green-600"
                          : bench.difference_pct < 0
                          ? "text-red-600"
                          : "text-muted"
                        : "";
                      const scopeLabel = bench
                        ? bench.match_scope === "zip3"
                          ? "Local area"
                          : bench.match_scope === "state"
                          ? "Statewide"
                          : "National"
                        : null;

                      return (
                        <tr
                          key={cpt.cpt_code}
                          className="border-b border-border last:border-0"
                        >
                          <td className="py-3 text-sm font-medium text-foreground">
                            {cpt.cpt_code}
                          </td>
                          <td className="py-3 text-sm text-right text-foreground">
                            {cpt.generated}
                          </td>
                          <td className="py-3 text-sm text-right text-foreground">
                            {cpt.patientSubmitted}
                          </td>
                          <td className="py-3 text-sm text-right text-foreground">
                            {cpt.reimbursed}
                          </td>
                          <td className="py-3 text-sm text-right text-foreground">
                            {cpt.reimbursed > 0 ? `$${fmt(cpt.avgReimbursement)}` : "\u2014"}
                          </td>
                          {hasRegional && (
                            <>
                              <td className="py-3 text-sm text-right text-foreground">
                                {bench ? `$${fmt(bench.regional_avg)}` : "\u2014"}
                              </td>
                              <td className={`py-3 text-sm text-right font-medium ${diffColor}`}>
                                {bench
                                  ? `${bench.difference_pct > 0 ? "+" : ""}${bench.difference_pct}%`
                                  : "\u2014"}
                              </td>
                            </>
                          )}
                          <td className="py-3 text-sm text-right text-foreground">
                            {cpt.patientSubmitted > 0 ? `${cpt.reimbursementRate}%` : "\u2014"}
                          </td>
                          {hasRegional && (
                            <td className="py-3 text-sm text-right text-foreground">
                              {bench?.regional_reimbursement_rate != null
                                ? `${bench.regional_reimbursement_rate}%`
                                : "\u2014"}
                            </td>
                          )}
                          {hasRegional && (
                            <td className="py-3 text-sm text-left">
                              {scopeLabel ? (
                                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-muted">
                                  {scopeLabel}
                                </span>
                              ) : (
                                <span className="text-xs text-muted">\u2014</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {/* Claim Aging */}
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-muted" />
            <h3 className="text-sm font-semibold text-foreground">
              Claim Aging
            </h3>
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-2 text-left text-xs font-medium text-muted">
                  Bucket
                </th>
                <th className="pb-2 text-right text-xs font-medium text-muted">
                  Claims
                </th>
                <th className="pb-2 text-right text-xs font-medium text-muted">
                  In-Process
                </th>
              </tr>
            </thead>
            <tbody>
              {aging.map((bucket, i) => (
                <tr
                  key={bucket.label}
                  className="border-b border-border last:border-0"
                >
                  <td
                    className={`py-3 text-sm ${
                      i === 3 && bucket.claimCount > 0
                        ? "font-semibold text-red-600"
                        : "text-foreground"
                    }`}
                  >
                    {bucket.label}
                  </td>
                  <td
                    className={`py-3 text-sm text-right ${
                      i === 3 && bucket.claimCount > 0
                        ? "font-semibold text-red-600"
                        : "text-foreground"
                    }`}
                  >
                    {bucket.claimCount}
                  </td>
                  <td
                    className={`py-3 text-sm text-right ${
                      i === 3 && bucket.claimCount > 0
                        ? "font-semibold text-red-600"
                        : "text-foreground"
                    }`}
                  >
                    ${fmt(bucket.outstandingAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Needs Attention */}
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="h-4 w-4 text-muted" />
            <h3 className="text-sm font-semibold text-foreground">
              Needs Attention
            </h3>
            {attentionClaims.length > 0 && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                {attentionClaims.length}
              </span>
            )}
          </div>
          {attentionClaims.length === 0 ? (
            <p className="text-sm text-muted">All claims are on track.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-2 text-left text-xs font-medium text-muted">
                      Patient
                    </th>
                    <th className="pb-2 text-left text-xs font-medium text-muted">
                      Payer
                    </th>
                    <th className="pb-2 text-left text-xs font-medium text-muted">
                      DOS
                    </th>
                    <th className="pb-2 text-left text-xs font-medium text-muted">
                      Submitted
                    </th>
                    <th className="pb-2 text-right text-xs font-medium text-muted">
                      Remaining
                    </th>
                    <th className="pb-2 text-left text-xs font-medium text-muted">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {attentionClaims.map((claim) => (
                    <tr
                      key={claim.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="py-3 text-sm text-foreground">
                        <Link
                          href={`/claims/${claim.id}`}
                          className="font-medium text-orange-600 hover:text-orange-700"
                        >
                          {claim.patientName}
                        </Link>
                      </td>
                      <td className="py-3 text-sm text-foreground">
                        {claim.payer}
                      </td>
                      <td className="py-3 text-sm text-foreground">
                        {new Date(claim.dateOfService).toLocaleDateString("en-US")}
                      </td>
                      <td className="py-3 text-sm text-foreground">
                        {new Date(claim.submittedAt).toLocaleDateString("en-US")}
                      </td>
                      <td className="py-3 text-sm text-right font-medium text-foreground">
                        ${fmt(claim.outstandingAmount)}
                      </td>
                      <td className="py-3">
                        <StatusBadge status={claim.status as ClaimStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Claims by Payer */}
        <div className="rounded-xl border border-border bg-surface p-6">
          <h3 className="text-sm font-semibold text-foreground mb-4">
            Claims by Payer
          </h3>
          {payerBreakdown.length === 0 ? (
            <p className="text-sm text-muted">No claims yet.</p>
          ) : (
            <div className="space-y-4">
              {payerBreakdown.map((entry) => (
                <div
                  key={entry.payer}
                  className="flex items-center justify-between border-b border-border pb-3 last:border-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {entry.payer}
                    </p>
                    <p className="text-xs text-muted">
                      {entry.claimCount} claim
                      {entry.claimCount !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    ${fmt(entry.totalCharged)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* SECTION B: YOUR REGION                                        */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Your Region
          </h2>
          <p className="text-sm text-muted mt-0.5">
            How your reimbursements compare to regional peers.
          </p>
        </div>

        {benchmarkData === null ? (
          <div className="rounded-xl border border-border bg-surface p-6">
            <p className="text-sm text-muted">
              Regional benchmarks unavailable right now.
            </p>
          </div>
        ) : (
          <>
            {/* Rate comparison */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <StatCard
                label="Your Reimbursement Rate"
                value={`${funnel.reimbursementRate}%`}
                icon={<BarChart3 className="h-5 w-5" />}
                detail="Reimbursed / patient submitted"
              />
              {benchmarkData.regionalReimbursementRate !== null ? (
                <StatCard
                  label="Regional Reimbursement Rate"
                  value={`${benchmarkData.regionalReimbursementRate}%`}
                  icon={<Globe className="h-5 w-5" />}
                  detail="Same CPT codes, other clinics"
                />
              ) : (
                <div className="rounded-xl border border-border bg-surface p-6">
                  <p className="text-sm font-medium text-muted">
                    Regional Reimbursement Rate
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    Not enough network data yet.
                  </p>
                </div>
              )}
            </div>

            {/* Per-CPT benchmarks */}
            {benchmarkData.cptBenchmarks.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-6">
                <p className="text-sm text-muted">
                  Not enough data yet. Benchmarks appear once you have reimbursed
                  claims and comparable data exists in the network.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {benchmarkData.cptBenchmarks.map((b) => {
                  const isPositive = b.difference_pct > 0;
                  const isNeutral = b.difference_pct === 0;
                  const DiffIcon = isNeutral
                    ? Minus
                    : isPositive
                    ? TrendingUp
                    : TrendingDown;
                  const diffColor = isNeutral
                    ? "text-muted"
                    : isPositive
                    ? "text-green-600"
                    : "text-red-600";
                  const diffBg = isNeutral
                    ? "bg-gray-50"
                    : isPositive
                    ? "bg-green-50"
                    : "bg-red-50";
                  const scopeLabel =
                    b.match_scope === "zip3"
                      ? "Local area"
                      : b.match_scope === "state"
                      ? "Statewide"
                      : "National";

                  return (
                    <div
                      key={b.cpt_code}
                      className="rounded-lg border border-border p-4"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-semibold text-foreground">
                          CPT {b.cpt_code}
                        </p>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-muted">
                          {scopeLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <p className="text-xs text-muted mb-0.5">
                            {scopeLabel} Avg
                          </p>
                          <p className="text-lg font-semibold text-foreground">
                            ${fmt(b.regional_avg)}
                          </p>
                          <p className="text-xs text-muted">
                            {b.regional_claim_count} claims
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted mb-0.5">
                            Your Clinic
                          </p>
                          <p className="text-lg font-semibold text-foreground">
                            ${fmt(b.clinic_avg)}
                          </p>
                          <p className="text-xs text-muted">
                            {b.clinic_claim_count} claims
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted mb-0.5">
                            Difference
                          </p>
                          <div
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 ${diffBg}`}
                          >
                            <DiffIcon
                              className={`h-3.5 w-3.5 ${diffColor}`}
                            />
                            <p
                              className={`text-lg font-semibold ${diffColor}`}
                            >
                              {isPositive ? "+" : ""}
                              {b.difference_pct}%
                            </p>
                          </div>
                        </div>
                      </div>
                      {Math.abs(b.difference_pct) >= 5 && (
                        <p className={`mt-3 text-xs ${diffColor}`}>
                          Your clinic receives {Math.abs(b.difference_pct)}%{" "}
                          {isPositive ? "more" : "less"} reimbursement than the{" "}
                          {scopeLabel.toLowerCase()} average for this code.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* SECTION C: YOUR ENGAGEMENT                                    */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Your Engagement
          </h2>
          <p className="text-sm text-muted mt-0.5">
            Patient engagement with the estimate widget and claim funnel.
          </p>
        </div>

        {/* Widget stats */}
        {widgetStats === null ? (
          <div className="rounded-xl border border-border bg-surface p-6">
            <p className="text-sm text-muted">
              Widget engagement data unavailable right now.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard
              label="Widget Views"
              value={widgetStats.views.toString()}
              icon={<Eye className="h-5 w-5" />}
              detail="Last 30 days"
            />
            <StatCard
              label="Estimates Generated"
              value={widgetStats.estimates.toString()}
              icon={<Activity className="h-5 w-5" />}
              detail="Last 30 days"
            />
            <StatCard
              label="CTA Clicks"
              value={widgetStats.ctaClicks.toString()}
              icon={<MousePointerClick className="h-5 w-5" />}
              detail="Last 30 days"
            />
            <StatCard
              label="Widget Conversion"
              value={`${widgetStats.conversionRate}%`}
              icon={<TrendingUp className="h-5 w-5" />}
              detail="CTA clicks / estimates"
            />
          </div>
        )}

        {/* Outcome completion rate — always available from core data */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Outcome Completion Rate"
            value={`${kpis.outcomeRate}%`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            detail="Claims reaching reimbursed or denied"
          />
          {kpis.sentToPatient > 0 && (
            <StatCard
              label="Awaiting Patient Submission"
              value={kpis.sentToPatient.toString()}
              icon={<Send className="h-5 w-5" />}
              detail="Sent but not yet submitted"
            />
          )}
          {kpis.awaitingOutcome > 0 && (
            <StatCard
              label="Awaiting Outcome"
              value={kpis.awaitingOutcome.toString()}
              icon={<Clock className="h-5 w-5" />}
              detail="Patient submitted, pending result"
            />
          )}
        </div>
      </section>
    </div>
  );
}
