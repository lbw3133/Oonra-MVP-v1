"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { duplicateClaim } from "./actions";

export function DuplicateButton({ claimId }: { claimId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDuplicate() {
    if (
      !confirm(
        "Duplicate this claim? A new draft will be created with today's date."
      )
    )
      return;
    setPending(true);
    setError(null);
    const result = await duplicateClaim(claimId);
    if (result?.error) {
      setError(result.error);
      setPending(false);
    }
  }

  return (
    <div>
      <button
        onClick={handleDuplicate}
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface disabled:opacity-50"
      >
        <Copy className="h-4 w-4" />
        {pending ? "Duplicating..." : "Duplicate Claim"}
      </button>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
