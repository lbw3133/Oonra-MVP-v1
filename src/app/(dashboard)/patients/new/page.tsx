import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getProfile, getPayers } from "@/lib/queries";
import { NewPatientForm } from "./new-patient-form";

export default async function NewPatientPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const payers = await getPayers(profile.clinic_id);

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
        <PageHeader
          title="Add Patient"
          description="Add a new patient to your clinic."
        />
      </div>

      <NewPatientForm payers={payers.map((p) => p.name)} />
    </div>
  );
}
