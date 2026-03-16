"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/queries";

export async function updateWidgetSettings(formData: FormData) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  if (profile.clinic_role !== "owner" && profile.clinic_role !== "admin") {
    return { error: "Only owners and admins can update widget settings." };
  }

  const bookingUrl = (formData.get("booking_url") as string)?.trim() || null;
  const ctaLabel = (formData.get("cta_label") as string)?.trim() || null;

  // Validate URL if provided — only allow http(s)
  if (bookingUrl) {
    try {
      const parsed = new URL(bookingUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { error: "URL must start with https:// or http://." };
      }
    } catch {
      return { error: "Please enter a valid URL (e.g. https://example.com/book)." };
    }
  }

  // Validate CTA label length
  if (ctaLabel && ctaLabel.length > 50) {
    return { error: "Button text must be 50 characters or fewer." };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("clinic_widget_settings")
    .upsert(
      {
        clinic_id: profile.clinic_id,
        booking_url: bookingUrl,
        cta_label: ctaLabel,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "clinic_id" }
    );

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings/widget");
  return { success: true };
}

export interface WidgetStats {
  views: number;
  estimates: number;
  ctaClicks: number;
  conversionRate: number;
}

export async function getWidgetStats(clinicId: string): Promise<WidgetStats> {
  const supabase = await createClient();

  const thirtyDaysAgo = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  // Parallel count queries — avoids fetching all rows client-side
  const countQuery = (eventType: string) =>
    supabase
      .from("widget_events")
      .select("*", { count: "exact", head: true })
      .eq("clinic_id", clinicId)
      .eq("event_type", eventType)
      .gte("created_at", thirtyDaysAgo);

  const [viewsRes, estimatesRes, ctaRes] = await Promise.all([
    countQuery("widget_viewed"),
    countQuery("estimate_returned"),
    countQuery("widget_cta_clicked"),
  ]);

  const views = viewsRes.count ?? 0;
  const estimates = estimatesRes.count ?? 0;
  const ctaClicks = ctaRes.count ?? 0;

  const conversionRate =
    estimates > 0 ? Math.round((ctaClicks / estimates) * 100) : 0;

  return { views, estimates, ctaClicks, conversionRate };
}
