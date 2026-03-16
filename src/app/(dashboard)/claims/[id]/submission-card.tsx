"use client";

import { useState } from "react";
import Link from "next/link";
import { FileDown, Send, Info } from "lucide-react";
import { submitClaim } from "./actions";

const submissionMethods = [
  { value: "", label: "Select method..." },
  { value: "portal", label: "Insurance portal" },
  { value: "mail", label: "Mail" },
  { value: "fax", label: "Fax" },
  { value: "other", label: "Other" },
];

export const SUBMISSION_METHOD_LABELS: Record<string, string> = {
  portal: "Insurance Portal",
  mail: "Mail",
  fax: "Fax",
  other: "Other",
};

export function SubmissionCard({
  claimId,
  isDraft,
  ready,
  submittedAt,
  submissionReference,
  submissionMethod,
}: {
  claimId: string;
  isDraft: boolean;
  ready: boolean;
  submittedAt: string | null;
  submissionReference: string | null;
  submissionMethod: string | null;
}) {
  const [pending, setPending] = useState(false);
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSubmit() {
    setPending(true);
    setFeedback(null);

    const result = await submitClaim(
      claimId,
      reference || null,
      method || null
    );

    if (result.error) {
      setFeedback({ type: "error", message: result.error });
    } else {
      setFeedback({ type: "success", message: "Claim marked as submitted." });
      setTimeout(() => setFeedback(null), 3000);
    }
    setPending(false);
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
        Submission
      </h2>

      {submittedAt ? (
        <>
          <div className="space-y-1">
            <p className="text-xs text-muted">Submitted</p>
            <p className="text-sm font-medium text-foreground">
              {new Date(submittedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
            {submissionMethod && (
              <p className="text-xs text-muted">
                Method: {SUBMISSION_METHOD_LABELS[submissionMethod] ?? submissionMethod}
              </p>
            )}
            {submissionReference && (
              <p className="text-xs text-muted font-mono">
                Ref: {submissionReference}
              </p>
            )}
          </div>
          <Link
            href={`/claims/${claimId}/packet`}
            target="_blank"
            className="inline-flex items-center gap-2 text-sm font-medium text-orange-600 hover:text-orange-700"
          >
            <FileDown className="h-3.5 w-3.5" />
            View Submission Packet
          </Link>
        </>
      ) : isDraft ? (
        ready ? (
          <div className="space-y-3">
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5">
              <div className="flex gap-2">
                <Info className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-800">
                  Oonra does not submit claims electronically. Print or download
                  the packet below and submit it to the payer via their portal,
                  mail, or fax.
                </p>
              </div>
            </div>
            <Link
              href={`/claims/${claimId}/packet`}
              target="_blank"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface"
            >
              <FileDown className="h-3.5 w-3.5" />
              Generate Packet
            </Link>
            <div className="border-t border-border pt-3 space-y-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">
                  Submission Method
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className={inputClass}
                >
                  {submissionMethods.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                placeholder="Reference # (optional)"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className={inputClass}
              />
              <button
                onClick={handleSubmit}
                disabled={pending}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-orange-500 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="h-3.5 w-3.5" />
                {pending ? "Submitting..." : "Mark as Submitted"}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">
            Complete the readiness checklist before submitting.
          </p>
        )
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted">
            Submitted: —
          </p>
          <Link
            href={`/claims/${claimId}/packet`}
            target="_blank"
            className="inline-flex items-center gap-2 text-sm font-medium text-orange-600 hover:text-orange-700"
          >
            <FileDown className="h-3.5 w-3.5" />
            View Submission Packet
          </Link>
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
