"use client";

import { useState } from "react";
import { Copy, Check, Code, Eye, BarChart3, Link2 } from "lucide-react";
import { updateWidgetSettings, type WidgetStats } from "./actions";

interface WidgetEmbedProps {
  clinicId: string;
  clinicName: string;
  appOrigin: string;
  widgetSettings: {
    booking_url: string | null;
    cta_label: string | null;
  };
  stats: WidgetStats;
  canEdit: boolean;
}

export function WidgetEmbed({
  clinicId,
  clinicName,
  appOrigin,
  widgetSettings,
  stats,
  canEdit,
}: WidgetEmbedProps) {
  const [copied, setCopied] = useState(false);
  const [width, setWidth] = useState("400");
  const [height, setHeight] = useState("700");

  // CTA settings form state
  const [bookingUrl, setBookingUrl] = useState(
    widgetSettings.booking_url ?? ""
  );
  const [ctaLabel, setCtaLabel] = useState(widgetSettings.cta_label ?? "");
  const [settingsPending, setSettingsPending] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const widgetUrl = `${appOrigin}/widget/estimate?clinic=${clinicId}`;
  const embedCode = `<iframe src="${widgetUrl}" width="${width}" height="${height}" frameborder="0" style="border: 1px solid #e5e5e5; border-radius: 12px;" title="${clinicName} — Insurance Estimate"></iframe>`;

  async function handleCopy() {
    await navigator.clipboard.writeText(embedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSaveSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSettingsPending(true);
    setSettingsMessage(null);

    const formData = new FormData(e.currentTarget);
    const result = await updateWidgetSettings(formData);

    if (result?.error) {
      setSettingsMessage({ type: "error", text: result.error });
    } else {
      setSettingsMessage({ type: "success", text: "Settings saved." });
    }
    setSettingsPending(false);
  }

  const hasStats = stats.views > 0 || stats.estimates > 0;
  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Widget Performance */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="h-5 w-5 text-orange-500" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Widget Performance
          </h2>
          <span className="text-xs text-muted ml-auto">Last 30 days</span>
        </div>
        {hasStats ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted">Views</p>
              <p className="text-2xl font-bold text-foreground">
                {stats.views}
              </p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted">Estimates</p>
              <p className="text-2xl font-bold text-foreground">
                {stats.estimates}
              </p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted">CTA Clicks</p>
              <p className="text-2xl font-bold text-foreground">
                {stats.ctaClicks}
              </p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted">Conversion</p>
              <p className="text-2xl font-bold text-foreground">
                {stats.conversionRate}%
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">
            No widget activity yet. Embed the widget on your website to start tracking.
          </p>
        )}
      </div>

      {/* CTA Settings */}
      {canEdit && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-4">
            <Link2 className="h-5 w-5 text-orange-500" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              Call-to-Action Settings
            </h2>
          </div>
          <p className="text-sm text-muted mb-4">
            Configure the button patients see after getting an estimate.
          </p>

          {settingsMessage && (
            <div
              className={`rounded-lg px-4 py-3 text-sm mb-4 ${
                settingsMessage.type === "success"
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {settingsMessage.text}
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Booking / Contact URL
              </label>
              <input
                type="text"
                name="booking_url"
                value={bookingUrl}
                onChange={(e) => setBookingUrl(e.target.value)}
                placeholder="https://your-website.com/book"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-muted">
                If set, the CTA button links directly to this URL. Otherwise, it sends a message to your page.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Button Text
              </label>
              <input
                type="text"
                name="cta_label"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder={`e.g. Book Now, Contact ${clinicName}`}
                maxLength={50}
                className={inputClass}
              />
              <p className="mt-1 text-xs text-muted">
                Custom label for the CTA button. Leave blank for the default.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={settingsPending}
                className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {settingsPending ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Instructions */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2 mb-3">
          <Code className="h-5 w-5 text-orange-500" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Website Widget
          </h2>
        </div>
        <p className="text-sm text-muted mb-4">
          Add an insurance reimbursement estimator to your website. Patients can check their
          expected reimbursement before booking an appointment.
        </p>
        <ol className="text-sm text-muted space-y-2 list-decimal list-inside">
          <li>Copy the embed code below</li>
          <li>Paste it into your website&apos;s booking or services page</li>
          <li>The widget shows your clinic name and a CTA button after estimates</li>
        </ol>
        {!widgetSettings.booking_url && (
          <p className="text-xs text-muted mt-3">
            Tip: Listen for <code className="rounded bg-gray-100 px-1 py-0.5 text-xs">oonra:book</code> messages
            from the iframe to trigger your booking flow when patients click the contact button.
          </p>
        )}
      </div>

      {/* Size controls */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <h3 className="text-sm font-medium text-foreground mb-4">Widget Size</h3>
        <div className="flex gap-4">
          <div>
            <label className="block text-xs text-muted mb-1">Width (px)</label>
            <input
              type="number"
              value={width}
              onChange={(e) => setWidth(e.target.value)}
              min="300"
              max="800"
              className="w-24 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Height (px)</label>
            <input
              type="number"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              min="500"
              max="1000"
              className="w-24 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
        </div>
      </div>

      {/* Embed code */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Code className="h-4 w-4 text-muted" />
            <h3 className="text-sm font-medium text-foreground">Embed Code</h3>
          </div>
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-orange-600"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Code
              </>
            )}
          </button>
        </div>
        <pre className="rounded-lg bg-gray-900 text-gray-100 p-4 text-xs overflow-x-auto whitespace-pre-wrap break-all font-mono">
          {embedCode}
        </pre>
      </div>

      {/* Live preview */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2 mb-4">
          <Eye className="h-4 w-4 text-muted" />
          <h3 className="text-sm font-medium text-foreground">Live Preview</h3>
        </div>
        <div className="flex justify-center bg-gray-50 rounded-lg p-6 overflow-x-auto">
          <iframe
            src={`/widget/estimate?clinic=${clinicId}`}
            width={width}
            height={height}
            style={{ border: "1px solid #e5e5e5", borderRadius: "12px", maxWidth: "100%" }}
            title={`${clinicName} — Insurance Estimate`}
          />
        </div>
      </div>
    </div>
  );
}
