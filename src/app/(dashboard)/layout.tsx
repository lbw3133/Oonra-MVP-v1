import { redirect } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { getProfile } from "@/lib/queries";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();

  if (!profile) {
    redirect("/login");
  }

  const stripeConfigured = !!process.env.STRIPE_SECRET_KEY;

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        user={{
          fullName: profile.full_name,
          email: profile.email,
          clinicName: profile.clinic_name,
          clinicRole: profile.clinic_role,
        }}
      />
      <main className="lg:pl-60">
        {!stripeConfigured && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-800">
            Billing not configured — all accounts have full access.
          </div>
        )}
        <div className="mx-auto max-w-7xl px-4 py-6 pt-16 sm:px-6 lg:px-8 lg:py-8 lg:pt-8">{children}</div>
      </main>
    </div>
  );
}
