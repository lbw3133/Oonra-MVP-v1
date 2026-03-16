import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getProfile, getPayers } from "@/lib/queries";
import { SettingsNav } from "../settings-nav";
import { PayerTable } from "./payer-table";

export default async function PayersPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const payers = await getPayers(profile.clinic_id);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Manage your clinic profile and account preferences."
      />
      <SettingsNav clinicRole={profile.clinic_role} />

      <div className="max-w-4xl">
        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
            Insurance Payers
          </h2>
          <PayerTable payers={payers} />
        </div>
      </div>
    </div>
  );
}
