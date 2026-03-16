import { redirect } from "next/navigation";
import Link from "next/link";
import { DollarSign } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getProfile, getAllReimbursements, getAllPatientReimbursements, getPayers } from "@/lib/queries";
import { ReimbursementsFilter } from "./reimbursements-filter";

interface UnifiedReimbursement {
  id: string;
  claimId: string;
  amount: number;
  date: string | null;
  eobReference: string | null;
  source: "provider" | "patient";
  patientName: string;
  payer: string;
  chargeAmount: number;
}

export default async function ReimbursementsPage({
  searchParams,
}: {
  searchParams: Promise<{ payer?: string; from?: string; to?: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const params = await searchParams;

  const [providerReimb, patientReimb, payers] = await Promise.all([
    getAllReimbursements(profile.clinic_id),
    getAllPatientReimbursements(profile.clinic_id),
    getPayers(profile.clinic_id),
  ]);

  // Normalize into unified format
  const unified: UnifiedReimbursement[] = [];

  for (const r of providerReimb) {
    const claimRaw = r.claim as unknown as {
      id: string;
      payer: string;
      charge_amount: number;
      patient:
        | { first_name: string; last_name: string }[]
        | { first_name: string; last_name: string }
        | null;
    } | null;

    const patient = claimRaw?.patient
      ? Array.isArray(claimRaw.patient)
        ? claimRaw.patient[0] ?? null
        : claimRaw.patient
      : null;

    unified.push({
      id: r.id,
      claimId: claimRaw?.id ?? "",
      amount: Number(r.amount),
      date: r.paid_date,
      eobReference: r.eob_reference,
      source: "provider",
      patientName: patient
        ? `${patient.first_name} ${patient.last_name}`
        : "Unknown",
      payer: claimRaw?.payer ?? "Unknown",
      chargeAmount: Number(claimRaw?.charge_amount ?? 0),
    });
  }

  for (const r of patientReimb) {
    const claimRaw = r.claim as unknown as {
      id: string;
      payer: string;
      charge_amount: number;
      patient:
        | { first_name: string; last_name: string }[]
        | { first_name: string; last_name: string }
        | null;
    } | null;

    const patient = claimRaw?.patient
      ? Array.isArray(claimRaw.patient)
        ? claimRaw.patient[0] ?? null
        : claimRaw.patient
      : null;

    unified.push({
      id: r.id,
      claimId: claimRaw?.id ?? "",
      amount: Number(r.amount),
      date: r.received_date,
      eobReference: r.eob_reference,
      source: "patient",
      patientName: patient
        ? `${patient.first_name} ${patient.last_name}`
        : "Unknown",
      payer: claimRaw?.payer ?? "Unknown",
      chargeAmount: Number(claimRaw?.charge_amount ?? 0),
    });
  }

  // Apply filters
  let filtered = unified;

  if (params.payer) {
    filtered = filtered.filter((r) => r.payer === params.payer);
  }
  if (params.from) {
    filtered = filtered.filter(
      (r) => r.date && r.date >= params.from!
    );
  }
  if (params.to) {
    filtered = filtered.filter(
      (r) => r.date && r.date <= params.to!
    );
  }

  // Sort by date descending
  filtered.sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return b.date.localeCompare(a.date);
  });

  const totalReimbursed = filtered.reduce((sum, r) => sum + r.amount, 0);
  const avgReimbursement =
    filtered.length > 0 ? totalReimbursed / filtered.length : 0;

  const payerNames = payers.map((p) => p.name);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Reimbursements"
        description="Track insurance reimbursements across all claims."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-6">
          <p className="text-sm font-medium text-muted">Total Reimbursed</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            ${totalReimbursed.toLocaleString("en-US", {
              minimumFractionDigits: 2,
            })}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-6">
          <p className="text-sm font-medium text-muted">Payments</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            {filtered.length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-6">
          <p className="text-sm font-medium text-muted">Avg. Payment</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            ${avgReimbursement.toLocaleString("en-US", {
              minimumFractionDigits: 2,
            })}
          </p>
        </div>
      </div>

      <ReimbursementsFilter
        payers={payerNames}
        currentPayer={params.payer ?? ""}
        currentFrom={params.from ?? ""}
        currentTo={params.to ?? ""}
      />

      <div className="rounded-xl border border-border bg-surface">
        {filtered.length === 0 ? (
          <div className="py-12 text-center">
            <DollarSign className="mx-auto h-8 w-8 text-muted" />
            <p className="mt-3 text-sm text-muted">
              No reimbursements found{params.payer || params.from || params.to
                ? " matching your filters."
                : "."}
            </p>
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
                    Charged
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Payment
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Date
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Source
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    EOB Ref
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((r) => (
                  <tr
                    key={`${r.source}-${r.id}`}
                    className="hover:bg-orange-50/50 transition-colors"
                  >
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-foreground">
                      {r.claimId ? (
                        <Link
                          href={`/claims/${r.claimId}`}
                          className="text-orange-600 hover:text-orange-700"
                        >
                          {r.patientName}
                        </Link>
                      ) : (
                        r.patientName
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                      {r.payer}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                      ${r.chargeAmount.toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-green-700">
                      ${r.amount.toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                      {r.date
                        ? new Date(r.date).toLocaleDateString("en-US")
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          r.source === "patient"
                            ? "bg-blue-50 text-blue-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {r.source === "patient" ? "Patient" : "Provider"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted font-mono">
                      {r.eobReference || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
