"use client";

import { useState } from "react";
import { updateNotificationPreferences } from "./actions";

interface NotificationFormProps {
  preferences: {
    notify_on_submission: boolean;
    notify_on_reimbursement: boolean;
    notify_on_denial: boolean;
    reminder_days_after_visit: number;
  };
}

export function NotificationForm({ preferences }: NotificationFormProps) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    const result = await updateNotificationPreferences(formData);

    if (result?.error) {
      setMessage({ type: "error", text: result.error });
    } else {
      setMessage({ type: "success", text: "Preferences saved." });
    }
    setPending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            message.type === "success"
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface p-6 space-y-6">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Email Notifications
        </h2>
        <p className="text-sm text-muted">
          Choose which events trigger patient notification emails.
        </p>

        <div className="space-y-4">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="notify_on_submission"
              defaultChecked={preferences.notify_on_submission}
              className="h-4 w-4 rounded border-border text-orange-500 focus:ring-orange-500"
            />
            <div>
              <p className="text-sm font-medium text-foreground">
                Claim packet sent
              </p>
              <p className="text-xs text-muted">
                Notify the patient when their claim packet is ready for them to submit to insurance.
              </p>
            </div>
          </label>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="notify_on_reimbursement"
              defaultChecked={preferences.notify_on_reimbursement}
              className="h-4 w-4 rounded border-border text-orange-500 focus:ring-orange-500"
            />
            <div>
              <p className="text-sm font-medium text-foreground">
                Reimbursement received
              </p>
              <p className="text-xs text-muted">
                Notify the patient when an insurance payment is recorded.
              </p>
            </div>
          </label>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="notify_on_denial"
              defaultChecked={preferences.notify_on_denial}
              className="h-4 w-4 rounded border-border text-orange-500 focus:ring-orange-500"
            />
            <div>
              <p className="text-sm font-medium text-foreground">
                Claim denial
              </p>
              <p className="text-xs text-muted">
                Notify the patient when a claim is denied.
              </p>
            </div>
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6 space-y-4">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Reminders
        </h2>
        <div>
          <label
            htmlFor="reminder_days"
            className="block text-sm font-medium text-foreground mb-1.5"
          >
            First reminder after visit (days)
          </label>
          <input
            type="number"
            id="reminder_days"
            name="reminder_days_after_visit"
            min={1}
            max={90}
            defaultValue={preferences.reminder_days_after_visit}
            className="w-24 rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
          <p className="mt-1 text-xs text-muted">
            Days after a visit to send the first submission reminder (1–90).
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Saving..." : "Save Preferences"}
        </button>
      </div>
    </form>
  );
}
