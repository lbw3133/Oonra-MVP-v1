"use client";

import type { ClaimEvent } from "@/lib/types";

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

const eventTypeColors: Record<string, string> = {
  claim_created: "bg-blue-400",
  status_changed: "bg-amber-400",
  claim_submitted: "bg-green-400",
  reimbursement_added: "bg-emerald-500",
  followup_added: "bg-orange-400",
  followup_completed: "bg-teal-400",
  payer_changed: "bg-purple-400",
  document_uploaded: "bg-indigo-400",
  insurance_payment_recorded: "bg-purple-400",
  patient_payment_recorded: "bg-teal-400",
  collection_notes_updated: "bg-gray-400",
  denial_recorded: "bg-red-400",
  appeal_submitted: "bg-amber-500",
};

export function ClaimTimeline({ events }: { events: ClaimEvent[] }) {
  if (events.length === 0) {
    return (
      <p className="text-sm text-muted py-2">No activity recorded yet.</p>
    );
  }

  return (
    <div className="relative">
      {events.map((event, index) => {
        const isLast = index === events.length - 1;
        const dotColor = eventTypeColors[event.event_type] || "bg-gray-400";

        return (
          <div key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
            {/* Vertical line */}
            {!isLast && (
              <div className="absolute left-[5px] top-3 bottom-0 w-px bg-border" />
            )}

            {/* Dot */}
            <div
              className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${dotColor}`}
            />

            {/* Content */}
            <div className="min-w-0 flex-1">
              <p className="text-sm text-foreground leading-snug">
                {event.event_description}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {formatRelativeTime(event.created_at)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
