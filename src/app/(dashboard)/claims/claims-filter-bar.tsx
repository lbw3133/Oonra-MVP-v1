"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { Search, X } from "lucide-react";

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "sent_to_patient", label: "Sent to Patient" },
  { value: "patient_submitted", label: "Patient Submitted" },
  { value: "submitted", label: "Submitted" },
  { value: "processing", label: "Processing" },
  { value: "insurance_paid", label: "Insurance Paid" },
  { value: "patient_paid", label: "Patient Paid" },
  { value: "reimbursed", label: "Reimbursed" },
  { value: "denied", label: "Denied" },
];

const SORT_OPTIONS = [
  { value: "dos_desc", label: "Newest service date" },
  { value: "dos_asc", label: "Oldest service date" },
  { value: "charge_desc", label: "Highest charge" },
  { value: "charge_asc", label: "Lowest charge" },
  { value: "submitted_desc", label: "Recently submitted" },
  { value: "created_desc", label: "Recently created" },
];

export function ClaimsFilterBar({
  payers,
}: {
  payers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const updateParams = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.delete("page");
      router.push(`/claims?${params.toString()}`);
    },
    [router, searchParams]
  );

  const clearAll = useCallback(() => {
    router.push("/claims");
  }, [router]);

  const q = searchParams.get("q") ?? "";
  const status = searchParams.get("status") ?? "";
  const payer = searchParams.get("payer") ?? "";
  const sort = searchParams.get("sort") ?? "";
  const dosFrom = searchParams.get("dos_from") ?? "";
  const dosTo = searchParams.get("dos_to") ?? "";
  const outstanding = searchParams.get("outstanding") ?? "";

  const hasFilters = q || status || payer || sort || dosFrom || dosTo || outstanding;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
          <input
            type="text"
            placeholder="Search patient, payer, or CPT..."
            defaultValue={q}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                updateParams("q", e.currentTarget.value);
              }
            }}
            onBlur={(e) => {
              if (e.currentTarget.value !== q) {
                updateParams("q", e.currentTarget.value);
              }
            }}
            className="w-full rounded-lg border border-border bg-surface pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
          />
        </div>

        {/* Status */}
        <select
          value={status}
          onChange={(e) => updateParams("status", e.target.value)}
          className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        {/* Payer */}
        <select
          value={payer}
          onChange={(e) => updateParams("payer", e.target.value)}
          className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
        >
          <option value="">All payers</option>
          {payers.map((p) => (
            <option key={p.id} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>

        {/* Sort */}
        <select
          value={sort}
          onChange={(e) => updateParams("sort", e.target.value)}
          className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
        >
          <option value="">Default sort</option>
          {SORT_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            onClick={clearAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-foreground transition-colors"
          >
            <X className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      {/* Second row: date range + outstanding toggle */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-sm text-muted">
          <span className="text-xs font-medium uppercase tracking-wider">DOS</span>
          <input
            type="date"
            value={dosFrom}
            onChange={(e) => updateParams("dos_from", e.target.value)}
            className="rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
          />
          <span>to</span>
          <input
            type="date"
            value={dosTo}
            onChange={(e) => updateParams("dos_to", e.target.value)}
            className="rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-muted cursor-pointer select-none">
          <input
            type="checkbox"
            checked={outstanding === "true"}
            onChange={(e) =>
              updateParams("outstanding", e.target.checked ? "true" : "")
            }
            className="rounded border-border text-orange-500 focus:ring-orange-500/20"
          />
          Outstanding only
        </label>
      </div>
    </div>
  );
}
