"use client";

import { useState } from "react";
import { updateClinicSettings } from "./actions";

interface SettingsFormProps {
  clinic: {
    name: string;
    npi: string | null;
    tax_id: string | null;
    phone: string | null;
    address_street: string | null;
    address_city: string | null;
    address_state: string | null;
    address_zip: string | null;
    taxonomy_code: string | null;
  };
}

export function SettingsForm({ clinic }: SettingsFormProps) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    const result = await updateClinicSettings(formData);

    if (result?.error) {
      setMessage({ type: "error", text: result.error });
    } else {
      setMessage({ type: "success", text: "Settings saved." });
    }
    setPending(false);
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";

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
          Clinic Information
        </h2>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-foreground mb-1.5">
              Clinic Name
            </label>
            <input
              type="text"
              id="name"
              name="name"
              defaultValue={clinic.name}
              placeholder="Your clinic name"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="npi" className="block text-sm font-medium text-foreground mb-1.5">
              NPI Number
            </label>
            <input
              type="text"
              id="npi"
              name="npi"
              defaultValue={clinic.npi ?? ""}
              placeholder="Enter NPI"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-muted">National Provider Identifier — 10 digits</p>
          </div>
          <div>
            <label htmlFor="tax_id" className="block text-sm font-medium text-foreground mb-1.5">
              Tax ID (EIN)
            </label>
            <input
              type="text"
              id="tax_id"
              name="tax_id"
              defaultValue={clinic.tax_id ?? ""}
              placeholder="Enter Tax ID"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-foreground mb-1.5">
              Phone
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              defaultValue={clinic.phone ?? ""}
              placeholder="(555) 000-0000"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="taxonomy_code" className="block text-sm font-medium text-foreground mb-1.5">
              Taxonomy Code
            </label>
            <input
              type="text"
              id="taxonomy_code"
              name="taxonomy_code"
              defaultValue={clinic.taxonomy_code ?? ""}
              placeholder="e.g. 101YM0800X"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-muted">Provider specialty code, e.g. 101YM0800X</p>
          </div>
        </div>

        <div>
          <label htmlFor="address_street" className="block text-sm font-medium text-foreground mb-1.5">
            Street Address
          </label>
          <input
            type="text"
            id="address_street"
            name="address_street"
            defaultValue={clinic.address_street ?? ""}
            placeholder="123 Main St, Suite 100"
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div>
            <label htmlFor="address_city" className="block text-sm font-medium text-foreground mb-1.5">
              City
            </label>
            <input
              type="text"
              id="address_city"
              name="address_city"
              defaultValue={clinic.address_city ?? ""}
              placeholder="City"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="address_state" className="block text-sm font-medium text-foreground mb-1.5">
              State
            </label>
            <input
              type="text"
              id="address_state"
              name="address_state"
              defaultValue={clinic.address_state ?? ""}
              placeholder="ST"
              maxLength={2}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="address_zip" className="block text-sm font-medium text-foreground mb-1.5">
              ZIP
            </label>
            <input
              type="text"
              id="address_zip"
              name="address_zip"
              defaultValue={clinic.address_zip ?? ""}
              placeholder="12345"
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </form>
  );
}
