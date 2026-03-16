"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle } from "lucide-react";
import { recordDenial, updateDenial, submitAppeal } from "./actions";
import type { ClaimDenial } from "@/lib/types";

export function DenialCard({
  claimId,
  denial,
}: {
  claimId: string;
  denial: ClaimDenial | null;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isNew = !denial;
  const showForm = isNew || editing;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const formData = new FormData(e.currentTarget);

    const result = isNew
      ? await recordDenial(claimId, formData)
      : await updateDenial(denial!.id, claimId, formData);

    if (result.error) {
      setError(result.error);
    } else {
      setEditing(false);
    }
    setSaving(false);
  }

  async function handleAppeal() {
    if (!denial) return;
    setSaving(true);
    setError(null);
    const result = await submitAppeal(denial.id, claimId);
    if (result.error) setError(result.error);
    setSaving(false);
  }

  const isOverdue =
    denial?.appeal_deadline &&
    !denial.appeal_submitted_at &&
    new Date(denial.appeal_deadline) < new Date();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Denial
        </h2>
        {denial && !editing && (
          <button
            onClick={() => setEditing(true)}
            className="text-xs font-medium text-orange-600 hover:text-orange-700"
          >
            Edit
          </button>
        )}
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      {showForm ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted uppercase tracking-wider">
              Denial Reason
            </label>
            <input
              name="denial_reason"
              type="text"
              required
              defaultValue={denial?.denial_reason ?? ""}
              placeholder="e.g. Authorization required"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted uppercase tracking-wider">
              Denial Code
            </label>
            <input
              name="denial_code"
              type="text"
              defaultValue={denial?.denial_code ?? ""}
              placeholder="Optional"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted uppercase tracking-wider">
              Denial Date
            </label>
            <input
              name="denial_date"
              type="date"
              required
              defaultValue={denial?.denial_date ?? ""}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted uppercase tracking-wider">
              Appeal Deadline
            </label>
            <input
              name="appeal_deadline"
              type="date"
              defaultValue={denial?.appeal_deadline ?? ""}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
            />
          </div>
          {!isNew && (
            <div>
              <label className="text-xs font-medium text-muted uppercase tracking-wider">
                Appeal Notes
              </label>
              <textarea
                name="appeal_notes"
                rows={2}
                defaultValue={denial?.appeal_notes ?? ""}
                placeholder="Notes about the appeal..."
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 resize-none"
              />
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {saving ? "Saving..." : isNew ? "Record Denial" : "Save"}
            </button>
            {!isNew && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-xs text-muted hover:text-foreground"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : denial ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                {denial.denial_reason}
              </p>
              <p className="text-xs text-muted">
                {denial.denial_code && (
                  <span className="font-mono">{denial.denial_code} &middot; </span>
                )}
                {new Date(denial.denial_date).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>

          {denial.appeal_deadline && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted">Appeal deadline</span>
              <span
                className={`text-xs font-medium ${isOverdue ? "text-red-600" : "text-foreground"}`}
              >
                {new Date(denial.appeal_deadline).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
                {isOverdue && " (overdue)"}
              </span>
            </div>
          )}

          {denial.appeal_notes && (
            <p className="text-xs text-muted">{denial.appeal_notes}</p>
          )}

          {denial.appeal_submitted_at ? (
            <div className="flex items-center gap-2 pt-2 border-t border-border">
              <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
              <p className="text-sm text-foreground">
                Appeal submitted on{" "}
                {new Date(denial.appeal_submitted_at).toLocaleDateString(
                  "en-US",
                  { month: "short", day: "numeric", year: "numeric" }
                )}
              </p>
            </div>
          ) : (
            <div className="pt-2 border-t border-border">
              <button
                onClick={handleAppeal}
                disabled={saving}
                className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {saving ? "Submitting..." : "Mark Appeal Submitted"}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
