"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { updateDraftClaim, deleteDraftClaim } from "./actions";
import { CptCodeInput } from "@/components/cpt-code-input";

interface DraftEditCardProps {
  claimId: string;
  claim: {
    cpt_code: string;
    diagnosis_code: string;
    charge_amount: number;
    date_of_service: string;
    place_of_service: string | null;
    service_units: number | null;
    rendering_provider_name: string | null;
    rendering_provider_npi: string | null;
    modifiers: string | null;
    notes: string | null;
  };
}

export function DraftEditCard({ claimId, claim }: DraftEditCardProps) {
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    const result = await updateDraftClaim(claimId, formData);

    if (result?.error) {
      setMessage({ type: "error", text: result.error });
    } else {
      setMessage({ type: "success", text: "Claim updated." });
      setEditing(false);
    }
    setPending(false);
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";

  if (!editing) {
    return (
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Edit Draft
          </h2>
          <button
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 text-sm text-orange-600 hover:text-orange-700 font-medium"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
        </div>
        <p className="text-sm text-muted">
          This claim is still a draft. Click Edit to update claim details before submitting.
        </p>
        <div className="mt-3 pt-3 border-t border-border">
          <button
            onClick={async () => {
              if (!confirm("Delete this draft claim? This cannot be undone.")) return;
              setDeleting(true);
              const result = await deleteDraftClaim(claimId);
              if (result?.error) {
                setMessage({ type: "error", text: result.error });
                setDeleting(false);
              }
            }}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700 font-medium disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleting ? "Deleting..." : "Delete Draft"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-3">
        Edit Draft
      </h2>

      {message && (
        <div
          className={`rounded-lg px-3 py-2 text-sm mb-3 ${
            message.type === "success"
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="edit_cpt_code" className="block text-xs font-medium text-muted mb-1">
            CPT Code
          </label>
          <CptCodeInput
            id="edit_cpt_code"
            name="cpt_code"
            defaultValue={claim.cpt_code}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit_diagnosis_code" className="block text-xs font-medium text-muted mb-1">
              Diagnosis Code
            </label>
            <input
              type="text"
              id="edit_diagnosis_code"
              name="diagnosis_code"
              defaultValue={claim.diagnosis_code}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-muted">ICD-10, e.g. F41.1</p>
          </div>
          <div>
            <label htmlFor="edit_modifiers" className="block text-xs font-medium text-muted mb-1">
              Modifiers
            </label>
            <input
              type="text"
              id="edit_modifiers"
              name="modifiers"
              defaultValue={claim.modifiers ?? ""}
              placeholder="e.g. 95, HO"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-muted">e.g. 95 = telehealth, HO = master&apos;s-level</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit_charge_amount" className="block text-xs font-medium text-muted mb-1">
              Charge Amount ($)
            </label>
            <input
              type="number"
              id="edit_charge_amount"
              name="charge_amount"
              defaultValue={Number(claim.charge_amount)}
              min="0"
              step="0.01"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="edit_date_of_service" className="block text-xs font-medium text-muted mb-1">
              Date of Service
            </label>
            <input
              type="date"
              id="edit_date_of_service"
              name="date_of_service"
              defaultValue={claim.date_of_service}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit_place_of_service" className="block text-xs font-medium text-muted mb-1">
              Place of Service
            </label>
            <select
              id="edit_place_of_service"
              name="place_of_service"
              defaultValue={claim.place_of_service ?? "11"}
              className={inputClass}
            >
              <option value="11">11 — Office</option>
              <option value="02">02 — Telehealth</option>
              <option value="10">10 — Telehealth (home)</option>
              <option value="12">12 — Patient Home</option>
              <option value="21">21 — Inpatient Hospital</option>
              <option value="22">22 — Outpatient Hospital</option>
              <option value="23">23 — Emergency Room</option>
              <option value="49">49 — Independent Clinic</option>
              <option value="53">53 — Community MHC</option>
            </select>
          </div>
          <div>
            <label htmlFor="edit_service_units" className="block text-xs font-medium text-muted mb-1">
              Units
            </label>
            <input
              type="number"
              id="edit_service_units"
              name="service_units"
              defaultValue={claim.service_units ?? 1}
              min="1"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit_rendering_provider_name" className="block text-xs font-medium text-muted mb-1">
              Rendering Provider
            </label>
            <input
              type="text"
              id="edit_rendering_provider_name"
              name="rendering_provider_name"
              defaultValue={claim.rendering_provider_name ?? ""}
              placeholder="Optional"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="edit_rendering_provider_npi" className="block text-xs font-medium text-muted mb-1">
              Provider NPI
            </label>
            <input
              type="text"
              id="edit_rendering_provider_npi"
              name="rendering_provider_npi"
              defaultValue={claim.rendering_provider_npi ?? ""}
              placeholder="Optional"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-muted">10 digits</p>
          </div>
        </div>

        <div>
          <label htmlFor="edit_notes" className="block text-xs font-medium text-muted mb-1">
            Notes
          </label>
          <textarea
            id="edit_notes"
            name="notes"
            rows={2}
            defaultValue={claim.notes ?? ""}
            className={`${inputClass} resize-none`}
          />
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-orange-500 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
          >
            {pending ? "Saving..." : "Save Changes"}
          </button>
          <button
            type="button"
            onClick={() => { setEditing(false); setMessage(null); }}
            className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-background"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
