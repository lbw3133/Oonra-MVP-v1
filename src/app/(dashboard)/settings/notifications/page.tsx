import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getProfile } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { SettingsNav } from "../settings-nav";
import { NotificationForm } from "./notification-form";

const DEFAULTS = {
  notify_on_submission: true,
  notify_on_reimbursement: true,
  notify_on_denial: true,
  reminder_days_after_visit: 7,
};

export default async function NotificationsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const { data } = await supabase
    .from("clinic_notification_preferences")
    .select("*")
    .eq("clinic_id", profile.clinic_id)
    .maybeSingle();

  const preferences = data ?? DEFAULTS;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Manage your clinic profile and preferences."
      />
      <SettingsNav clinicRole={profile.clinic_role} />

      {profile.clinic_role === "owner" || profile.clinic_role === "admin" ? (
        <NotificationForm preferences={preferences} />
      ) : (
        <div className="max-w-2xl rounded-xl border border-border bg-surface p-6">
          <p className="text-sm text-muted">
            Only clinic owners and admins can edit notification preferences.
          </p>
        </div>
      )}
    </div>
  );
}
