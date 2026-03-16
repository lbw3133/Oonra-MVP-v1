import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, DollarSign, FileDown } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import {
  getProfile,
  getClaim,
  getReimbursements,
  getClaimEvents,
  getPayers,
  getClaimFollowups,
  getClaimDocuments,
  getClaimDenial,
  getPatientSubmissions,
  getPatientDocuments,
  getPatientReimbursements,
  getNetworkBenchmark,
} from "@/lib/queries";
import { evaluateReadiness } from "@/lib/claim-readiness";
import { StatusUpdate } from "./status-update";
import { ReimbursementForm } from "./reimbursement-form";
import { ReadinessCard } from "./readiness-card";
import { ClaimTimeline } from "./claim-timeline";
import { PayerCard } from "./payer-card";
import { CloseClaimButton } from "./close-claim-button";
import { FollowupCard } from "./followup-card";
import { DocumentsCard } from "./documents-card";
import { CollectionsCard } from "./collections-card";
import { DenialCard } from "./denial-card";
import { ShareLinkCard } from "./share-link-card";
import { EstimateCard } from "./estimate-card";
import { DraftEditCard } from "./draft-edit-card";
import { CMS1500Button } from "./cms1500-button";
import { DuplicateButton } from "./duplicate-button";
import { SendToPatientButton } from "./send-to-patient-button";
import { PatientActivityCard } from "./patient-activity-card";
import { BenchmarkCard } from "./benchmark-card";
import { validateCMS1500 } from "@/lib/cms1500-validation";
import { classifyOutOfNetworkCoverage, getOonWarning } from "@/lib/estimate-engine";

const POS_LABELS: Record<string, string> = {
  "02": "Telehealth",
  "10": "Telehealth (patient home)",
  "11": "Office",
  "12": "Patient Home",
  "21": "Inpatient Hospital",
  "22": "Outpatient Hospital",
  "23": "Emergency Room",
  "49": "Independent Clinic",
  "53": "Community Mental Health Center",
};

