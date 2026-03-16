import { createClient } from "@/lib/supabase/server";

export async function recordClaimEvent(
  claimId: string,
  eventType: string,
  description: string
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  await supabase.from("claim_events").insert({
    claim_id: claimId,
    event_type: eventType,
    event_description: description,
    created_by: user?.id ?? null,
  });
}
