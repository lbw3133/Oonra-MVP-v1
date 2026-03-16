"use client";

import { useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import type { Payer } from "@/lib/types";
import { createPayer, updatePayer } from "./actions";

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500";

function PayerForm({
  payer,
  onCancel,
  onSuccess,
}: {
  payer?: Payer;
  onCancel: () => void;
  onSuccess: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const result = payer
      ? await updatePayer(formData)
      : await createPayer(formData);

    if (result?.error) {
      setError(result.error);
      setPending(false);
    } else {
      onSuccess();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {payer && <input type="hidden" name="payer_id" value={payer.id} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Payer Name
          </label>
          <input
            name="name"
            type="text"
            required
            defaultValue={payer?.name ?? ""}
            placeholder="e.g. Aetna"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Type
          </label>
          <input
            name="payer_type"
            type="text"
            defaultValue={payer?.payer_type ?? ""}
            placeholder="e.g. Commercial, Medicare"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Claims Address
          </label>
          <input
            name="claims_address"
            type="text"
            defaultValue={payer?.claims_address ?? ""}
            placeholder="Mailing address for claims"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Portal URL
          </label>
          <input
            name="portal_url"
            type="url"
            defaultValue={payer?.portal_url ?? ""}
            placeholder="https://provider.example.com"
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-foreground mb-1.5">
          Notes
        </label>
        <input
          name="notes"
          type="text"
          defaultValue={payer?.notes ?? ""}
          placeholder="Optional notes"
          className={inputClass}
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending
            ? payer
              ? "Saving..."
              : "Adding..."
            : payer
              ? "Save Changes"
              : "Add Payer"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export function PayerTable({ payers }: { payers: Payer[] }) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      {payers.length === 0 && !showAddForm ? (
        <div className="py-8 text-center">
          <p className="text-sm text-muted">No payers added yet.</p>
          <button
            onClick={() => setShowAddForm(true)}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 hover:text-orange-700"
          >
            <Plus className="h-4 w-4" />
            Add your first payer
          </button>
        </div>
      ) : (
        <>
          {payers.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                      Name
                    </th>
                    <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                      Type
                    </th>
                    <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                      Claims Address
                    </th>
                    <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted">
                      Portal
                    </th>
                    <th className="pb-2 text-xs font-medium uppercase tracking-wider text-muted w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payers.map((payer) =>
                    editingId === payer.id ? (
                      <tr key={payer.id}>
                        <td colSpan={5} className="py-4">
                          <PayerForm
                            payer={payer}
                            onCancel={() => setEditingId(null)}
                            onSuccess={() => setEditingId(null)}
                          />
                        </td>
                      </tr>
                    ) : (
                      <tr key={payer.id}>
                        <td className="py-3 text-sm font-medium text-foreground">
                          {payer.name}
                        </td>
                        <td className="py-3 text-sm text-muted">
                          {payer.payer_type || "—"}
                        </td>
                        <td className="py-3 text-sm text-muted max-w-48 truncate">
                          {payer.claims_address || "—"}
                        </td>
                        <td className="py-3 text-sm text-muted">
                          {payer.portal_url ? (
                            <a
                              href={payer.portal_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-orange-600 hover:text-orange-700"
                            >
                              Open
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-3">
                          <button
                            onClick={() => setEditingId(payer.id)}
                            className="text-muted hover:text-foreground transition-colors"
                            title="Edit payer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}

          {!showAddForm && (
            <button
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 hover:text-orange-700"
            >
              <Plus className="h-4 w-4" />
              Add Payer
            </button>
          )}
        </>
      )}

      {showAddForm && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              New Payer
            </h3>
            <button
              onClick={() => setShowAddForm(false)}
              className="text-muted hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <PayerForm
            onCancel={() => setShowAddForm(false)}
            onSuccess={() => setShowAddForm(false)}
          />
        </div>
      )}
    </div>
  );
}
