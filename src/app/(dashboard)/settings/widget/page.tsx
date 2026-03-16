import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getProfile } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { SettingsNav } from "../settings-nav";
import { WidgetEmbed } from "./widget-embed";
import { getWidgetStats } from "./actions";

export default async function WidgetPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const proto = headersList.get("x-forwarded-proto") ?? "https";
  const appOrigin = `${proto}://${host}`;

  const supabase = await createClient();

  const [settingsResult, stats] = await Promise.all([
    supabase
      .from("clinic_widget_settings")
      .select("booking_url, cta_label")
      .eq("clinic_id", profile.clinic_id)
      .maybeSingle(),
    getWidgetStats(profile.clinic_id),
  ]);

  const widgetSettings = settingsResult.data ?? {
    booking_url: null,
    cta_label: null,
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Manage your clinic profile and preferences."
      />
      <SettingsNav clinicRole={profile.clinic_role} />
      <WidgetEmbed
        clinicId={profile.clinic_id}
        clinicName={profile.clinic_name}
        appOrigin={appOrigin}
        widgetSettings={widgetSettings}
        stats={stats}
        canEdit={
          profile.clinic_role === "owner" || profile.clinic_role === "admin"
        }
      />
    </div>
  );
}
