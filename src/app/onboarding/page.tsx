import { redirect } from "next/navigation";
import { getProfile, getPayers, getPatients } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { OnboardingWizard } from "./onboarding-wizard";

export default async function OnboardingPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  if (profile.onboarding_completed_at) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const [payers, patients, { data: clinic }] = await Promise.all([
    getPayers(profile.clinic_id),
    getPatients(profile.clinic_id),
    supabase
      .from("clinics")
      .select("name, npi, tax_id, phone, taxonomy_code, address_street, address_city, address_state, address_zip")
      .eq("id", profile.clinic_id)
      .single(),
  ]);

  return (
    <OnboardingWizard
      clinicId={profile.clinic_id}
      clinicName={clinic?.name ?? ""}
      clinicNpi={clinic?.npi ?? ""}
      clinicTaxId={clinic?.tax_id ?? ""}
      clinicPhone={clinic?.phone ?? ""}
      clinicTaxonomyCode={clinic?.taxonomy_code ?? ""}
      clinicAddressStreet={clinic?.address_street ?? ""}
      clinicAddressCity={clinic?.address_city ?? ""}
      clinicAddressState={clinic?.address_state ?? ""}
      clinicAddressZip={clinic?.address_zip ?? ""}
      existingPayers={payers.map((p) => ({ id: p.id, name: p.name }))}
      existingPatients={patients.map((p) => ({
        id: p.id,
        first_name: p.first_name,
        last_name: p.last_name,
      }))}
    />
  );
}
