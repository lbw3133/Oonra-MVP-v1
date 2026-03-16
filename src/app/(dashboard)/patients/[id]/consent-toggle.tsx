"use client";

import { useState } from "react";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { updateConsent } from "./actions";

export function ConsentToggle({
  patientId,
  signed,
  signedAt,
}: {
  patientId: string;
  signed: boolean;
  signedAt: string | null;
}) {
  const [currentSigned, setCurrentSigned] = useState(signed);
  const [currentSignedAt, setCurrentSignedAt] = useState(signedAt);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleToggle() {
    const newValue = !currentSigned;

    // Confirm before revoking consent
    if (currentSigned && !confirm("Revoke patient consent? This may affect pending claims.")) {
      return;
    }

    setPending(true);
    setError(null);
    const result = await updateConsent(patientId, newValue);

    if (result.error) {
      setError(result.error);
    } else {
      setCurrentSigned(newValue);
      setCurrentSignedAt(newValue ? new Date().toISOString() : null);
    }
    setPending(false);
  }

  return (
    <div>
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-3">
        Authorization
      </h2>
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 ${currentSigned ? "text-green-600" : "text-muted"}`}
        >
          {currentSigned ? (
            <ShieldCheck className="h-5 w-5" />
          ) : (
            <ShieldAlert className="h-5 w-5" />
          )}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-foreground">
            {currentSigned
              ? "Consent obtained"
              : "Consent not yet obtained"}
          </p>
          {currentSigned && currentSignedAt && (
            <p className="text-xs text-muted mt-0.5">
              Recorded{" "}
              {new Date(currentSignedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          )}
          {!currentSigned && (
            <p className="text-xs text-muted mt-0.5">
              Patient authorization is recommended before submitting claims.
            </p>
          )}
        </div>
        <button
          onClick={handleToggle}
          disabled={pending}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50 ${
            currentSigned
              ? "border border-border text-muted hover:text-foreground"
              : "bg-orange-500 text-white hover:bg-orange-600"
          }`}
        >
          {pending
            ? "..."
            : currentSigned
              ? "Revoke"
              : "Record Consent"}
        </button>
      </div>
      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