export default async function ClaimDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const { id } = await params;
  const claim = await getClaim(id, profile.clinic_id);
  if (!claim) notFound();

  const [reimbursements, events, payers, followups, documents, denial, patientSubmissions, patientDocs, patientReimbursements, benchmarkData] =
    await Promise.all([
      getReimbursements(id).catch(() => []),
      getClaimEvents(id).catch(() => []),
      getPayers(profile.clinic_id).catch(() => []),
      getClaimFollowups(id).catch(() => []),
      getClaimDocuments(id).catch(() => []),
      getClaimDenial(id).catch(() => null),
      getPatientSubmissions(id).catch(() => []),
      getPatientDocuments(id).catch(() => []),
      getPatientReimbursements(id).catch(() => []),
      getNetworkBenchmark(claim.cpt_code, claim.payer, profile.clinic_id).catch(() => null),
    ]);

  const isNetworkFlow = claim.sent_to_patient_at !== null;

  const payerRecord = claim.payer_record as {
    id: string;
    name: string;
    claims_address: string | null;
    portal_url: string | null;
    notes: string | null;
  } | null;

  const patient = claim.patient as {
    first_name: string;
    last_name: string;
    date_of_birth: string;
    sex: string | null;
    insurance_payer: string | null;
    insurance_member_id: string | null;
    insurance_group_id: string | null;
    subscriber_name: string | null;
    subscriber_dob: string | null;
    relationship_to_subscriber: string | null;
    address_street: string | null;
    address_city: string | null;
    address_state: string | null;
    address_zip: string | null;
    consent_signed: boolean;
  } | null;

  const readiness = evaluateReadiness(claim, patient, {
    npi: profile.clinic_npi,
    address_street: profile.clinic_address_street,
    address_city: profile.clinic_address_city,
    address_state: profile.clinic_address_state,
    address_zip: profile.clinic_address_zip,
  });

  const cms1500Validation = validateCMS1500({
    claim: {
      id: claim.id,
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
    patient: patient ?? {
      first_name: "",
      last_name: "",
      date_of_birth: null,
      sex: null,
      address_street: null,
      address_city: null,
      address_state: null,
      address_zip: null,
      insurance_member_id: null,
      insurance_group_id: null,
      subscriber_name: null,
      subscriber_dob: null,
      relationship_to_subscriber: null,
    },
    clinic: {
      name: profile.clinic_name,
      npi: profile.clinic_npi,
      tax_id: profile.clinic_tax_id,
      phone: profile.clinic_phone,
      address_street: profile.clinic_address_street,
      address_city: profile.clinic_address_city,
      address_state: profile.clinic_address_state,
      address_zip: profile.clinic_address_zip,
      taxonomy_code: profile.clinic_taxonomy_code,
    },
  });

  const totalReimbursed = reimbursements.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const patientReimbursedTotal = patientReimbursements.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const totalReceived = totalReimbursed + patientReimbursedTotal;
  const outstanding = Math.max(0, Number(claim.charge_amount) - totalReceived);

  // Running totals for reimbursement table (oldest-first for accumulation)
  const sortedReimbursements = [...reimbursements].reverse();
  let runningSum = 0;
  const runningTotals = sortedReimbursements.map((r) => {
    runningSum += Number(r.amount);
    return runningSum;
  });

  const canClose =
    outstanding === 0 &&
    claim.status !== "reimbursed" &&
    claim.status !== "denied" &&
    claim.status !== "draft";

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/claims"
          className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground transition-colors mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Claims
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                {patient?.first_name} {patient?.last_name}
              </h1>
              <StatusBadge status={claim.status} />
            </div>
            <p className="mt-1 text-sm text-muted">
              {claim.payer} &middot; {claim.cpt_code} &middot; $
              {Number(claim.charge_amount).toFixed(2)}
            </p>
          </div>
          <Link
            href={`/claims/${id}/superbill`}
            target="_blank"
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface"
          >
            <FileDown className="h-4 w-4" />
            View Superbill
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main detail card */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
              Claim Details
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Patient
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {patient?.first_name} {patient?.last_name}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Date of Birth
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {patient?.date_of_birth
                    ? new Date(patient.date_of_birth).toLocaleDateString(
                        "en-US"
                      )
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Payer
                </dt>
                <dd className="mt-1 text-sm text-foreground">{claim.payer}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Member ID
                </dt>
                <dd className="mt-1 text-sm text-foreground font-mono">
                  {patient?.insurance_member_id || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  CPT Code
                </dt>
                <dd className="mt-1 text-sm text-foreground font-mono">
                  {claim.cpt_code}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Diagnosis Code
                </dt>
                <dd className="mt-1 text-sm text-foreground font-mono">
                  {claim.diagnosis_code}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Date of Service
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {new Date(claim.date_of_service).toLocaleDateString("en-US")}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Charge Amount
                </dt>
                <dd className="mt-1 text-sm text-foreground font-semibold">
                  ${Number(claim.charge_amount).toFixed(2)}
                </dd>
              </div>
              {claim.modifiers && (
                <div>
                  <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                    Modifiers
                  </dt>
                  <dd className="mt-1 text-sm text-foreground font-mono">
                    {claim.modifiers}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Place of Service
                </dt>
                <dd className="mt-1 text-sm text-foreground font-mono">
                  {claim.place_of_service || "11"}{POS_LABELS[claim.place_of_service || "11"] ? ` — ${POS_LABELS[claim.place_of_service || "11"]}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Units
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {claim.service_units ?? 1}
                </dd>
              </div>
              {(claim.rendering_provider_name || claim.rendering_provider_npi) && (
                <div>
                  <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                    Rendering Provider
                  </dt>
                  <dd className="mt-1 text-sm text-foreground">
                    {claim.rendering_provider_name}
                    {claim.rendering_provider_npi && (
                      <span className="ml-1 text-muted font-mono">
                        (NPI: {claim.rendering_provider_npi})
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {(patient?.address_street || patient?.address_city) && (
                <div className="col-span-2">
                  <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                    Patient Address
                  </dt>
                  <dd className="mt-1 text-sm text-foreground">
                    {[
                      patient.address_street,
                      [patient.address_city, patient.address_state, patient.address_zip].filter(Boolean).join(", "),
                    ].filter(Boolean).join(", ")}
                  </dd>
                </div>
              )}
            </dl>
            {claim.notes && (
              <div className="mt-4 pt-4 border-t border-border">
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                  Notes
                </dt>
                <dd className="mt-1 text-sm text-foreground">{claim.notes}</dd>
              </div>
            )}
          </div>

          {/* Reimbursements section */}
          <div className="rounded-xl border border-border bg-surface p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
                Insurance Payments
              </h2>
              {totalReimbursed > 0 && (
                <span className="text-sm font-medium text-green-700">
                  ${totalReimbursed.toFixed(2)} recorded
                </span>
              )}
            </div>

            {reimbursements.length === 0 ? (
              <div className="py-6 text-center">
                <DollarSign className="mx-auto h-6 w-6 text-muted" />
                <p className="mt-2 text-sm text-muted">
                  No insurance payments recorded yet.
                </p>
              </div>
            ) : (
              <div className="mb-4 overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        Amount
                      </th>
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        Paid Date
                      </th>
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        Note
                      </th>
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted text-right">
                        Running Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sortedReimbursements.map((r, i) => (
                      <tr key={r.id}>
                        <td className="py-3 text-sm font-medium text-green-700">
                          ${Number(r.amount).toFixed(2)}
                        </td>
                        <td className="py-3 text-sm text-muted">
                          {r.paid_date
                            ? new Date(r.paid_date).toLocaleDateString("en-US")
                            : "—"}
                        </td>
                        <td className="py-3 text-sm text-muted">
                          {r.notes || r.eob_reference || "—"}
                        </td>
                        <td className="py-3 text-sm font-medium text-foreground text-right">
                          ${runningTotals[i].toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <ReimbursementForm claimId={claim.id} />
          </div>
        </div>

        {/* Sidebar panel */}
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-surface p-6">
            <ReadinessCard
              checks={readiness.checks}
              ready={readiness.ready}
            />
          </div>

          {claim.status === "draft" && (
            <div className="rounded-xl border border-border bg-surface p-6">
              <DraftEditCard
                claimId={claim.id}
                claim={{
                  cpt_code: claim.cpt_code,
                  diagnosis_code: claim.diagnosis_code,
                  charge_amount: claim.charge_amount,
                  date_of_service: claim.date_of_service,
                  place_of_service: claim.place_of_service,
                  service_units: claim.service_units,
                  rendering_provider_name: claim.rendering_provider_name,
                  rendering_provider_npi: claim.rendering_provider_npi,
                  modifiers: claim.modifiers,
                  notes: claim.notes,
                }}
              />
            </div>
          )}

          {/* Network flow: Send to Patient button */}
          {(claim.status === "draft" || isNetworkFlow) && (
            <div className="rounded-xl border border-border bg-surface p-6">
              <SendToPatientButton
                claimId={claim.id}
                ready={readiness.ready}
                sentAt={claim.sent_to_patient_at}
              />
            </div>
          )}

          {/* Network flow: Patient Activity */}
          {isNetworkFlow && (
            <div className="rounded-xl border border-border bg-surface p-6">
              <PatientActivityCard
                submissions={patientSubmissions}
                documents={patientDocs}
                reimbursements={patientReimbursements}
                claimStatus={claim.status}
              />
            </div>
          )}

          <div className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-3">
              Actions
            </h2>
            <div className="space-y-3">
              <CMS1500Button
                claimId={claim.id}
                ready={cms1500Validation.valid}
                missingFields={cms1500Validation.missing}
              />
              <DuplicateButton claimId={claim.id} />
            </div>
          </div>

          {claim.status !== "draft" && !isNetworkFlow && (
            <div className="rounded-xl border border-border bg-surface p-6">
              <ShareLinkCard publicToken={claim.public_token} />
            </div>
          )}

          <div className="rounded-xl border border-border bg-surface p-6">
            <StatusUpdate claimId={claim.id} currentStatus={claim.status} />
          </div>

          {(claim.status === "denied" || denial) && (
            <div className="rounded-xl border border-border bg-surface p-6">
              <DenialCard claimId={claim.id} denial={denial} />
            </div>
          )}

          <div className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-3">
              Payer
            </h2>
            <PayerCard
              claimId={claim.id}
              currentPayer={payerRecord}
              currentPayerName={claim.payer}
              payers={payers.map((p) => ({ id: p.id, name: p.name }))}
            />
          </div>

          {!isNetworkFlow && (
            <div className="rounded-xl border border-border bg-surface p-6">
              <CollectionsCard
                claimId={claim.id}
                patientPaidAt={claim.patient_paid_at ?? null}
                patientPaidAmount={claim.patient_paid_amount != null ? Number(claim.patient_paid_amount) : null}
                collectionNotes={claim.collection_notes ?? null}
              />
            </div>
          )}

          <div className="rounded-xl border border-border bg-surface p-6">
            {(() => {
              const oonStatus = classifyOutOfNetworkCoverage(claim.payer);
              return (
                <EstimateCard
                  claimId={claim.id}
                  estimatedReimbursement={claim.estimated_reimbursement_amount != null ? Number(claim.estimated_reimbursement_amount) : null}
                  estimatedPatientResponsibility={claim.estimated_patient_responsibility != null ? Number(claim.estimated_patient_responsibility) : null}
                  confidenceLabel={claim.estimate_confidence_label ?? null}
                  notes={claim.estimate_notes ?? null}
                  estimateSource={claim.estimate_source ?? null}
                  oonCoverageStatus={oonStatus}
                  oonWarning={getOonWarning(oonStatus)}
                />
              );
            })()}
          </div>

          <div className="rounded-xl border border-border bg-surface p-6">
            <BenchmarkCard
              data={benchmarkData}
              chargeAmount={Number(claim.charge_amount)}
            />
          </div>

          <div className="rounded-xl border border-border bg-surface p-6">
            <FollowupCard claimId={claim.id} followups={followups} />
          </div>

          <div className="rounded-xl border border-border bg-surface p-6">
            <DocumentsCard claimId={claim.id} documents={documents} />
          </div>

          <div className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-3">
              Activity
            </h2>
            <ClaimTimeline events={events} />
          </div>

          <div className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-3">
              Payment Summary
            </h2>
            <dl className="space-y-3">
              <div className="flex items-center justify-between">
                <dt className="text-sm text-muted">Charged</dt>
                <dd className="text-sm font-medium text-foreground">
                  ${Number(claim.charge_amount).toFixed(2)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-sm text-muted">Insurance Payments</dt>
                <dd className="text-sm font-medium text-green-700">
                  ${totalReimbursed.toFixed(2)}
                </dd>
              </div>
              {patientReimbursedTotal > 0 && (
                <div className="flex items-center justify-between">
                  <dt className="text-sm text-muted">Patient-Reported</dt>
                  <dd className="text-sm font-medium text-indigo-700">
                    ${patientReimbursedTotal.toFixed(2)}
                  </dd>
                </div>
              )}
              {claim.insurance_paid_amount != null && (
                <div className="flex items-center justify-between">
                  <dt className="text-sm text-muted">Paid by Insurance</dt>
                  <dd className="text-sm font-medium text-purple-700">
                    ${Number(claim.insurance_paid_amount).toFixed(2)}
                  </dd>
                </div>
              )}
              {claim.patient_paid_amount != null && (
                <div className="flex items-center justify-between">
                  <dt className="text-sm text-muted">Received by Patient</dt>
                  <dd className="text-sm font-medium text-teal-700">
                    ${Number(claim.patient_paid_amount).toFixed(2)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-border pt-3">
                <dt className="text-sm font-medium text-foreground">
                  Outstanding
                </dt>
                <dd
                  className={`text-sm font-semibold ${outstanding > 0 ? "text-amber-600" : "text-green-700"}`}
                >
                  ${outstanding.toFixed(2)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-sm text-muted">Status</dt>
                <dd>
                  <StatusBadge status={claim.status} />
                </dd>
              </div>
            </dl>
            {canClose && (
              <div className="mt-4 pt-3 border-t border-border">
                <CloseClaimButton claimId={claim.id} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
