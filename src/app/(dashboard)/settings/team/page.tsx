import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getProfile, getClinicMembers } from "@/lib/queries";
import { SettingsNav } from "../settings-nav";
import { TeamManagement } from "./team-management";

export default async function TeamPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  // Staff cannot access team management
  if (profile.clinic_role === "staff") {
    redirect("/settings");
  }

  const members = await getClinicMembers(profile.clinic_id);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Manage your clinic profile and account preferences."
      />
      <SettingsNav clinicRole={profile.clinic_role} />

      <div className="max-w-4xl">
        <TeamManagement
          members={members}
          currentUserRole={profile.clinic_role}
          currentUserId={profile.id}
        />
      </div>
    </div>
  );
}
