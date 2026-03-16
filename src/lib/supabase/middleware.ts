import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  const isPublicRoute =
    pathname === "/" ||
    pathname.startsWith("/claim/") ||
    pathname.startsWith("/estimate") ||
    pathname.startsWith("/widget/");
  const isAuthRoute =
    pathname.startsWith("/login") || pathname.startsWith("/signup");
  const isCallbackRoute = pathname.startsWith("/auth");
  const isSubscribeRoute = pathname.startsWith("/subscribe");
  const isOnboardingRoute = pathname.startsWith("/onboarding");
  const isApiRoute = pathname.startsWith("/api/");

  // Public routes, auth callbacks, and API routes: accessible to everyone
  if (isPublicRoute || isCallbackRoute || isApiRoute) {
    return supabaseResponse;
  }

  // Auth routes: redirect authenticated users to dashboard
  if (isAuthRoute) {
    if (user) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  // App routes: redirect unauthenticated users to login
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Subscribe and onboarding routes: always accessible when logged in
  if (isSubscribeRoute || isOnboardingRoute) {
    return supabaseResponse;
  }

  // Check subscription status for dashboard routes
  // When Stripe is not configured, bypass the subscription gate entirely
  const stripeConfigured = !!process.env.STRIPE_SECRET_KEY;

  if (stripeConfigured) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("clinic_id")
      .eq("id", user.id)
      .single();

    if (profile) {
      const { data: clinic } = await supabase
        .from("clinics")
        .select("subscription_status, trial_ends_at")
        .eq("id", profile.clinic_id)
        .single();

      if (clinic) {
        const status = clinic.subscription_status;
        const trialActive =
          status === "trialing" &&
          clinic.trial_ends_at &&
          new Date(clinic.trial_ends_at) > new Date();

        if (status !== "active" && !trialActive) {
          const url = request.nextUrl.clone();
          url.pathname = "/subscribe";
          return NextResponse.redirect(url);
        }
      }
    }
  }

  return supabaseResponse;
}
