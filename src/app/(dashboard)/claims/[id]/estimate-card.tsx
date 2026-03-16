"use client";

import { useState } from "react";
import { Calculator, Info } from "lucide-react";
import { saveEstimate } from "./actions";

interface EstimateCardProps {
  claimId: string;
  estimatedReimbursement: number | null;
  estimatedPatientResponsibility: number | null;
  confidenceLabel: string | null;
  notes: string | null;
  estimateSource: string | null;
  oonCoverageStatus: "supported" | "unlikely" | "unknown";
  oonWarning: string | null;
}

export function EstimateCard({
  claimId,
  estimatedReimbursement,
  estimatedPatientResponsibility,
  confidenceLabel,
  notes,
  estimateSource,
  oonCoverageStatus,
  oonWarning,
}: EstimateCardProps) {
  const hasEstimate =
    estimatedReimbursement != null || estimatedPatientResponsibility != null;

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reimbursement, setReimbursement] = useState(
    estimatedReimbursement?.toString() ?? ""
  );
  const [patientCost, setPatientCost] = useState(
    estimatedPatientResponsibility?.toString() ?? ""
  );
  const [confidence, setConfidence] = useState(confidenceLabel ?? "");
  const [estimateNotes, setEstimateNotes] = useState(notes ?? "");

  async function handleSave() {
    setSaving(true);
    const result = await saveEstimate(
      claimId,
      {
        estimated_reimbursement_amount: reimbursement
          ? parseFloat(reimbursement)
          : null,
        estimated_patient_responsibility: patientCost
          ? parseFloat(patientCost)
          : null,
        estimate_confidence_label: confidence || null,
        estimate_notes: estimateNotes || null,
      },
      !hasEstimate
    );
    setSaving(false);
    if (result.success) {
      setEditing(false);
    }
  }

  if (editing) {
    return (
      <>
        <div className="flex items-center gap-2 mb-3">
          <Calculator className="h-4 w-4 text-muted" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Reimbursement Estimate
          </h2>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Est. Insurance Reimbursement
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={reimbursement}
              onChange={(e) => setReimbursement(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Est. Patient Cost
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={patientCost}
              onChange={(e) => setPatientCost(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Confidence
            </label>
            <select
              value={confidence}
              onChange={(e) => setConfidence(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            >
              <option value="">Select...</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Notes
            </label>
            <textarea
              value={estimateNotes}
              onChange={(e) => setEstimateNotes(e.target.value)}
              placeholder="Optional notes..."
              rows={2}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 resize-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 rounded-lg bg-orange-500 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              onClick={() => {
                setEditing(false);
                setReimbursement(estimatedReimbursement?.toString() ?? "");
                setPatientCost(
                  estimatedPatientResponsibility?.toString() ?? ""
                );
                setConfidence(confidenceLabel ?? "");
                setEstimateNotes(notes ?? "");
              }}
              className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface"
            >
              Cancel
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-muted" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Reimbursement Estimate
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {hasEstimate && estimateSource && (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                estimateSource === "benchmark"
                  ? "bg-emerald-50 text-emerald-700"
                  : estimateSource === "medicare"
                    ? "bg-blue-50 text-blue-700"
                    : estimateSource === "auto"
                      ? "bg-gray-100 text-gray-600"
                      : "bg-gray-100 text-gray-700"
              }`}
            >
              {estimateSource === "benchmark"
                ? "Observed Outcomes"
                : estimateSource === "medicare"
                  ? "Medicare Benchmark"
                  : estimateSource === "auto"
                    ? "Standard Rates"
                    : "Manual"}
            </span>
          )}
          <button
            onClick={() => setEditing(true)}
            className="text-xs font-medium text-orange-600 hover:text-orange-700 transition-colors"
          >
            {hasEstimate
              ? estimateSource === "manual" || estimateSource === "auto"
                ? "Edit"
                : "Override"
              : "Add"}
          </button>
        </div>
      </div>

      {hasEstimate ? (
        <dl className="space-y-3">
          {estimatedReimbursement != null && (
            <div className="flex items-center justify-between">
              <dt className="text-sm text-muted">Est. Reimbursement</dt>
              <dd className="text-sm font-medium text-green-700">
                ${Number(estimatedReimbursement).toFixed(2)}
              </dd>
            </div>
          )}
          {estimatedPatientResponsibility != null && (
            <div className="flex items-center justify-between">
              <dt className="text-sm text-muted">Est. Patient Cost</dt>
              <dd className="text-sm font-medium text-foreground">
                ${Number(estimatedPatientResponsibility).toFixed(2)}
              </dd>
            </div>
          )}
          {confidenceLabel && (
            <div className="flex items-center justify-between">
              <dt className="text-sm text-muted">Confidence</dt>
              <dd>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                    confidenceLabel === "High"
                      ? "bg-green-50 text-green-700"
                      : confidenceLabel === "Medium"
                        ? "bg-yellow-50 text-yellow-700"
                        : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {confidenceLabel}
                </span>
              </dd>
            </div>
          )}
          {notes && (
            <div className="border-t border-border pt-3">
              <p className="text-xs text-muted">{notes}</p>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border pt-3">
            <dt className="text-sm text-muted">OON Coverage</dt>
            <dd>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                  oonCoverageStatus === "supported"
                    ? "bg-green-50 text-green-700"
                    : oonCoverageStatus === "unlikely"
                      ? "bg-amber-50 text-amber-700"
                      : "bg-gray-100 text-gray-600"
                }`}
              >
                {oonCoverageStatus === "supported"
                  ? "Likely supported"
                  : oonCoverageStatus === "unlikely"
                    ? "May not be included"
                    : "Unknown"}
              </span>
            </dd>
          </div>
          {oonWarning && (
            <div className="flex gap-1.5 mt-1">
              <Info className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />
              <p className="text-[11px] text-muted">{oonWarning}</p>
            </div>
          )}
        </dl>
      ) : (
        <p className="text-sm text-muted">No estimate added yet.</p>
      )}
    </>
  );
}
