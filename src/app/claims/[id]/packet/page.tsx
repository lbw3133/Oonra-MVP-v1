import { notFound, redirect } from "next/navigation";
import { getProfile, getClaim } from "@/lib/queries";
import { PacketToolbar } from "./packet-toolbar";

export default async function PacketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const { id } = await params;
  const claim = await getClaim(id, profile.clinic_id);
  if (!claim) notFound();

  const patient = claim.patient as {
    first_name: string;
    last_name: string;
    date_of_birth: string;
    insurance_payer: string | null;
    insurance_member_id: string | null;
    address_street: string | null;
    address_city: string | null;
    address_state: string | null;
    address_zip: string | null;
  } | null;

  const payerRecord = claim.payer_record as {
    claims_address: string | null;
  } | null;

  const statusLabels: Record<string, string> = {
    draft: "Draft",
    submitted: "Submitted",
    processing: "Processing",
    insurance_paid: "Insurance Paid",
    patient_paid: "Patient Paid",
    reimbursed: "Reimbursed",
    denied: "Denied",
  };

  const now = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="min-h-screen bg-white">
      <PacketToolbar claimId={id} />

      {/* Page 1 — Claim Summary / Cover Sheet */}
      <div className="mx-auto max-w-3xl px-8 py-12 print:max-w-none print:px-0 print:py-0">
        <div className="print:px-12 print:py-16">
          {/* Header */}
          <div className="border-b-2 border-gray-900 pb-6 mb-10">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                  {profile.clinic_name}
                </h1>
                <p className="mt-1 text-sm text-gray-600">
                  Provider: {profile.full_name}
                </p>
                <p className="mt-0.5 text-sm text-gray-400">
                  {[
                  [profile.clinic_address_street, [profile.clinic_address_city, profile.clinic_address_state, profile.clinic_address_zip].filter(Boolean).join(", ")].filter(Boolean).join(", ") || profile.clinic_address,
                  profile.clinic_phone,
                  profile.clinic_npi ? `NPI: ${profile.clinic_npi}` : null,
                  profile.clinic_tax_id ? `Tax ID: ${profile.clinic_tax_id}` : null,
                ].filter(Boolean).join(" · ") || "Address / Phone / NPI — configure in Settings"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Submission Packet
                </p>
                <p className="mt-1 text-sm text-gray-600 font-mono">
                  {claim.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
            </div>
          </div>

          {/* Claim summary */}
          <div className="mb-10">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">
              Claim Summary
            </h2>
            <div className="grid grid-cols-2 gap-x-12 gap-y-5">
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Patient Name
                </dt>
                <dd className="mt-1 text-base font-medium text-gray-900">
                  {patient?.first_name} {patient?.last_name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Date of Birth
                </dt>
                <dd className="mt-1 text-base text-gray-900">
                  {patient?.date_of_birth
                    ? new Date(patient.date_of_birth).toLocaleDateString(
                        "en-US"
                      )
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Insurance Payer
                </dt>
                <dd className="mt-1 text-base text-gray-900">{claim.payer}</dd>
                {payerRecord?.claims_address && (
                  <dd className="mt-0.5 text-xs text-gray-500">
                    {payerRecord.claims_address}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Member ID
                </dt>
                <dd className="mt-1 text-base text-gray-900 font-mono">
                  {patient?.insurance_member_id || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  CPT Code
                </dt>
                <dd className="mt-1 text-base text-gray-900 font-mono">
                  {claim.cpt_code}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Diagnosis (ICD-10)
                </dt>
                <dd className="mt-1 text-base text-gray-900 font-mono">
                  {claim.diagnosis_code}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Date of Service
                </dt>
                <dd className="mt-1 text-base text-gray-900">
                  {new Date(claim.date_of_service).toLocaleDateString("en-US")}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Charge Amount
                </dt>
                <dd className="mt-1 text-base font-semibold text-gray-900">
                  ${Number(claim.charge_amount).toFixed(2)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Place of Service
                </dt>
                <dd className="mt-1 text-base text-gray-900 font-mono">
                  {claim.place_of_service || "11"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Units
                </dt>
                <dd className="mt-1 text-base text-gray-900">
                  {claim.service_units ?? 1}
                </dd>
              </div>
              {claim.modifiers && (
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wider">
                    Modifiers
                  </dt>
                  <dd className="mt-1 text-base text-gray-900 font-mono">
                    {claim.modifiers}
                  </dd>
                </div>
              )}
              {(patient?.address_street || patient?.address_city) && (
                <div className="col-span-2">
                  <dt className="text-xs text-gray-400 uppercase tracking-wider">
                    Patient Address
                  </dt>
                  <dd className="mt-1 text-base text-gray-900">
                    {patient.address_street && <span className="block">{patient.address_street}</span>}
                    {[patient.address_city, patient.address_state].filter(Boolean).join(", ")}
                    {patient.address_zip ? ` ${patient.address_zip}` : ""}
                  </dd>
                </div>
              )}
            </div>
          </div>

          {/* Provider / clinic */}
          <div className="mb-10">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">
              Provider Information
            </h2>
            <div className="grid grid-cols-2 gap-x-12 gap-y-5">
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Clinic
                </dt>
                <dd className="mt-1 text-base text-gray-900">
                  {profile.clinic_name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">
                  Provider
                </dt>
                <dd className="mt-1 text-base text-gray-900">
                  {profile.full_name}
                </dd>
              </div>
              {profile.clinic_npi && (
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wider">
                    NPI
                  </dt>
                  <dd className="mt-1 text-base text-gray-900 font-mono">
                    {profile.clinic_npi}
                  </dd>
                </div>
              )}
              {profile.clinic_phone && (
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wider">
                    Phone
                  </dt>
                  <dd className="mt-1 text-base text-gray-900">
                    {profile.clinic_phone}
                  </dd>
                </div>
              )}
              {profile.clinic_tax_id && (
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wider">
                    Tax ID
                  </dt>
                  <dd className="mt-1 text-base text-gray-900 font-mono">
                    {profile.clinic_tax_id}
                  </dd>
                </div>
              )}
              {profile.clinic_taxonomy_code && (
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wider">
                    Taxonomy
                  </dt>
                  <dd className="mt-1 text-base text-gray-900 font-mono">
                    {profile.clinic_taxonomy_code}
                  </dd>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          {claim.notes && (
            <div className="mb-10">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-2">
                Notes
              </h2>
              <p className="text-sm text-gray-700">{claim.notes}</p>
            </div>
          )}

          {/* Footer for cover page */}
          <div className="border-t border-gray-200 pt-4 flex items-center justify-between">
            <p className="text-xs text-gray-400">
              Generated by Oonra &middot; {now}
            </p>
            <p className="text-xs text-gray-400">
              Page 1 &middot; See attached superbill
            </p>
          </div>
        </div>
      </div>

      {/* Page break */}
      <div
        className="hidden print:block"
        style={{ breakBefore: "page" }}
        aria-hidden="true"
      />

      {/* Page 2+ — Superbill */}
      <div className="mx-auto max-w-3xl px-8 py-12 print:max-w-none print:px-0 print:py-0">
        <div className="print:px-12 print:py-16">
          {/* Superbill header */}
          <div className="border-b-2 border-gray-900 pb-6 mb-8">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                  {profile.clinic_name}
                </h1>
                <p className="mt-1 text-sm text-gray-600">
                  Provider: {profile.full_name}
                </p>
                <p className="mt-0.5 text-sm text-gray-400">
                  {[
                  [profile.clinic_address_street, [profile.clinic_address_city, profile.clinic_address_state, profile.clinic_address_zip].filter(Boolean).join(", ")].filter(Boolean).join(", ") || profile.clinic_address,
                  profile.clinic_phone,
                  profile.clinic_npi ? `NPI: ${profile.clinic_npi}` : null,
                  profile.clinic_tax_id ? `Tax ID: ${profile.clinic_tax_id}` : null,
                ].filter(Boolean).join(" · ") || "Address / Phone / NPI — configure in Settings"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Superbill
                </p>
                <p className="mt-1 text-sm text-gray-600 font-mono">
                  {claim.id.slice(0, 8).toUpperCase()}
                </p>
                {claim.submission_reference && (
                  <p className="mt-0.5 text-xs text-gray-500">
                    Ref: {claim.submission_reference}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Patient & insurance */}
          <div className="mb-8">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
              Patient Information
            </h2>
            <div className="grid grid-cols-2 gap-x-8 gap-y-3">
              <div>
                <dt className="text-xs text-gray-400">Patient Name</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {patient?.first_name} {patient?.last_name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400">Date of Birth</dt>
                <dd className="text-sm text-gray-900">
                  {patient?.date_of_birth
                    ? new Date(patient.date_of_birth).toLocaleDateString(
                        "en-US"
                      )
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400">Insurance Payer</dt>
                <dd className="text-sm text-gray-900">{claim.payer}</dd>
                {payerRecord?.claims_address && (
                  <dd className="mt-0.5 text-xs text-gray-500">
                    {payerRecord.claims_address}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-xs text-gray-400">Member ID</dt>
                <dd className="text-sm text-gray-900 font-mono">
                  {patient?.insurance_member_id || "—"}
                </dd>
              </div>
              {(patient?.address_street || patient?.address_city) && (
                <div className="col-span-2">
                  <dt className="text-xs text-gray-400">Patient Address</dt>
                  <dd className="text-sm text-gray-900">
                    {patient.address_street && <span className="block">{patient.address_street}</span>}
                    {[patient.address_city, patient.address_state].filter(Boolean).join(", ")}
                    {patient.address_zip ? ` ${patient.address_zip}` : ""}
                  </dd>
                </div>
              )}
            </div>
          </div>

          {/* Service details */}
          <div className="mb-8">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
              Service Details
            </h2>
            <p className="text-sm text-gray-600 mb-3">
              Place of Service: <span className="font-mono">{claim.place_of_service || "11"}</span>
            </p>
            <table className="w-full border border-gray-300">
              <thead>
                <tr className="bg-gray-50">
                  <th className="border-b border-gray-300 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Date of Service
                  </th>
                  <th className="border-b border-gray-300 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    CPT Code
                  </th>
                  <th className="border-b border-gray-300 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Modifiers
                  </th>
                  <th className="border-b border-gray-300 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Diagnosis (ICD-10)
                  </th>
                  <th className="border-b border-gray-300 px-3 py-2.5 text-center text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Units
                  </th>
                  <th className="border-b border-gray-300 px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Charge
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border-b border-gray-200 px-3 py-3 text-sm text-gray-900">
                    {new Date(claim.date_of_service).toLocaleDateString("en-US")}
                  </td>
                  <td className="border-b border-gray-200 px-3 py-3 text-sm text-gray-900 font-mono">
                    {claim.cpt_code}
                  </td>
                  <td className="border-b border-gray-200 px-3 py-3 text-sm text-gray-900 font-mono">
                    {claim.modifiers || ""}
                  </td>
                  <td className="border-b border-gray-200 px-3 py-3 text-sm text-gray-900 font-mono">
                    {claim.diagnosis_code}
                  </td>
                  <td className="border-b border-gray-200 px-3 py-3 text-sm text-gray-900 text-center">
                    {claim.service_units ?? 1}
                  </td>
                  <td className="border-b border-gray-200 px-3 py-3 text-sm text-gray-900 text-right font-semibold">
                    ${Number(claim.charge_amount).toFixed(2)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="bg-gray-50">
                  <td
                    colSpan={5}
                    className="px-3 py-2.5 text-sm font-semibold text-gray-700 text-right"
                  >
                    Total
                  </td>
                  <td className="px-3 py-2.5 text-sm font-bold text-gray-900 text-right">
                    ${Number(claim.charge_amount).toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Notes */}
          {claim.notes && (
            <div className="mb-8">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                Notes
              </h2>
              <p className="text-sm text-gray-700">{claim.notes}</p>
            </div>
          )}

          {/* Claim metadata */}
          <div className="mb-12 border-t border-gray-200 pt-6">
            <div className="grid grid-cols-3 gap-x-8 gap-y-3">
              <div>
                <dt className="text-xs text-gray-400">Claim Status</dt>
                <dd className="text-sm text-gray-900">
                  {statusLabels[claim.status] ?? claim.status}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400">Created</dt>
                <dd className="text-sm text-gray-900">
                  {new Date(claim.created_at).toLocaleDateString("en-US")}
                </dd>
              </div>
              {claim.submitted_at && (
                <div>
                  <dt className="text-xs text-gray-400">Submitted</dt>
                  <dd className="text-sm text-gray-900">
                    {new Date(claim.submitted_at).toLocaleDateString("en-US")}
                  </dd>
                </div>
              )}
            </div>
          </div>

          {/* Signature lines */}
          <div className="grid grid-cols-2 gap-12 mb-12">
            <div>
              <div className="border-b border-gray-400 mb-1 h-8" />
              <p className="text-xs text-gray-500">Provider Signature</p>
            </div>
            <div>
              <div className="border-b border-gray-400 mb-1 h-8" />
              <p className="text-xs text-gray-500">Date</p>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 pt-4 flex items-center justify-between">
            <p className="text-xs text-gray-400">
              Generated by Oonra &middot; {now}
            </p>
            <p className="text-xs text-gray-400 font-mono">
              {claim.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
