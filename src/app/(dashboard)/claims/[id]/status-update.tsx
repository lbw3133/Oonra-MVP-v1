"use client";

import { useState } from "react";
import { ClaimStatus } from "@/lib/types";
import { updateClaimStatus } from "./actions";

const VALID_TRANSITIONS: Record<ClaimStatus, ClaimStatus[]> = {
  draft: ["sent_to_patient"],
  sent_to_patient: ["patient_submitted", "denied"],
  patient_submitted: ["processing", "reimbursed", "denied"],
  submitted: ["processing", "denied"],
  processing: ["insurance_paid", "reimbursed", "denied"],
  insurance_paid: ["patient_paid", "reimbursed"],
  patient_paid: ["reimbursed"],
  denied: ["processing"],
  reimbursed: [],
};

const STATUS_LABELS: Record<ClaimStatus, string> = {
  draft: "Draft",
  sent_to_patient: "Sent to Patient",
  patient_submitted: "Submitted by Patient",
  submitted: "Sent to Patient",
  processing: "Payer Reviewing",
  insurance_paid: "Insurance Paid",
  patient_paid: "Patient Received",
  reimbursed: "Fully Reimbursed",
  denied: "Denied",
};

export function StatusUpdate({
  claimId,
  currentStatus,
}: {
  claimId: string;
  currentStatus: ClaimStatus;
}) {
  const [status, setStatus] = useState(currentStatus);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const validNext = VALID_TRANSITIONS[status] ?? [];

  async function handleChange(newStatus: ClaimStatus) {
    // Confirm destructive/irreversible transitions
    if (newStatus === "denied") {
      if (!confirm("Mark this claim as denied? This is typically irreversible."))
        return;
    }
    if (newStatus === "processing" && status === "denied") {
      if (
        !confirm(
          "Re-open this claim for processing? This will move it out of Denied status."
        )
      )
        return;
    }

    setPending(true);
    setFeedback(null);

    const result = await updateClaimStatus(claimId, newStatus);

    if (result.error) {
      setFeedback({ type: "error", message: result.error });
    } else {
      setStatus(newStatus);
      setFeedback({ type: "success", message: "Status updated." });
      setTimeout(() => setFeedback(null), 3000);
    }
    setPending(false);
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-foreground">
        Update Status
      </label>
      {validNext.length === 0 ? (
        <p className="text-sm text-muted">No status changes available.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {validNext.map((nextStatus) => (
            <button
              key={nextStatus}
              onClick={() => handleChange(nextStatus)}
              disabled={pending}
              className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-foreground disabled:opacity-50"
            >
              {STATUS_LABELS[nextStatus]}
            </button>
          ))}
        </div>
      )}
      {feedback && (
        <p
          className={`text-sm ${feedback.type === "success" ? "text-green-700" : "text-red-700"}`}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}
