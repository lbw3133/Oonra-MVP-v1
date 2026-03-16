import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getProfile, getPatients } from "@/lib/queries";

export default async function PatientsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const patients = await getPatients(profile.clinic_id);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Patients"
        description="Manage patients and their insurance information."
        action={
          <Link
            href="/patients/new"
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            Add Patient
          </Link>
        }
      />

      {patients.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-6 py-16 text-center">
          <Users className="mx-auto h-8 w-8 text-muted" />
          <p className="mt-2 text-sm font-medium text-foreground">
            No patients yet
          </p>
          <p className="mt-1 text-sm text-muted">
            Add your first patient to start creating claims.
          </p>
          <Link
            href="/patients/new"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            Add Patient
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Name
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Date of Birth
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Email
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Phone
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Insurance Payer
                  </th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted">
                    Member ID
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {patients.map((patient) => (
                  <tr
                    key={patient.id}
                    className="hover:bg-orange-50/50 transition-colors"
                  >
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                      <Link
                        href={`/patients/${patient.id}`}
                        className="text-foreground hover:text-orange-600 transition-colors"
                      >
                        {patient.first_name} {patient.last_name}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                      {new Date(patient.date_of_birth).toLocaleDateString(
                        "en-US"
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                      {patient.email || "—"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                      {patient.phone || "—"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                      {patient.insurance_payer || "—"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted font-mono">
                      {patient.insurance_member_id || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
