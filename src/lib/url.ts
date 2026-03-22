/**
 * Returns the canonical app URL for the current environment.
 *
 * - In production: uses NEXT_PUBLIC_APP_URL (e.g. https://www.oonra.com)
 * - In development: falls back to http://localhost:3000
 *
 * Always returns a URL without a trailing slash.
 */
export function getAppUrl(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}
