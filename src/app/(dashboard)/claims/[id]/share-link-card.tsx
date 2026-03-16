"use client";

import { useState } from "react";
import { Link2, Check } from "lucide-react";

export function ShareLinkCard({ publicToken }: { publicToken: string }) {
  const [copied, setCopied] = useState(false);

  const trackingUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/claim/${publicToken}`
      : `/claim/${publicToken}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
    }
  }

  return (
    <>
      <div className="flex items-center gap-2 mb-3">
        <Link2 className="h-4 w-4 text-muted" />
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Share with Patient
        </h2>
      </div>
      <p className="text-xs text-muted mb-3">
        Send this link to the patient so they can track their reimbursement
        status.
      </p>
      <div className="flex items-center gap-2">
        <input
          type="text"
          readOnly
          value={trackingUrl}
          className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted font-mono truncate"
        />
        <button
          onClick={handleCopy}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-orange-600"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Copied
            </>
          ) : (
            <>
              <Link2 className="h-3.5 w-3.5" />
              Copy
            </>
          )}
        </button>
      </div>
    </>
  );
}
