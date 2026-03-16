import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { getProfile, getPatient, getPatientClaims, getPayers } from "@/lib/queries";
import { InsuranceEditor } from "./insurance-editor";
import { ConsentToggle } from "./consent-toggle";
import { PatientInfoEditor } from "./patient-info-editor";

export default async function PatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const { id } = await params;
  const patient = await getPatient(id, profile.clinic_id);
  if (!patient) notFound();

  const [claims, payers] = await Promise.all([
    getPatientClaims(id),
    getPayers(profile.clinic_id),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/patients"
          className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground transition-colors mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Patients
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {patient.first_name} {patient.last_name}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {patient.date_of_birth
                ? `DOB: ${new Date(patient.date_of_birth).toLocaleDateString("en-US")}`
                : ""}
              {patient.email ? ` · ${patient.email}` : ""}
              {patient.phone ? ` · ${patient.phone}` : ""}
            </p>
          </div>
          <Link
            href={`/claims/new?patient=${id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600"
          >
            New Claim
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Insurance card */}
          <div className="rounded-xl border border-border bg-surface p-6">
            <InsuranceEditor
              patientId={patient.id}
              payers={payers.map((p) => p.name)}
              data={{
                insurance_payer: patient.insurance_payer,
                insurance_member_id: patient.insurance_member_id,
                insurance_group_id: patient.insurance_group_id,
                subscriber_name: patient.subscriber_name,
                subscriber_dob: patient.subscriber_dob,
                relationship_to_subscriber:
                  patient.relationship_to_subscriber,
              }}
            />
          </div>

          {/* Claims card */}
          <div className="rounded-xl border border-border bg-surface p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
                Claims
              </h2>
              <span className="text-sm text-muted">
                {claims.length} total
              </span>
            </div>

            {claims.length === 0 ? (
              <div className="py-6 text-center">
                <FileText className="mx-auto h-6 w-6 text-muted" />
                <p className="mt-2 text-sm text-muted">
                  No claims for this patient yet.
                </p>
                <Link
                  href={`/claims/new?patient=${id}`}
                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-orange-600 hover:text-orange-700"
                >
                  Create a claim
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        Date of Service
                      </th>
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        Payer
                      </th>
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        CPT
                      </th>
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        Amount
                      </th>
                      <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {claims.map((claim) => (
                      <tr
                        key={claim.id}
                        className="hover:bg-orange-50/50 transition-colors"
                      >
                        <td className="py-3 text-sm">
                          <Link
                            href={`/claims/${claim.id}`}
                            className="text-foreground hover:text-orange-600 transition-colors font-medium"
                          >
                            {new Date(
                              claim.date_of_service
                            ).toLocaleDateString("en-US")}
                          </Link>
                        </td>
                        <td className="py-3 text-sm text-muted">
                          {claim.payer}
                        </td>
                        <td className="py-3 text-sm text-muted font-mono">
                          {claim.cpt_code}
                        </td>
                        <td className="py-3 text-sm text-foreground">
                          ${Number(claim.charge_amount).toFixed(2)}
                        </td>
                        <td className="py-3">
                          <StatusBadge status={claim.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-surface p-6">
            <ConsentToggle
              patientId={patient.id}
              signed={patient.consent_signed}
              signedAt={patient.consent_signed_at}
            />
          </div>

          <div className="rounded-xl border border-border bg-surface p-6">
            <PatientInfoEditor
              patientId={patient.id}
              data={{
                first_name: patient.first_name,
                last_name: patient.last_name,
                date_of_birth: patient.date_of_birth,
                sex: patient.sex,
                email: patient.email,
                phone: patient.phone,
                address_street: patient.address_street,
                address_city: patient.address_city,
                address_state: patient.address_state,
                address_zip: patient.address_zip,
                created_at: patient.created_at,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
