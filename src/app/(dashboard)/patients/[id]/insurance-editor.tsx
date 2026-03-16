"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { updateInsurance } from "./actions";


const relationships = ["Self", "Spouse", "Child", "Other"];

interface InsuranceData {
  insurance_payer: string | null;
  insurance_member_id: string | null;
  insurance_group_id: string | null;
  subscriber_name: string | null;
  subscriber_dob: string | null;
  relationship_to_subscriber: string | null;
}

export function InsuranceEditor({
  patientId,
  data,
  payers,
}: {
  patientId: string;
  data: InsuranceData;
  payers: string[];
}) {
  const payerOptions = [...payers];
  if (!payerOptions.includes("Other")) {
    payerOptions.push("Other");
  }
  const currentPayerInList =
    !data.insurance_payer || payerOptions.includes(data.insurance_payer);

  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [payerValue, setPayerValue] = useState(
    currentPayerInList ? (data.insurance_payer ?? "") : "Other"
  );
  const [customPayer, setCustomPayer] = useState(
    currentPayerInList ? "" : (data.insurance_payer ?? "")
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);

    const formData = new FormData(e.currentTarget);
    const result = await updateInsurance(patientId, formData);

    if (result.error) {
      setFeedback({ type: "error", message: result.error });
    } else {
      setFeedback({ type: "success", message: "Insurance updated." });
      setEditing(false);
      setTimeout(() => setFeedback(null), 3000);
    }
    setPending(false);
  }

  const hasInsurance = !!data.insurance_payer;

  if (!editing) {
    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Insurance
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
        {hasInsurance ? (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            <div>
              <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                Payer
              </dt>
              <dd className="mt-0.5 text-sm text-foreground">
                {data.insurance_payer}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                Member ID
              </dt>
              <dd className="mt-0.5 text-sm text-foreground font-mono">
                {data.insurance_member_id || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                Group ID
              </dt>
              <dd className="mt-0.5 text-sm text-foreground font-mono">
                {data.insurance_group_id || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                Relationship
              </dt>
              <dd className="mt-0.5 text-sm text-foreground">
                {data.relationship_to_subscriber || "—"}
              </dd>
            </div>
            {data.subscriber_name && (
              <>
                <div>
                  <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                    Subscriber Name
                  </dt>
                  <dd className="mt-0.5 text-sm text-foreground">
                    {data.subscriber_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                    Subscriber DOB
                  </dt>
                  <dd className="mt-0.5 text-sm text-foreground">
                    {data.subscriber_dob
                      ? new Date(data.subscriber_dob).toLocaleDateString(
                          "en-US"
                        )
                      : "—"}
                  </dd>
                </div>
              </>
            )}
          </dl>
        ) : (
          <p className="text-sm text-muted">
            No insurance information on file.
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Insurance
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Payer
          </label>
          <select
            value={payerValue}
            onChange={(e) => {
              setPayerValue(e.target.value);
              if (e.target.value !== "Other") setCustomPayer("");
            }}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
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
              value={customPayer}
              onChange={(e) => setCustomPayer(e.target.value)}
              placeholder="Enter payer name"
              required
              className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          )}
          <input
            type="hidden"
            name="insurance_payer"
            value={payerValue === "Other" ? customPayer : payerValue}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Member ID
          </label>
          <input
            name="insurance_member_id"
            defaultValue={data.insurance_member_id ?? ""}
            placeholder="e.g. AET-12345"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Group ID
          </label>
          <input
            name="insurance_group_id"
            defaultValue={data.insurance_group_id ?? ""}
            placeholder="e.g. GRP-001"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Relationship to Subscriber
          </label>
          <select
            name="relationship_to_subscriber"
            defaultValue={data.relationship_to_subscriber ?? ""}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          >
            <option value="">Select</option>
            {relationships.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Subscriber Name
          </label>
          <input
            name="subscriber_name"
            defaultValue={data.subscriber_name ?? ""}
            placeholder="If different from patient"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Subscriber DOB
          </label>
          <input
            type="date"
            name="subscriber_dob"
            defaultValue={data.subscriber_dob ?? ""}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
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
