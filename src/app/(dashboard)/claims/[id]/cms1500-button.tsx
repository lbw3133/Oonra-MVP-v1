"use client";

import { useState } from "react";
import { FileText } from "lucide-react";

export function CMS1500Button({
  claimId,
  ready,
  missingFields,
}: {
  claimId: string;
  ready: boolean;
  missingFields: string[];
}) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload() {
    setDownloading(true);
    setError(null);

    try {
      const res = await fetch(`/api/claims/${claimId}/cms1500`);

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        if (body?.missing) {
          setError(`Missing: ${body.missing.join(", ")}`);
        } else {
          setError(body?.error || "Failed to generate CMS-1500");
        }
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `CMS-1500-${claimId.slice(0, 8).toUpperCase()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Failed to generate CMS-1500");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div>
      {ready ? (
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface disabled:opacity-50"
        >
          <FileText className="h-4 w-4" />
          {downloading ? "Generating..." : "Download CMS-1500"}
        </button>
      ) : (
        <div>
          <p className="text-sm text-muted mb-2">
            CMS-1500 requires:
          </p>
          <ul className="space-y-1">
            {missingFields.map((field) => (
              <li key={field} className="text-xs text-red-600">
                &bull; {field}
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && (
        <p className="mt-2 text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}
