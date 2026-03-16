import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Plus, FileText, CheckCircle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { getProfile, getFilteredClaims, getPayers } from "@/lib/queries";
import { evaluateReadiness } from "@/lib/claim-readiness";
import { ClaimsFilterBar } from "./claims-filter-bar";
import { PaginationControls } from "./pagination-controls";

export default async function ClaimsPage({
  searchParams,
}: {
  searchParams: Promise<{
    created?: string;
    q?: string;
    status?: string;
    payer?: string;
    dos_from?: string;
    dos_to?: string;
    sort?: string;
    outstanding?: string;
    page?: string;
  }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const params = await searchParams;

  const PAGE_SIZE = 25;
  const page = Math.max(1, parseInt(params.page ?? "1", 10) || 1);

  const [{ claims, totalCount }, payers] = await Promise.all([
    getFilteredClaims(
      profile.clinic_id,
      {
        q: params.q,
        status: params.status,
        payer: params.payer,
        dosFrom: params.dos_from,
        dosTo: params.dos_to,
        sort: params.sort,
        outstanding: params.outstanding === "true",
      },
      page,
      PAGE_SIZE
    ),
    getPayers(profile.clinic_id),
  ]);

  const rangeStart = (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, totalCount);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Claims"
        description="Submit and track insurance claims on behalf of your patients."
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

      {params.created === "true" && (
        <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          <CheckCircle className="h-4 w-4" />
          Claim created successfully.
        </div>
      )}

      <Suspense>
        <ClaimsFilterBar
          payers={payers.map((p) => ({ id: p.id, name: p.name }))}
        />
      </Suspense>

      {claims.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-6 py-16 text-center">
          <FileText className="mx-auto h-8 w-8 text-muted" />
          <p className="mt-2 text-sm font-medium text-foreground">
            No claims found
          </p>
          <p className="mt-1 text-sm text-muted">
            {params.q || params.status || params.payer || params.dos_from || params.dos_to || params.outstanding
              ? "Try adjusting your filters."
              : "Create your first claim to start getting your patients reimbursed."}
          </p>
          {!params.q && !params.status && !params.payer && (
            <Link
              href="/claims/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600"
            >
              <Plus className="h-4 w-4" />
              New Claim
            </Link>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface">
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
                    CPT Code
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Diagnosis
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Date of Service
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {claims.map((claim) => {
                  const patient = claim.patient as {
                    first_name: string;
                    last_name: string;
                    insurance_member_id: string | null;
                    consent_signed: boolean;
                  } | null;
                  const isDraft = claim.status === "draft";
                  const readiness = isDraft
                    ? evaluateReadiness(claim, patient)
                    : null;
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
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-muted font-mono">
                        {claim.diagnosis_code}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-foreground">
                        ${Number(claim.charge_amount).toFixed(2)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                        {new Date(claim.date_of_service).toLocaleDateString(
                          "en-US"
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={claim.status} />
                          {readiness && (
                            <span
                              className={`h-2 w-2 rounded-full ${
                                readiness.ready ? "bg-green-500" : "bg-yellow-400"
                              }`}
                              title={
                                readiness.ready
                                  ? "Ready to submit"
                                  : `${readiness.checks.filter((c) => !c.met).length} item(s) missing`
                              }
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border px-6 py-3 space-y-3">
            <p className="text-xs text-muted">
              Showing {rangeStart}–{rangeEnd} of {totalCount} claim{totalCount !== 1 ? "s" : ""}
            </p>
            <Suspense>
              <PaginationControls totalCount={totalCount} pageSize={PAGE_SIZE} />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
}
