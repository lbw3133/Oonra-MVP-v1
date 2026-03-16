"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function ClaimPortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6">
      <div className="max-w-md w-full text-center">
        <div className="rounded-xl border border-border bg-surface p-8">
          <h2 className="text-lg font-semibold text-foreground mb-2">
            Something went wrong
          </h2>
          <p className="text-sm text-muted mb-6">
            We couldn&apos;t load your claim details. Please try again or
            contact your provider if the problem continues.
          </p>
          <button
            onClick={reset}
            className="rounded-lg bg-orange-500 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600"
          >
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
