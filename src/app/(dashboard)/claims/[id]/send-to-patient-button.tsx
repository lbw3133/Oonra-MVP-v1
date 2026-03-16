"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { sendToPatient } from "./actions";

export function SendToPatientButton({
  claimId,
  ready,
  sentAt,
}: {
  claimId: string;
  ready: boolean;
  sentAt: string | null;
}) {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  if (sentAt) {
    return (
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Sent to Patient
        </h2>
        <p className="text-sm text-muted">
          Sent on{" "}
          {new Date(sentAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </p>
        <p className="text-xs text-muted">
          The patient has been notified and can now submit this claim to their
          insurance.
        </p>
        <button
          onClick={handleSend}
          disabled={pending}
          className="mt-2 inline-flex items-center gap-1.5 text-sm text-orange-600 hover:text-orange-700 font-medium disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          {pending ? "Resending..." : "Resend to patient"}
        </button>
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

  async function handleSend() {
    if (
      !confirm(
        "Send this claim to the patient? They will receive an email with instructions to submit to their insurance."
      )
    )
      return;

    setPending(true);
    setFeedback(null);

    const result = await sendToPatient(claimId);

    if (result.error) {
      setFeedback({ type: "error", message: result.error });
    } else {
      setFeedback({
        type: "success",
        message: "Claim sent to patient successfully.",
      });
    }
    setPending(false);
  }

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
        Send to Patient
      </h2>
      <p className="text-xs text-muted">
        Send this claim to the patient so they can submit it to their insurance
        for reimbursement.
      </p>
      <button
        onClick={handleSend}
        disabled={pending || !ready}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Send className="h-4 w-4" />
        {pending ? "Sending..." : "Send Reimbursement Claim"}
      </button>
      {!ready && (
        <p className="text-xs text-amber-600">
          Complete all readiness checks before sending.
        </p>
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
