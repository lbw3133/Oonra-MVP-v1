"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getStripe, getPriceId } from "@/lib/stripe";
import { headers } from "next/headers";
import { captureException } from "@/lib/error-reporting";

export async function createCheckoutSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("clinic_id")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  const serviceClient = createServiceClient();
  const { data: clinic } = await serviceClient
    .from("clinics")
    .select("id, name, stripe_customer_id")
    .eq("id", profile.clinic_id)
    .single();

  if (!clinic) redirect("/login");

  let customerId = clinic.stripe_customer_id;

  try {
    // Create Stripe customer if not exists
    if (!customerId) {
      const customer = await getStripe().customers.create({
        email: user.email,
        name: clinic.name,
        metadata: { clinic_id: clinic.id },
      });
      customerId = customer.id;

      await serviceClient
        .from("clinics")
        .update({ stripe_customer_id: customerId })
        .eq("id", clinic.id);
    }

    const headerList = await headers();
    const origin = headerList.get("origin") || headerList.get("host") || "";
    const baseUrl = origin.startsWith("http") ? origin : `https://${origin}`;

    const session = await getStripe().checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: getPriceId(), quantity: 1 }],
      subscription_data: {
        trial_period_days: 14,
      },
      success_url: `${baseUrl}/subscribe/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/subscribe`,
      metadata: { clinic_id: clinic.id },
    });

    if (session.url) {
      redirect(session.url);
    }
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) {
      // Next.js redirect throws an error with a digest — rethrow it
      throw err;
    }
    captureException(err, { action: "createCheckoutSession" });
    const message = err instanceof Error ? err.message : "Payment service unavailable. Please try again.";
    return { error: message };
  }
}

export async function openCustomerPortal() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("clinic_id")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  const serviceClient = createServiceClient();
  const { data: clinic } = await serviceClient
    .from("clinics")
    .select("stripe_customer_id")
    .eq("id", profile.clinic_id)
    .single();

  if (!clinic?.stripe_customer_id) redirect("/subscribe");

  try {
    const headerList = await headers();
    const origin = headerList.get("origin") || headerList.get("host") || "";
    const baseUrl = origin.startsWith("http") ? origin : `https://${origin}`;

    const portalSession = await getStripe().billingPortal.sessions.create({
      customer: clinic.stripe_customer_id,
      return_url: `${baseUrl}/settings`,
    });

    redirect(portalSession.url);
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) {
      throw err;
    }
    captureException(err, { action: "openCustomerPortal" });
    const message = err instanceof Error ? err.message : "Payment service unavailable. Please try again.";
    return { error: message };
  }
}
