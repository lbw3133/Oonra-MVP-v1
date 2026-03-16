"use client";

import { useState } from "react";
import Link from "next/link";
import { createPatient } from "./actions";

export function NewPatientForm({ payers }: { payers: string[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [payerValue, setPayerValue] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const result = await createPatient(formData);

    if (result?.error) {
      setError(result.error);
    }
    setPending(false);
  }

  const payerOptions = [...payers];
  if (!payerOptions.includes("Other")) {
    payerOptions.push("Other");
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
          Patient Information
        </h2>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="first_name"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              First Name
            </label>
            <input
              type="text"
              id="first_name"
              name="first_name"
              required
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label
              htmlFor="last_name"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Last Name
            </label>
            <input
              type="text"
              id="last_name"
              name="last_name"
              required
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label
              htmlFor="date_of_birth"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Date of Birth
            </label>
            <input
              type="date"
              id="date_of_birth"
              name="date_of_birth"
              required
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label
              htmlFor="sex"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Sex
            </label>
            <select
              id="sex"
              name="sex"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            >
              <option value="">—</option>
              <option value="M">Male</option>
              <option value="F">Female</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="phone"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Phone
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              placeholder="(555) 000-0000"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="email"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Email
            </label>
            <input
              type="email"
              id="email"
              name="email"
              placeholder="patient@email.com"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6 space-y-6">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Address (optional)
        </h2>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="address_street"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Street Address
            </label>
            <input
              type="text"
              id="address_street"
              name="address_street"
              placeholder="123 Main St, Apt 4B"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div>
            <label
              htmlFor="address_city"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              City
            </label>
            <input
              type="text"
              id="address_city"
              name="address_city"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="address_state"
                className="block text-sm font-medium text-foreground mb-1.5"
              >
                State
              </label>
              <input
                type="text"
                id="address_state"
                name="address_state"
                placeholder="CA"
                maxLength={2}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 uppercase"
              />
            </div>
            <div>
              <label
                htmlFor="address_zip"
                className="block text-sm font-medium text-foreground mb-1.5"
              >
                ZIP
              </label>
              <input
                type="text"
                id="address_zip"
                name="address_zip"
                placeholder="90210"
                maxLength={10}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6 space-y-6">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Insurance (optional)
        </h2>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="insurance_payer_select"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Insurance Payer
            </label>
            <select
              id="insurance_payer_select"
              value={payerValue}
              onChange={(e) => setPayerValue(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            >
              <option value="">Select a payer</option>
              {payerOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {payerValue === "Other" && (
              <input
                type="text"
                name="insurance_payer"
                placeholder="Enter payer name"
                required
                className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            )}
            {payerValue && payerValue !== "Other" && (
              <input type="hidden" name="insurance_payer" value={payerValue} />
            )}
          </div>
          <div>
            <label
              htmlFor="insurance_member_id"
              className="block text-sm font-medium text-foreground mb-1.5"
            >
              Member ID
            </label>
            <input
              type="text"
              id="insurance_member_id"
              name="insurance_member_id"
              placeholder="e.g. AET-12345"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <Link
          href="/patients"
          className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Adding..." : "Add Patient"}
        </button>
      </div>
    </form>
  );
}
