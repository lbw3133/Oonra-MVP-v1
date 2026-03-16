"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { createClaim } from "./actions";
import { CptCodeInput } from "@/components/cpt-code-input";

interface Patient {
  id: string;
  first_name: string;
  last_name: string;
  insurance_payer: string | null;
  consent_signed: boolean;
}

interface PayerOption {
  id: string;
  name: string;
}

export function ClaimForm({
  patients,
  payers,
  initialPatientId,
}: {
  patients: Patient[];
  payers: PayerOption[];
  initialPatientId?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState(
    initialPatientId ?? ""
  );
  const [selectedPayerId, setSelectedPayerId] = useState("");

  const selectedPatient = patients.find((p) => p.id === selectedPatientId);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const result = await createClaim(formData);

    if (result?.error) {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface p-6 space-y-6">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Patient & Insurance
        </h2>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="patient_id"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Patient
            </label>
            {patients.length === 0 ? (
              <div className="text-sm text-muted">
                No patients yet.{" "}
                <Link
                  href="/patients/new"
                  className="text-orange-600 hover:text-orange-700 font-medium"
                >
                  Add a patient
                </Link>{" "}
                first.
              </div>
            ) : (
              <select
                id="patient_id"
                name="patient_id"
                required
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              >
                <option value="">Select a patient</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="payer_id"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Insurance Payer
            </label>
            {payers.length === 0 ? (
              <div className="text-sm text-muted">
                No payers configured.{" "}
                <Link
                  href="/settings/payers"
                  className="text-orange-600 hover:text-orange-700 font-medium"
                >
                  Add payers
                </Link>{" "}
                in settings.
              </div>
            ) : (
              <>
                <select
                  id="payer_id"
                  name="payer_id"
                  required
                  value={selectedPayerId}
                  onChange={(e) => setSelectedPayerId(e.target.value)}
                  key={selectedPatientId}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                >
                  <option value="">Select a payer</option>
                  {payers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="hidden"
                  name="payer"
                  value={payers.find((p) => p.id === selectedPayerId)?.name ?? ""}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {selectedPatient && (!selectedPatient.insurance_payer || !selectedPatient.consent_signed) && (
        <div className="flex items-start gap-3 rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-3">
          <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 shrink-0" />
          <div className="text-sm text-yellow-800">
            {!selectedPatient.insurance_payer && !selectedPatient.consent_signed ? (
              <p>
                This patient is missing insurance information and consent authorization.{" "}
                <Link href={`/patients/${selectedPatient.id}`} className="font-medium underline">
                  Update patient record
                </Link>
              </p>
            ) : !selectedPatient.insurance_payer ? (
              <p>
                This patient has no insurance information on file.{" "}
                <Link href={`/patients/${selectedPatient.id}`} className="font-medium underline">
                  Add insurance details
                </Link>
              </p>
            ) : (
              <p>
                Patient consent has not been recorded.{" "}
                <Link href={`/patients/${selectedPatient.id}`} className="font-medium underline">
                  Record consent
                </Link>
              </p>
            )}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface p-6 space-y-6">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Service Details
        </h2>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cpt_code"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              CPT Code
            </label>
            <CptCodeInput
              id="cpt_code"
              name="cpt_code"
              required
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>

          <div>
            <label
              htmlFor="diagnosis_code"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Diagnosis Code (ICD-10)
            </label>
            <input
              type="text"
              id="diagnosis_code"
              name="diagnosis_code"
              required
              placeholder="e.g. F41.1"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            <p className="mt-1 text-xs text-muted">ICD-10 format, e.g. F41.1 or M54.5</p>
          </div>

          <div>
            <label
              htmlFor="date_of_service"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Date of Service
            </label>
            <input
              type="date"
              id="date_of_service"
              name="date_of_service"
              required
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>

          <div>
            <label
              htmlFor="charge_amount"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Charge Amount ($)
            </label>
            <input
              type="number"
              id="charge_amount"
              name="charge_amount"
              required
              min="0"
              step="0.01"
              placeholder="0.00"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>

          <div>
            <label
              htmlFor="place_of_service"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Place of Service
            </label>
            <select
              id="place_of_service"
              name="place_of_service"
              defaultValue="11"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            >
              <option value="11">11 — Office</option>
              <option value="02">02 — Telehealth</option>
              <option value="10">10 — Telehealth (patient home)</option>
              <option value="12">12 — Patient Home</option>
              <option value="21">21 — Inpatient Hospital</option>
              <option value="22">22 — Outpatient Hospital</option>
              <option value="23">23 — Emergency Room</option>
              <option value="49">49 — Independent Clinic</option>
              <option value="53">53 — Community Mental Health Center</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="service_units"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Units
            </label>
            <input
              type="number"
              id="service_units"
              name="service_units"
              defaultValue={1}
              min="1"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="rendering_provider_name"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Rendering Provider (optional)
            </label>
            <input
              type="text"
              id="rendering_provider_name"
              name="rendering_provider_name"
              placeholder="If different from billing provider"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label
              htmlFor="rendering_provider_npi"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Rendering Provider NPI
            </label>
            <input
              type="text"
              id="rendering_provider_npi"
              name="rendering_provider_npi"
              placeholder="NPI number"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            <p className="mt-1 text-xs text-muted">National Provider Identifier — 10 digits</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="modifiers"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Modifiers (optional)
            </label>
            <input
              type="text"
              id="modifiers"
              name="modifiers"
              placeholder="e.g. 95, HO"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            <p className="mt-1 text-xs text-muted">e.g. 95 = telehealth, HO = master&apos;s-level clinician</p>
          </div>
        </div>

        <div>
          <label
            htmlFor="notes"
            className="block text-sm font-medium text-foreground mb-1.5"
          >
            Notes (optional)
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            placeholder="Any additional notes for this claim..."
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 resize-none"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <Link
          href="/claims"
          className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={pending || patients.length === 0}
          className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Creating..." : "Create Claim"}
        </button>
      </div>
    </form>
  );
}
