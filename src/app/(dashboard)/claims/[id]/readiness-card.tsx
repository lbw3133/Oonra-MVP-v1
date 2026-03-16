"use client";

import { Check, X } from "lucide-react";
import type { ReadinessCheck } from "@/lib/claim-readiness";

export function ReadinessCard({
  checks,
  ready,
}: {
  checks: ReadinessCheck[];
  ready: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Readiness
        </h2>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            ready
              ? "bg-green-50 text-green-700"
              : "bg-yellow-50 text-yellow-700"
          }`}
        >
          {ready ? "Ready" : "Incomplete"}
        </span>
      </div>

      <ul className="space-y-2">
        {checks.map((check) => (
          <li key={check.label} className="flex items-center gap-2 text-sm">
            {check.met ? (
              <Check className="h-3.5 w-3.5 text-green-600 shrink-0" />
            ) : (
              <X className="h-3.5 w-3.5 text-red-400 shrink-0" />
            )}
            <span className={check.met ? "text-foreground" : "text-muted"}>
              {check.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
