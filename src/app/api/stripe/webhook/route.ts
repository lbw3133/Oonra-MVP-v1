import { NextRequest, NextResponse } from "next/server";
import { getStripe, getWebhookSecret } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/service";
import Stripe from "stripe";
import { captureException } from "@/lib/error-reporting";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      body,
      signature,
      getWebhookSecret()
    );
  } catch (err) {
    captureException(err, { action: "stripe_webhook_signature" });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const supabase = createServiceClient();

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const clinicId = session.metadata?.clinic_id;
      if (clinicId && session.subscription) {
        await supabase
          .from("clinics")
          .update({
            subscription_status: "active",
            subscription_id:
              typeof session.subscription === "string"
                ? session.subscription
                : session.subscription.id,
          })
          .eq("id", clinicId);
      }
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;

      let status: string;
      switch (subscription.status) {
        case "active":
          status = "active";
          break;
        case "trialing":
          status = "trialing";
          break;
        case "past_due":
          status = "past_due";
          break;
        default:
          status = "inactive";
      }

      await supabase
        .from("clinics")
        .update({
          subscription_status: status,
          subscription_id: subscription.id,
        })
        .eq("stripe_customer_id", customerId);
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;

      await supabase
        .from("clinics")
        .update({
          subscription_status: "inactive",
          subscription_id: null,
        })
        .eq("stripe_customer_id", customerId);
      break;
    }
  }

  return NextResponse.json({ received: true });
}
