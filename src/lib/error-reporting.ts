import * as Sentry from "@sentry/nextjs";

/**
 * Report an error to Sentry. Safe to call even when Sentry is not configured.
 */
export function captureException(error: unknown, context?: Record<string, unknown>) {
  try {
    if (context) {
      Sentry.withScope((scope) => {
        scope.setExtras(context);
        Sentry.captureException(error);
      });
    } else {
      Sentry.captureException(error);
    }
  } catch {
    // Sentry not initialized — silently ignore
  }
}
