import Link from "next/link";
import { redirect } from "next/navigation";
import {
  FileText,
  DollarSign,
  Clock,
  XCircle,
  TrendingUp,
  Plus,
  AlertTriangle,
  Send,
  ArrowRightLeft,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { getProfile, getClaimsWithStats, getDueFollowups, getOnboardingStatus } from "@/lib/queries";
import { GetStartedCard } from "./get-started-card";

export default async function DashboardPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const showOnboarding = !profile.onboarding_completed_at;

  const [{ claims, stats }, dueFollowups, onboardingStatus] = await Promise.all([
    getClaimsWithStats(profile.clinic_id),
    getDueFollowups(profile.clinic_id),
    showOnboarding
      ? getOnboardingStatus(profile.clinic_id)
      : Promise.resolve(null),
  ]);
  const recentClaims = claims.slice(0, 5);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Send reimbursement claims to patients and track outcomes."
        action={
          <Link
            href="/claims/new"
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            New Claim
          </Link>
        }
      />

      {showOnboarding && onboardingStatus && (
        <GetStartedCard
          hasPayers={onboardingStatus.hasPayers}
          hasPatients={onboardingStatus.hasPatients}
          hasClaims={onboardingStatus.hasClaims}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total Claims"
          value={stats.totalClaims.toString()}
          icon={<FileText className="h-5 w-5" />}
          detail="All time"
        />
        <StatCard
          label="Sent to Patient"
          value={stats.sentToPatient.toString()}
          icon={<Send className="h-5 w-5" />}
          detail="Awaiting patient submission"
        />
        <StatCard
          label="Pending"
          value={stats.pendingClaims.toString()}
          icon={<Clock className="h-5 w-5" />}
          detail="Active claims"
        />
        <StatCard
          label="Total Reimbursed"
          value={`$${stats.totalReimbursed.toLocaleString("en-US", { minimumFractionDigits: 2 })}`}
          icon={<DollarSign className="h-5 w-5" />}
          detail={`${stats.reimbursementRate}% reimbursement rate`}
        />
        <StatCard
          label="Denied"
          value={stats.deniedClaims.toString()}
          icon={<XCircle className="h-5 w-5" />}
          detail="Requires follow-up"
        />
      </div>
      {stats.awaitingOutcome > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard
            label="Awaiting Outcome"
            value={stats.awaitingOutcome.toString()}
            icon={<ArrowRightLeft className="h-5 w-5" />}
            detail="Patient submitted, pending result"
          />
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-semibold text-foreground">
              Recent Claims
            </h2>
          </div>
          <Link
            href="/claims"
            className="text-sm font-medium text-orange-600 hover:text-orange-700"
          >
            View all
          </Link>
        </div>
        {recentClaims.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <FileText className="mx-auto h-8 w-8 text-muted" />
            <p className="mt-2 text-sm font-medium text-foreground">
              No claims yet
            </p>
            <p className="mt-1 text-sm text-muted">
              Create your first claim to get started.
            </p>
            <Link
              href="/claims/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600"
            >
              <Plus className="h-4 w-4" />
              New Claim
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Patient
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Payer
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    CPT
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentClaims.map((claim) => {
                  const patient = claim.patient as {
                    first_name: string;
                    last_name: string;
                  } | null;
                  return (
                    <tr
                      key={claim.id}
                      className="hover:bg-orange-50/50 transition-colors"
                    >
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                        <Link
                          href={`/claims/${claim.id}`}
                          className="text-foreground hover:text-orange-600 transition-colors"
                        >
                          {patient?.first_name} {patient?.last_name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                        {claim.payer}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-muted font-mono">
                        {claim.cpt_code}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-foreground">
                        ${Number(claim.charge_amount).toFixed(2)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <StatusBadge status={claim.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {dueFollowups.length > 0 && (
        <div className="rounded-xl border border-border bg-surface">
          <div className="flex items-center gap-2 border-b border-border px-6 py-4">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-foreground">
              Follow-Ups Due
            </h2>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
              {dueFollowups.length}
            </span>
          </div>
          <div className="divide-y divide-border">
            {dueFollowups.map((f) => {
              const claim = f.claim as {
                id: string;
                payer: string;
                patient: {
                  first_name: string;
                  last_name: string;
                } | null;
              };
              const today = new Date().toISOString().split("T")[0];
              const isOverdue = f.due_date && f.due_date < today;

              return (
                <div key={f.id} className="px-6 py-3 flex items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">{f.note}</p>
                    <p className="text-xs text-muted mt-0.5">
                      <Link
                        href={`/claims/${claim.id}`}
                        className="text-orange-600 hover:text-orange-700"
                      >
                        {claim.patient?.first_name} {claim.patient?.last_name}
                      </Link>
                      {" · "}
                      {claim.payer}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-medium ${
                      isOverdue ? "text-red-600" : "text-amber-600"
                    }`}
                  >
                    {isOverdue ? "Overdue" : "Due today"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
