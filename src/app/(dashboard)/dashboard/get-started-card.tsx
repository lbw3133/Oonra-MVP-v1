"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Rocket } from "lucide-react";
import { completeOnboarding } from "@/app/onboarding/actions";

interface Props {
  hasPayers: boolean;
  hasPatients: boolean;
  hasClaims: boolean;
}

export function GetStartedCard({ hasPayers, hasPatients, hasClaims }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const [pending, setPending] = useState(false);
  const autoDismissed = useRef(false);

  const items = [
    { label: "Clinic created", done: true, href: "/settings" },
    { label: "Add your first payer", done: hasPayers, href: "/settings/payers" },
    { label: "Add your first patient", done: hasPatients, href: "/patients/new" },
    { label: "Submit your first claim", done: hasClaims, href: "/claims/new" },
  ];

  const completed = items.filter((i) => i.done).length;
  const total = items.length;
  const allDone = completed === total;

  // Auto-dismiss when all items are completed
  useEffect(() => {
    if (allDone && !autoDismissed.current) {
      autoDismissed.current = true;
      completeOnboarding().then(() => setDismissed(true));
    }
  }, [allDone]);

  if (dismissed) return null;

  async function handleDismiss() {
    setPending(true);
    await completeOnboarding();
    setDismissed(true);
  }

  return (
    <div className="rounded-xl border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <Rocket className="h-4 w-4 text-orange-500" />
          <h2 className="text-sm font-semibold text-foreground">
            Get Started
          </h2>
          <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700">
            {completed}/{total}
          </span>
        </div>
        <button
          onClick={handleDismiss}
          disabled={pending}
          className="text-xs font-medium text-muted hover:text-foreground transition-colors disabled:opacity-50"
        >
          {pending ? "Dismissing..." : "Mark as done"}
        </button>
      </div>
      <div className="divide-y divide-border">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-3 px-6 py-3">
            {item.done ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-border" />
            )}
            {item.done ? (
              <span className="text-sm text-muted line-through">
                {item.label}
              </span>
            ) : (
              <Link
                href={item.href}
                className="text-sm font-medium text-orange-600 hover:text-orange-700 transition-colors"
              >
                {item.label}
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
