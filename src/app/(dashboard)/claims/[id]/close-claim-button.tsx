"use client";

import { useState } from "react";
import { CheckCircle } from "lucide-react";
import { updateClaimStatus } from "./actions";

export function CloseClaimButton({ claimId }: { claimId: string }) {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleClose() {
    setPending(true);
    const result = await updateClaimStatus(claimId, "reimbursed");
    if (!result.error) {
      setDone(true);
    }
    setPending(false);
  }

  if (done) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-green-700">
        <CheckCircle className="h-4 w-4" />
        Claim closed
      </p>
    );
  }

  return (
    <button
      onClick={handleClose}
      disabled={pending}
      className="w-full rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
    >
      {pending ? "Closing..." : "Mark as Closed"}
    </button>
  );
}
