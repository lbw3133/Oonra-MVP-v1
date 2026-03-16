import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getStripe } from "@/lib/stripe";
import { captureException } from "@/lib/error-reporting";

export default async function SubscribeSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const params = await searchParams;
  const sessionId = params.session_id;

  // If no session_id, just show success (webhook may have already fired)
  if (sessionId) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("clinic_id")
          .eq("id", user.id)
          .single();

        if (profile) {
          // Check if subscription is already active (webhook beat us)
          const serviceClient = createServiceClient();
          const { data: clinic } = await serviceClient
            .from("clinics")
            .select("subscription_status")
            .eq("id", profile.clinic_id)
            .single();

          if (clinic && clinic.subscription_status !== "active" && clinic.subscription_status !== "trialing") {
            // Webhook hasn't fired yet — verify with Stripe directly and activate
            const session = await getStripe().checkout.sessions.retrieve(sessionId);

            // Verify this session belongs to the authenticated user's clinic
            if (session.metadata?.clinic_id !== profile.clinic_id) {
              // Session doesn't belong to this clinic — skip activation
            } else if (session.payment_status === "paid" || session.status === "complete") {
              const subscriptionId =
                typeof session.subscription === "string"
                  ? session.subscription
                  : session.subscription?.id;

              await serviceClient
                .from("clinics")
                .update({
                  subscription_status: "active",
                  subscription_id: subscriptionId || null,
                })
                .eq("id", profile.clinic_id);
            }
          }
        }
      }
    } catch (err) {
      // Non-critical — webhook will handle it eventually
      captureException(err, { action: "subscribeSuccess_verifySession", sessionId });
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center">
        <div className="rounded-xl border border-border bg-surface p-8">
          <div className="text-4xl mb-4">&#10003;</div>
          <h1 className="text-xl font-semibold text-foreground mb-2">
            You&apos;re all set!
          </h1>
          <p className="text-sm text-muted mb-6">
            Your subscription is active. Welcome to Oonra.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex rounded-lg bg-orange-500 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
