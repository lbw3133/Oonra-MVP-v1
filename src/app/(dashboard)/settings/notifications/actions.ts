"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/queries";

export async function updateNotificationPreferences(formData: FormData) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  if (profile.clinic_role !== "owner" && profile.clinic_role !== "admin") {
    return { error: "Only owners and admins can update notification preferences." };
  }

  const supabase = await createClient();

  const prefs = {
    clinic_id: profile.clinic_id,
    notify_on_submission: formData.get("notify_on_submission") === "on",
    notify_on_reimbursement: formData.get("notify_on_reimbursement") === "on",
    notify_on_denial: formData.get("notify_on_denial") === "on",
    reminder_days_after_visit: parseInt(
      formData.get("reminder_days_after_visit") as string
    ) || 7,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("clinic_notification_preferences")
    .upsert(prefs, { onConflict: "clinic_id" });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings/notifications");
  return { success: true };
}
