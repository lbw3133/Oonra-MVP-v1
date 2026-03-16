"use server";

import { createServiceClient } from "@/lib/supabase/service";

/** Allowed widget event types — rejects anything else. */
const VALID_EVENT_TYPES = new Set([
  "widget_viewed",
  "estimate_requested",
  "estimate_returned",
  "estimate_failed",
  "widget_cta_clicked",
]);

/**
 * Track a widget event. Uses service client for public writes (no auth needed).
 * Fire-and-forget — errors are logged but never block the caller.
 * Rejects unknown event types silently.
 */
export async function trackWidgetEvent(
  eventType: string,
  metadata: Record<string, unknown>,
  clinicId: string | null,
  surface: "standalone" | "embedded"
): Promise<void> {
  if (!VALID_EVENT_TYPES.has(eventType)) {
    console.warn("[trackWidgetEvent] Rejected unknown event type:", eventType);
    return;
  }

  try {
    const supabase = createServiceClient();
    await supabase.from("widget_events").insert({
      clinic_id: clinicId || null,
      event_type: eventType,
      metadata,
      surface,
    });
  } catch (err) {
    console.warn(
      "[trackWidgetEvent]",
      eventType,
      err instanceof Error ? err.message : err
    );
  }
}
