"use client";

import { useState } from "react";
import { Plus, Check, Circle } from "lucide-react";
import { createFollowup, completeFollowup } from "./actions";

interface Followup {
  id: string;
  claim_id: string;
  note: string;
  due_date: string | null;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
}

export function FollowupCard({
  claimId,
  followups,
}: {
  claimId: string;
  followups: Followup[];
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [pending, setPending] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);

    const formData = new FormData(e.currentTarget);
    const result = await createFollowup(claimId, formData);

    if (!result.error) {
      setIsAdding(false);
      (e.target as HTMLFormElement).reset();
    }
    setPending(false);
  }

  async function handleComplete(followup: Followup) {
    setCompletingId(followup.id);
    await completeFollowup(followup.id, claimId, followup.note);
    setCompletingId(null);
  }

  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Follow-Ups
        </h2>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-700"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        )}
      </div>

      {followups.length === 0 && !isAdding && (
        <p className="text-sm text-muted">No follow-ups yet.</p>
      )}

      {followups.length > 0 && (
        <ul className="space-y-2">
          {followups.map((f) => {
            const isOverdue =
              !f.completed && f.due_date && f.due_date < today;
            const isDueToday =
              !f.completed && f.due_date && f.due_date === today;

            return (
              <li key={f.id} className="flex items-start gap-2">
                {f.completed ? (
                  <Check className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                ) : (
                  <button
                    onClick={() => handleComplete(f)}
                    disabled={completingId === f.id}
                    className="shrink-0 mt-0.5 text-muted hover:text-green-600 transition-colors disabled:opacity-50"
                    title="Mark complete"
                  >
                    <Circle className="h-4 w-4" />
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm ${
                      f.completed
                        ? "text-muted line-through"
                        : "text-foreground"
                    }`}
                  >
                    {f.note}
                  </p>
                  {f.due_date && (
                    <p
                      className={`text-xs mt-0.5 ${
                        isOverdue
                          ? "text-red-600 font-medium"
                          : isDueToday
                            ? "text-amber-600 font-medium"
                            : f.completed
                              ? "text-muted"
                              : "text-muted"
                      }`}
                    >
                      {isOverdue ? "Overdue — " : isDueToday ? "Due today — " : "Due "}
                      {new Date(f.due_date + "T00:00:00").toLocaleDateString(
                        "en-US",
                        { month: "short", day: "numeric" }
                      )}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {isAdding && (
        <form onSubmit={handleAdd} className="space-y-3">
          <input
            type="text"
            name="note"
            required
            placeholder="Follow-up note..."
            autoFocus
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
          <div>
            <label
              htmlFor="followup_due_date"
              className="block text-xs font-medium text-muted mb-1"
            >
              Due date (optional)
            </label>
            <input
              type="date"
              id="followup_due_date"
              name="due_date"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-orange-500 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
            >
              {pending ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
