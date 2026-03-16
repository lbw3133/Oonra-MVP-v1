"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import {
  updateClinicInfo,
  onboardingCreatePayer,
  onboardingCreatePatient,
  onboardingCreateClaim,
  completeOnboarding,
} from "./actions";

interface Payer {
  id: string;
  name: string;
}

interface Patient {
  id: string;
  first_name: string;
  last_name: string;
}

interface Props {
  clinicId: string;
  clinicName: string;
  clinicNpi: string;
  clinicTaxId: string;
  clinicPhone: string;
  clinicTaxonomyCode: string;
  clinicAddressStreet: string;
  clinicAddressCity: string;
  clinicAddressState: string;
  clinicAddressZip: string;
  existingPayers: Payer[];
  existingPatients: Patient[];
}

const STEPS = [
  "Clinic Details",
  "Add Payer",
  "Add Patient",
  "Create Claim",
];

const CPT_CODES = [
  { code: "97110", label: "97110 — Therapeutic Exercise" },
  { code: "97530", label: "97530 — Therapeutic Activities" },
  { code: "97140", label: "97140 — Manual Therapy" },
  { code: "97012", label: "97012 — Mechanical Traction" },
  { code: "97035", label: "97035 — Ultrasound" },
  { code: "97018", label: "97018 — Paraffin Bath" },
  { code: "97150", label: "97150 — Therapeutic Procedure (Group)" },
  { code: "97116", label: "97116 — Gait Training" },
  { code: "98940", label: "98940 — Chiropractic Manipulation (1-2 regions)" },
  { code: "98941", label: "98941 — Chiropractic Manipulation (3-4 regions)" },
  { code: "98942", label: "98942 — Chiropractic Manipulation (5 regions)" },
  { code: "97010", label: "97010 — Hot/Cold Packs" },
  { code: "97014", label: "97014 — Electrical Stimulation" },
];

