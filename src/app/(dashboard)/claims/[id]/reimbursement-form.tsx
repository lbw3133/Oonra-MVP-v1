"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { createReimbursement } from "./actions";

export function ReimbursementForm({ claimId }: { claimId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    formData.set("claim_id", claimId);
    const result = await createReimbursement(formData);

    if (result.error) {
      setError(result.error);
    } else {
      setIsOpen(false);
      (e.target as HTMLFormElement).reset();
    }
    setPending(false);
  }

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface"
      >
        <Plus className="h-4 w-4" />
        Record Insurance Payment
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-border bg-background p-4 space-y-4"
    >
      {error && (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="amount"
            className="block text-sm font-medium text-foreground mb-1"
          >
            Amount ($)
          </label>
          <input
            type="number"
            id="amount"
            name="amount"
            required
            min="0"
            step="0.01"
            placeholder="0.00"
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>
        <div>
          <label
            htmlFor="paid_date"
            className="block text-sm font-medium text-foreground mb-1"
          >
            Paid Date
          </label>
          <input
            type="date"
            id="paid_date"
            name="paid_date"
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>
        <div>
          <label
            htmlFor="notes"
            className="block text-sm font-medium text-foreground mb-1"
          >
            Note (optional)
          </label>
          <input
            type="text"
            id="notes"
            name="notes"
            placeholder="e.g. EOB-2025-001"
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-orange-500 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
        >
          {pending ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={() => {
            setIsOpen(false);
            setError(null);
          }}
          className="rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
