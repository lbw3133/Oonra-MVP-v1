import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getProfile } from "@/lib/queries";
import { SettingsNav } from "./settings-nav";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Manage your clinic profile and preferences."
      />
      <SettingsNav clinicRole={profile.clinic_role} />

      {profile.clinic_role === "owner" || profile.clinic_role === "admin" ? (
        <SettingsForm
          clinic={{
            name: profile.clinic_name,
            npi: profile.clinic_npi,
            tax_id: profile.clinic_tax_id,
            phone: profile.clinic_phone,
            address_street: profile.clinic_address_street,
            address_city: profile.clinic_address_city,
            address_state: profile.clinic_address_state,
            address_zip: profile.clinic_address_zip,
            taxonomy_code: profile.clinic_taxonomy_code,
          }}
        />
      ) : (
        <div className="max-w-2xl rounded-xl border border-border bg-surface p-6">
          <p className="text-sm text-muted">
            Only clinic owners and admins can edit settings. Contact your clinic admin to make changes.
          </p>
        </div>
      )}
    </div>
  );
}
