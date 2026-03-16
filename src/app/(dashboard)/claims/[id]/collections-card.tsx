"use client";

import { useState } from "react";
import { CheckCircle, Circle } from "lucide-react";
import { recordPatientPayment, updateCollectionNotes } from "./actions";

export function CollectionsCard({
  claimId,
  patientPaidAt,
  patientPaidAmount,
  collectionNotes,
}: {
  claimId: string;
  patientPaidAt: string | null;
  patientPaidAmount: number | null;
  collectionNotes: string | null;
}) {
  const [showPatientForm, setShowPatientForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notesSaving, setNotesSaving] = useState(false);
  const [notes, setNotes] = useState(collectionNotes ?? "");
  const [error, setError] = useState<string | null>(null);

  async function handlePatientPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const form = e.currentTarget;
    const amount = parseFloat(new FormData(form).get("amount") as string);
    const paidDate = new FormData(form).get("paid_date") as string;

    if (isNaN(amount) || amount <= 0) {
      setError("Enter a valid amount.");
      setSaving(false);
      return;
    }

    const result = await recordPatientPayment(claimId, amount, paidDate);
    if (result.error) setError(result.error);
    else setShowPatientForm(false);
    setSaving(false);
  }

  async function handleSaveNotes() {
    setNotesSaving(true);
    setError(null);
    const result = await updateCollectionNotes(claimId, notes);
    if (result.error) setError(result.error);
    setNotesSaving(false);
  }

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
        Patient Payments
      </h2>

      {error && <p className="text-sm text-red-700">{error}</p>}

      {/* Patient Payment */}
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          {patientPaidAmount != null ? (
            <CheckCircle className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
          ) : (
            <Circle className="h-4 w-4 text-muted shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">
              Patient Payment
            </p>
            {patientPaidAmount != null ? (
              <p className="text-xs text-muted">
                ${Number(patientPaidAmount).toFixed(2)}
                {patientPaidAt && (
                  <>
                    {" "}
                    &middot;{" "}
                    {new Date(patientPaidAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </>
                )}
              </p>
            ) : (
              <p className="text-xs text-muted">Not recorded</p>
            )}
          </div>
          {!showPatientForm && (
            <button
              onClick={() => setShowPatientForm(true)}
              className="text-xs font-medium text-orange-600 hover:text-orange-700 shrink-0"
            >
              {patientPaidAmount != null ? "Update" : "Record"}
            </button>
          )}
        </div>

        {showPatientForm && (
          <form onSubmit={handlePatientPayment} className="space-y-2 pl-6">
            <input
              name="amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Amount"
              defaultValue={
                patientPaidAmount != null
                  ? Number(patientPaidAmount).toFixed(2)
                  : ""
              }
              required
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
            />
            <input
              name="paid_date"
              type="date"
              defaultValue={
                patientPaidAt
                  ? new Date(patientPaidAt).toISOString().split("T")[0]
                  : ""
              }
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
              <button
                type="button"
                onClick={() => setShowPatientForm(false)}
                className="text-xs text-muted hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Collection Notes */}
      <div className="space-y-2 border-t border-border pt-3">
        <p className="text-xs font-medium text-muted uppercase tracking-wider">
          Notes
        </p>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Payment notes..."
          rows={2}
          className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 resize-none"
        />
        {notes !== (collectionNotes ?? "") && (
          <button
            onClick={handleSaveNotes}
            disabled={notesSaving}
            className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {notesSaving ? "Saving..." : "Save Notes"}
          </button>
        )}
      </div>
    </div>
  );
}
