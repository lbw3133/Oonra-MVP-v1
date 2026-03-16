"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { assignPayer } from "./actions";

interface PayerInfo {
  id: string;
  name: string;
  claims_address: string | null;
  portal_url: string | null;
  notes: string | null;
}

interface PayerOption {
  id: string;
  name: string;
}

export function PayerCard({
  claimId,
  currentPayer,
  currentPayerName,
  payers,
}: {
  claimId: string;
  currentPayer: PayerInfo | null;
  currentPayerName: string;
  payers: PayerOption[];
}) {
  const [editing, setEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(currentPayer?.id ?? "");
  const [pending, setPending] = useState(false);

  async function handleAssign() {
    if (!selectedId) return;
    setPending(true);

    const payer = payers.find((p) => p.id === selectedId);
    if (!payer) return;

    const previousName = currentPayer ? currentPayer.name : currentPayerName || null;
    await assignPayer(claimId, payer.id, payer.name, previousName);

    setPending(false);
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="space-y-3">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
        >
          <option value="">Select a payer</option>
          {payers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <button
            onClick={handleAssign}
            disabled={!selectedId || pending}
            className="rounded-lg bg-orange-500 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {pending ? "Saving..." : "Save"}
          </button>
          <button
            onClick={() => {
              setEditing(false);
              setSelectedId(currentPayer?.id ?? "");
            }}
            className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-surface"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  if (!currentPayer) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">
          {currentPayerName ? (
            <>
              <span className="font-medium text-foreground">{currentPayerName}</span>
              <span className="block mt-0.5">No payer record linked.</span>
            </>
          ) : (
            "No payer assigned."
          )}
        </p>
        {payers.length > 0 && (
          <button
            onClick={() => setEditing(true)}
            className="text-sm font-medium text-orange-600 hover:text-orange-700"
          >
            {currentPayerName ? "Link payer record" : "Assign payer"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <dl className="space-y-2">
        <div>
          <dt className="text-xs text-muted">Payer</dt>
          <dd className="text-sm font-medium text-foreground">
            {currentPayer.name}
          </dd>
        </div>
        {currentPayer.claims_address && (
          <div>
            <dt className="text-xs text-muted">Claims Address</dt>
            <dd className="text-sm text-foreground">
              {currentPayer.claims_address}
            </dd>
          </div>
        )}
        {currentPayer.portal_url && (
          <div>
            <dt className="text-xs text-muted">Portal</dt>
            <dd>
              <a
                href={currentPayer.portal_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-orange-600 hover:text-orange-700"
              >
                Open portal
                <ExternalLink className="h-3 w-3" />
              </a>
            </dd>
          </div>
        )}
        {currentPayer.notes && (
          <div>
            <dt className="text-xs text-muted">Notes</dt>
            <dd className="text-sm text-foreground">{currentPayer.notes}</dd>
          </div>
        )}
      </dl>
      <button
        onClick={() => setEditing(true)}
        className="text-sm font-medium text-orange-600 hover:text-orange-700"
      >
        Change payer
      </button>
    </div>
  );
}
