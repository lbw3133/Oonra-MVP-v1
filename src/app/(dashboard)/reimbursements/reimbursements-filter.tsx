"use client";

import { useRouter, usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

interface ReimbursementsFilterProps {
  payers: string[];
  currentPayer: string;
  currentFrom: string;
  currentTo: string;
}

export function ReimbursementsFilter({
  payers,
  currentPayer,
  currentFrom,
  currentTo,
}: ReimbursementsFilterProps) {
  const router = useRouter();
  const pathname = usePathname();

  function updateFilter(key: string, value: string) {
    const params = new URLSearchParams();
    if (key === "payer" ? value : currentPayer)
      params.set("payer", key === "payer" ? value : currentPayer);
    if (key === "from" ? value : currentFrom)
      params.set("from", key === "from" ? value : currentFrom);
    if (key === "to" ? value : currentTo)
      params.set("to", key === "to" ? value : currentTo);

    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function clearFilters() {
    router.push(pathname);
  }

  const hasFilters = currentPayer || currentFrom || currentTo;

  const selectClass =
    "appearance-none rounded-lg border border-border bg-background px-3 py-2 pr-8 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";
  const inputClass =
    "rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative">
        <select
          value={currentPayer}
          onChange={(e) => updateFilter("payer", e.target.value)}
          className={selectClass}
        >
          <option value="">All payers</option>
          {payers.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
      </div>

      <input
        type="date"
        value={currentFrom}
        onChange={(e) => updateFilter("from", e.target.value)}
        placeholder="From"
        className={inputClass}
      />
      <span className="text-sm text-muted">to</span>
      <input
        type="date"
        value={currentTo}
        onChange={(e) => updateFilter("to", e.target.value)}
        placeholder="To"
        className={inputClass}
      />

      {hasFilters && (
        <button
          onClick={clearFilters}
          className="text-sm text-muted hover:text-foreground transition-colors"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