export function OnboardingWizard({
  clinicId,
  clinicName,
  clinicNpi,
  clinicTaxId,
  clinicPhone,
  clinicTaxonomyCode,
  clinicAddressStreet,
  clinicAddressCity,
  clinicAddressState,
  clinicAddressZip,
  existingPayers,
  existingPatients,
}: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Track payers and patients created during onboarding
  const [payers, setPayers] = useState<Payer[]>(existingPayers);
  const [patients, setPatients] = useState<Patient[]>(existingPatients);

  async function handleClinicSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = await updateClinicInfo(formData);
    if (result?.error) {
      setError(result.error);
    } else {
      setStep(1);
    }
    setPending(false);
  }

  async function handlePayerSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = await onboardingCreatePayer(formData);
    if (result?.error) {
      setError(result.error);
    } else if (result?.payer) {
      setPayers((prev) => [...prev, result.payer!]);
      setStep(2);
    }
    setPending(false);
  }

  async function handlePatientSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = await onboardingCreatePatient(formData);
    if (result?.error) {
      setError(result.error);
    } else if (result?.patient) {
      setPatients((prev) => [...prev, result.patient!]);
      setStep(3);
    }
    setPending(false);
  }

  async function handleClaimSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = await onboardingCreateClaim(formData);
    if (result?.error) {
      setError(result.error);
    } else {
      router.push("/dashboard");
    }
    setPending(false);
  }

  async function handleSkipFinish() {
    setPending(true);
    setError(null);
    const result = await completeOnboarding();
    if (result?.error) {
      setError(result.error);
      setPending(false);
      return;
    }
    router.push("/dashboard");
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";
  const labelClass = "block text-sm font-medium text-foreground mb-1.5";
  const buttonClass =
    "w-full rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <div>
      {/* Step indicator */}
      <div className="mb-8 flex items-center justify-center gap-2">
        {STEPS.map((label, i) => (
          <div key={label} className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors ${
                i < step
                  ? "bg-green-500 text-white"
                  : i === step
                    ? "bg-orange-500 text-white"
                    : "bg-border text-muted"
              }`}
            >
              {i < step ? <Check className="h-4 w-4" /> : i + 1}
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`h-0.5 w-8 sm:w-12 ${
                  i < step ? "bg-green-500" : "bg-border"
                }`}
              />
            )}
          </div>
        ))}
      </div>

      <div className="text-center mb-6">
        <h1 className="text-xl font-semibold text-foreground">
          {STEPS[step]}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {step === 0 && "Let's set up your clinic information."}
          {step === 1 && "Add an insurance payer you submit claims to."}
          {step === 2 && "Add a patient you'd like to help get reimbursed."}
          {step === 3 && "Submit your first claim for a patient."}
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface p-6">
        {/* Step 1: Clinic Details */}
        {step === 0 && (
          <form onSubmit={handleClinicSubmit} className="space-y-4">
            <div>
              <label htmlFor="clinic_name" className={labelClass}>
                Clinic Name
              </label>
              <input
                id="clinic_name"
                name="clinic_name"
                type="text"
                required
                defaultValue={clinicName}
                className={inputClass}
                placeholder="Clarity Therapy Group"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="npi" className={labelClass}>
                  NPI Number
                </label>
                <input
                  id="npi"
                  name="npi"
                  type="text"
                  defaultValue={clinicNpi}
                  className={inputClass}
                  placeholder="1234567890"
                />
                <p className="mt-1 text-xs text-muted">National Provider Identifier — 10 digits</p>
              </div>
              <div>
                <label htmlFor="tax_id" className={labelClass}>
                  Tax ID (EIN)
                </label>
                <input
                  id="tax_id"
                  name="tax_id"
                  type="text"
                  defaultValue={clinicTaxId}
                  className={inputClass}
                  placeholder="12-3456789"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="phone" className={labelClass}>
                  Phone
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  defaultValue={clinicPhone}
                  className={inputClass}
                  placeholder="(555) 123-4567"
                />
              </div>
              <div>
                <label htmlFor="taxonomy_code" className={labelClass}>
                  Taxonomy Code
                </label>
                <input
                  id="taxonomy_code"
                  name="taxonomy_code"
                  type="text"
                  defaultValue={clinicTaxonomyCode}
                  className={inputClass}
                  placeholder="101YM0800X"
                />
                <p className="mt-1 text-xs text-muted">Provider specialty code, e.g. 101YM0800X</p>
              </div>
            </div>
            <div>
              <label htmlFor="address_street" className={labelClass}>
                Street Address
              </label>
              <input
                id="address_street"
                name="address_street"
                type="text"
                defaultValue={clinicAddressStreet}
                className={inputClass}
                placeholder="123 Main St, Suite 200"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="address_city" className={labelClass}>
                  City
                </label>
                <input
                  id="address_city"
                  name="address_city"
                  type="text"
                  defaultValue={clinicAddressCity}
                  className={inputClass}
                  placeholder="City"
                />
              </div>
              <div>
                <label htmlFor="address_state" className={labelClass}>
                  State
                </label>
                <input
                  id="address_state"
                  name="address_state"
                  type="text"
                  defaultValue={clinicAddressState}
                  maxLength={2}
                  className={`${inputClass} uppercase`}
                  placeholder="ST"
                />
              </div>
              <div>
                <label htmlFor="address_zip" className={labelClass}>
                  ZIP
                </label>
                <input
                  id="address_zip"
                  name="address_zip"
                  type="text"
                  defaultValue={clinicAddressZip}
                  maxLength={10}
                  className={inputClass}
                  placeholder="12345"
                />
              </div>
            </div>
            <button type="submit" disabled={pending} className={buttonClass}>
              {pending ? "Saving..." : "Save & Continue"}
            </button>
          </form>
        )}

        {/* Step 2: Add Payer */}
        {step === 1 && (
          <>
            {payers.length > 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-foreground">
                  You already have {payers.length} payer{payers.length > 1 ? "s" : ""}:
                </p>
                <ul className="space-y-1">
                  {payers.map((p) => (
                    <li key={p.id} className="text-sm text-muted flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-green-500" />
                      {p.name}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-3">
                  <button
                    onClick={() => setStep(2)}
                    className={buttonClass}
                  >
                    Continue
                  </button>
                </div>
                <p className="text-xs text-muted text-center">
                  Or add another payer below
                </p>
              </div>
            ) : null}
            <form
              onSubmit={handlePayerSubmit}
              className={`space-y-4 ${payers.length > 0 ? "mt-4 pt-4 border-t border-border" : ""}`}
            >
              <div>
                <label htmlFor="name" className={labelClass}>
                  Payer Name
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  className={inputClass}
                  placeholder="Aetna, Blue Cross, UnitedHealthcare..."
                />
              </div>
              <div>
                <label htmlFor="claims_address" className={labelClass}>
                  Claims Mailing Address
                </label>
                <input
                  id="claims_address"
                  name="claims_address"
                  type="text"
                  className={inputClass}
                  placeholder="P.O. Box 12345, City, ST 12345"
                />
              </div>
              <div>
                <label htmlFor="portal_url" className={labelClass}>
                  Provider Portal URL
                </label>
                <input
                  id="portal_url"
                  name="portal_url"
                  type="url"
                  className={inputClass}
                  placeholder="https://provider.aetna.com"
                />
              </div>
              <button type="submit" disabled={pending} className={buttonClass}>
                {pending ? "Adding..." : payers.length > 0 ? "Add Payer" : "Add Payer & Continue"}
              </button>
            </form>
          </>
        )}

        {/* Step 3: Add Patient */}
        {step === 2 && (
          <>
            {patients.length > 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-foreground">
                  You already have {patients.length} patient{patients.length > 1 ? "s" : ""}:
                </p>
                <ul className="space-y-1">
                  {patients.map((p) => (
                    <li key={p.id} className="text-sm text-muted flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-green-500" />
                      {p.first_name} {p.last_name}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-3">
                  <button
                    onClick={() => setStep(3)}
                    className={buttonClass}
                  >
                    Continue
                  </button>
                </div>
                <p className="text-xs text-muted text-center">
                  Or add another patient below
                </p>
              </div>
            ) : null}
            <form
              onSubmit={handlePatientSubmit}
              className={`space-y-4 ${patients.length > 0 ? "mt-4 pt-4 border-t border-border" : ""}`}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="first_name" className={labelClass}>
                    First Name
                  </label>
                  <input
                    id="first_name"
                    name="first_name"
                    type="text"
                    required
                    className={inputClass}
                    placeholder="Jane"
                  />
                </div>
                <div>
                  <label htmlFor="last_name" className={labelClass}>
                    Last Name
                  </label>
                  <input
                    id="last_name"
                    name="last_name"
                    type="text"
                    required
                    className={inputClass}
                    placeholder="Doe"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="date_of_birth" className={labelClass}>
                  Date of Birth
                </label>
                <input
                  id="date_of_birth"
                  name="date_of_birth"
                  type="date"
                  required
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="patient_phone" className={labelClass}>
                    Phone
                  </label>
                  <input
                    id="patient_phone"
                    name="phone"
                    type="tel"
                    className={inputClass}
                    placeholder="(555) 123-4567"
                  />
                </div>
                <div>
                  <label htmlFor="patient_email" className={labelClass}>
                    Email
                  </label>
                  <input
                    id="patient_email"
                    name="email"
                    type="email"
                    className={inputClass}
                    placeholder="jane@email.com"
                  />
                </div>
              </div>
              {payers.length > 0 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="insurance_payer" className={labelClass}>
                      Insurance Payer
                    </label>
                    <select
                      id="insurance_payer"
                      name="insurance_payer"
                      className={inputClass}
                    >
                      <option value="">Select payer</option>
                      {payers.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="insurance_member_id" className={labelClass}>
                      Member ID
                    </label>
                    <input
                      id="insurance_member_id"
                      name="insurance_member_id"
                      type="text"
                      className={inputClass}
                      placeholder="ABC123456"
                    />
                  </div>
                </div>
              )}
              <button type="submit" disabled={pending} className={buttonClass}>
                {pending
                  ? "Adding..."
                  : patients.length > 0
                    ? "Add Patient"
                    : "Add Patient & Continue"}
              </button>
            </form>
          </>
        )}

        {/* Step 4: Create Claim */}
        {step === 3 && (
          <>
            {patients.length === 0 || payers.length === 0 ? (
              <div className="space-y-4 text-center">
                <p className="text-sm text-muted">
                  You need at least one patient and one payer to create a claim.
                </p>
                <button onClick={handleSkipFinish} className={buttonClass}>
                  {pending ? "Finishing..." : "Finish Setup"}
                </button>
              </div>
            ) : (
              <form onSubmit={handleClaimSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="patient_id" className={labelClass}>
                      Patient
                    </label>
                    <select
                      id="patient_id"
                      name="patient_id"
                      required
                      className={inputClass}
                    >
                      <option value="">Select patient</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.first_name} {p.last_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="payer_id" className={labelClass}>
                      Payer
                    </label>
                    <select
                      id="payer_id"
                      name="payer_id"
                      required
                      className={inputClass}
                      onChange={(e) => {
                        const selected = payers.find(
                          (p) => p.id === e.target.value
                        );
                        const payerInput =
                          e.currentTarget.form?.querySelector<HTMLInputElement>(
                            'input[name="payer"]'
                          );
                        if (payerInput && selected) {
                          payerInput.value = selected.name;
                        }
                      }}
                    >
                      <option value="">Select payer</option>
                      {payers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input type="hidden" name="payer" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cpt_code" className={labelClass}>
                      CPT Code
                    </label>
                    <select
                      id="cpt_code"
                      name="cpt_code"
                      required
                      className={inputClass}
                    >
                      <option value="">Select CPT code</option>
                      {CPT_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="diagnosis_code" className={labelClass}>
                      Diagnosis Code
                    </label>
                    <input
                      id="diagnosis_code"
                      name="diagnosis_code"
                      type="text"
                      required
                      className={inputClass}
                      placeholder="F41.1"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="date_of_service" className={labelClass}>
                      Date of Service
                    </label>
                    <input
                      id="date_of_service"
                      name="date_of_service"
                      type="date"
                      required
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="charge_amount" className={labelClass}>
                      Charge Amount ($)
                    </label>
                    <input
                      id="charge_amount"
                      name="charge_amount"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      className={inputClass}
                      placeholder="200.00"
                    />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={pending}
                    className={buttonClass}
                  >
                    {pending ? "Creating..." : "Create Claim & Finish"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleSkipFinish}
                  disabled={pending}
                  className="w-full text-sm text-muted hover:text-foreground transition-colors"
                >
                  Skip & finish setup
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
