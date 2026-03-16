import { redirect } from "next/navigation";
import { getProfile } from "@/lib/queries";
import { CheckoutButton } from "./checkout-button";

export default async function SubscribePage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Oonra
          </h1>
          <p className="mt-2 text-sm text-muted">
            Activate your subscription to continue
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-8">
          <div className="text-center mb-6">
            <div className="text-4xl font-bold text-foreground">$120</div>
            <div className="text-sm text-muted mt-1">per month, per clinic</div>
          </div>

          <ul className="space-y-3 mb-8 text-sm text-foreground">
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-0.5">&#10003;</span>
              Unlimited claims &amp; patients
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-0.5">&#10003;</span>
              CMS-1500 &amp; superbill generation
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-0.5">&#10003;</span>
              Patient reimbursement portal
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-0.5">&#10003;</span>
              Benchmark-based estimates
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-0.5">&#10003;</span>
              Website embed widget
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-0.5">&#10003;</span>
              Automated patient reminders
            </li>
          </ul>

          <div className="rounded-lg bg-orange-50 border border-orange-200 px-4 py-3 mb-6">
            <p className="text-sm font-medium text-orange-800">
              14-day free trial
            </p>
            <p className="text-xs text-orange-600 mt-0.5">
              No charge until your trial ends. Cancel anytime.
            </p>
          </div>

          <CheckoutButton />
        </div>
      </div>
    </div>
  );
}
