"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { updatePatientInfo } from "./actions";

interface PatientInfoData {
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  sex: string | null;
  email: string | null;
  phone: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  created_at: string;
}

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";

export function PatientInfoEditor({
  patientId,
  data,
}: {
  patientId: string;
  data: PatientInfoData;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);

    const formData = new FormData(e.currentTarget);
    const result = await updatePatientInfo(patientId, formData);

    if (result.error) {
      setFeedback({ type: "error", message: result.error });
    } else {
      setFeedback({ type: "success", message: "Patient info updated." });
      setEditing(false);
      setTimeout(() => setFeedback(null), 3000);
    }
    setPending(false);
  }

  if (!editing) {
    return (
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Patient Info
          </h2>
          <button
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground transition-colors"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
        </div>
        {feedback && (
          <p
            className={`mb-3 text-sm ${feedback.type === "success" ? "text-green-700" : "text-red-700"}`}
          >
            {feedback.message}
          </p>
        )}
        <dl className="space-y-3">
          <div>
            <dt className="text-xs text-muted">Full Name</dt>
            <dd className="text-sm text-foreground">
              {data.first_name} {data.last_name}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Date of Birth</dt>
            <dd className="text-sm text-foreground">
              {data.date_of_birth
                ? new Date(data.date_of_birth).toLocaleDateString("en-US")
                : "—"}
            </dd>
          </div>
          {data.sex && (
            <div>
              <dt className="text-xs text-muted">Sex</dt>
              <dd className="text-sm text-foreground">
                {data.sex === "M" ? "Male" : data.sex === "F" ? "Female" : data.sex}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted">Email</dt>
            <dd className="text-sm text-foreground">{data.email || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Phone</dt>
            <dd className="text-sm text-foreground">{data.phone || "—"}</dd>
          </div>
          {data.address_street && (
            <div>
              <dt className="text-xs text-muted">Address</dt>
              <dd className="text-sm text-foreground">
                {data.address_street}
                {data.address_city || data.address_state || data.address_zip ? (
                  <span className="block">
                    {[data.address_city, data.address_state]
                      .filter(Boolean)
                      .join(", ")}
                    {data.address_zip ? ` ${data.address_zip}` : ""}
                  </span>
                ) : null}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted">Added</dt>
            <dd className="text-sm text-foreground">
              {new Date(data.created_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Patient Info
        </h2>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              First Name
            </label>
            <input
              name="first_name"
              required
              defaultValue={data.first_name}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Last Name
            </label>
            <input
              name="last_name"
              required
              defaultValue={data.last_name}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Date of Birth
            </label>
            <input
              type="date"
              name="date_of_birth"
              defaultValue={data.date_of_birth ?? ""}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Sex
            </label>
            <select
              name="sex"
              defaultValue={data.sex ?? ""}
              className={inputClass}
            >
              <option value="">—</option>
              <option value="M">Male</option>
              <option value="F">Female</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Email
          </label>
          <input
            type="email"
            name="email"
            defaultValue={data.email ?? ""}
            placeholder="patient@example.com"
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Phone
          </label>
          <input
            name="phone"
            defaultValue={data.phone ?? ""}
            placeholder="(555) 123-4567"
            className={inputClass}
          />
        </div>

        <hr className="border-border" />

        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Street Address
          </label>
          <input
            name="address_street"
            defaultValue={data.address_street ?? ""}
            placeholder="123 Main St"
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              City
            </label>
            <input
              name="address_city"
              defaultValue={data.address_city ?? ""}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              State
            </label>
            <input
              name="address_state"
              defaultValue={data.address_state ?? ""}
              maxLength={2}
              placeholder="CA"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              ZIP
            </label>
            <input
              name="address_zip"
              defaultValue={data.address_zip ?? ""}
              placeholder="90210"
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-orange-500 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
        >
          {pending ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
