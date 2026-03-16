"use client";

import { useState } from "react";
import {
  FileText,
  Download,
  CheckCircle2,
  Circle,
  Clock,
  DollarSign,
  Calculator,
  Info,
} from "lucide-react";
import type { PublicClaimData, ClaimStatus } from "@/lib/types";
import { classifyOutOfNetworkCoverage, getOonWarning } from "@/lib/estimate-engine";
import { getPublicDocumentUrl } from "./actions";

/* ── Status helpers ── */

const statusLabels: Record<ClaimStatus, string> = {
  draft: "Draft",
  sent_to_patient: "Ready to Submit",
  patient_submitted: "Submitted to Insurance",
  submitted: "Submitted",
  processing: "Processing",
  insurance_paid: "Paid by Insurance",
  patient_paid: "You've Been Reimbursed",
  reimbursed: "Fully Reimbursed",
  denied: "Denied",
};

const statusColors: Record<ClaimStatus, string> = {
  draft: "bg-gray-100 text-gray-700",
  sent_to_patient: "bg-blue-50 text-blue-700",
  patient_submitted: "bg-indigo-50 text-indigo-700",
  submitted: "bg-blue-50 text-blue-700",
  processing: "bg-yellow-50 text-yellow-700",
  insurance_paid: "bg-purple-50 text-purple-700",
  patient_paid: "bg-teal-50 text-teal-700",
  reimbursed: "bg-green-50 text-green-700",
  denied: "bg-red-50 text-red-700",
};

/* Progress steps visible to patients */
const progressSteps = [
  { key: "submitted", label: "Submitted" },
  { key: "processing", label: "Processing" },
  { key: "insurance_paid", label: "Insurance Paid" },
  { key: "reimbursed", label: "Reimbursed" },
] as const;

const statusOrder: Record<string, number> = {
  draft: -1,
  sent_to_patient: 0,
  patient_submitted: 1,
  submitted: 0,
  processing: 1,
  insurance_paid: 2,
  patient_paid: 3,
  reimbursed: 3,
  denied: -2,
};

/* ── Timeline helpers ── */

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

const patientEventLabels: Record<string, string> = {
  claim_created: "Claim created",
  claim_submitted: "Claim submitted to insurance",
  claim_sent_to_patient: "Claim ready for your submission",
  patient_submitted: "You submitted to insurance",
  patient_reimbursement_recorded: "Reimbursement received",
  patient_denial_reported: "Denial reported",
  patient_document_uploaded: "Document uploaded",
  status_changed: "Status updated",
  reimbursement_added: "Reimbursement recorded",
  insurance_payment_recorded: "Insurance payment received",
  patient_payment_recorded: "Patient reimbursement recorded",
};

const eventDotColors: Record<string, string> = {
  claim_created: "bg-blue-400",
  claim_submitted: "bg-green-400",
  claim_sent_to_patient: "bg-blue-500",
  patient_submitted: "bg-indigo-500",
  patient_reimbursement_recorded: "bg-green-500",
  patient_denial_reported: "bg-red-500",
  patient_document_uploaded: "bg-blue-400",
  status_changed: "bg-amber-400",
  reimbursement_added: "bg-emerald-500",
  insurance_payment_recorded: "bg-purple-400",
  patient_payment_recorded: "bg-teal-400",
};

/* ── File size formatter ── */

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ── Main Component ── */

export function ClaimTracker({ claim, token }: { claim: PublicClaimData; token: string }) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const totalReimbursed = claim.reimbursements.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const chargeAmount = Number(claim.charge_amount);
  const currentStepIndex = statusOrder[claim.status] ?? -1;
  const isDenied = claim.status === "denied";

  async function handleDownload(filePath: string, fileName: string, docId: string) {
    setDownloadingId(docId);
    try {
      const url = await getPublicDocumentUrl(token, filePath);
      if (url) {
        window.open(url, "_blank");
      }
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Claim Status
        </h1>
        <p className="mt-1 text-sm text-muted">
          Tracking reimbursement for {claim.patient_name}
        </p>
      </div>

      {/* Status Badge */}
      <div className="flex justify-center">
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${statusColors[claim.status]}`}
        >
          {statusLabels[claim.status]}
        </span>
      </div>

      {/* Progress Bar */}
      {!isDenied && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center justify-between">
            {progressSteps.map((step, i) => {
              const isCompleted = currentStepIndex > i;
              const isCurrent = currentStepIndex === i;

              return (
                <div key={step.key} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center">
                    {isCompleted ? (
                      <CheckCircle2 className="h-6 w-6 text-green-500" />
                    ) : isCurrent ? (
                      <div className="h-6 w-6 rounded-full border-2 border-orange-500 bg-orange-50 flex items-center justify-center">
                        <div className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                      </div>
                    ) : (
                      <Circle className="h-6 w-6 text-gray-300" />
                    )}
                    <span
                      className={`mt-2 text-xs font-medium ${
                        isCompleted
                          ? "text-green-700"
                          : isCurrent
                            ? "text-orange-600"
                            : "text-muted"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {i < progressSteps.length - 1 && (
                    <div
                      className={`mx-2 h-px flex-1 ${
                        currentStepIndex > i ? "bg-green-300" : "bg-gray-200"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Denied notice */}
      {isDenied && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-medium text-red-800">
            This claim has been denied by the insurance payer. Your provider will
            follow up with next steps.
          </p>
        </div>
      )}

      {/* Claim Summary */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
          Claim Summary
        </h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <dt className="text-xs font-medium text-muted uppercase tracking-wider">
              Insurance
            </dt>
            <dd className="mt-1 text-sm text-foreground">{claim.payer}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted uppercase tracking-wider">
              Date of Service
            </dt>
            <dd className="mt-1 text-sm text-foreground">
              {new Date(claim.date_of_service).toLocaleDateString("en-US")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted uppercase tracking-wider">
              Procedure
            </dt>
            <dd className="mt-1 text-sm text-foreground font-mono">
              {claim.cpt_code}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted uppercase tracking-wider">
              Amount Charged
            </dt>
            <dd className="mt-1 text-sm text-foreground font-semibold">
              ${chargeAmount.toFixed(2)}
            </dd>
          </div>
          {claim.submitted_at && (
            <div>
              <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                Submitted
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {new Date(claim.submitted_at).toLocaleDateString("en-US")}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {/* Estimate / Predictability */}
      {(claim.prediction || claim.estimated_reimbursement_amount != null ||
        claim.estimated_patient_responsibility != null) && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-4">
            <Calculator className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              What to Expect
            </h2>
          </div>
          <dl className="space-y-3">
            {(claim.prediction?.reimbursement_estimate ?? claim.estimated_reimbursement_amount) != null && (
              <div className="flex items-center justify-between">
                <dt className="text-sm text-muted">
                  Estimated Reimbursement
                </dt>
                <dd className="text-sm font-medium text-green-700">
                  ${Number(claim.prediction?.reimbursement_estimate ?? claim.estimated_reimbursement_amount).toFixed(2)}
                </dd>
              </div>
            )}
            {(claim.prediction?.patient_cost_estimate ?? claim.estimated_patient_responsibility) != null && (
              <div className="flex items-center justify-between">
                <dt className="text-sm text-muted">
                  Estimated Cost to You
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  ${Number(claim.prediction?.patient_cost_estimate ?? claim.estimated_patient_responsibility).toFixed(2)}
                </dd>
              </div>
            )}
            {claim.prediction?.reimbursement_timeline_estimate && (
              <div className="flex items-center justify-between">
                <dt className="text-sm text-muted">
                  Typical Reimbursement Timeline
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  {claim.prediction.reimbursement_timeline_estimate}
                </dd>
              </div>
            )}
            {claim.prediction?.confidence_score && (
              <div className="flex items-center justify-between">
                <dt className="text-sm text-muted">Confidence</dt>
                <dd className={`text-sm font-medium ${
                  claim.prediction.confidence_score === "High" ? "text-green-700" :
                  claim.prediction.confidence_score === "Medium" ? "text-amber-700" :
                  "text-gray-600"
                }`}>
                  {claim.prediction.confidence_score}
                  {" — "}
                  {claim.prediction.match_scope === "fallback" || claim.prediction.comparable_claim_count === 0
                    ? "based on standard rates for this type of service"
                    : `based on ${claim.prediction.comparable_claim_count} similar claims ${
                        claim.prediction.match_scope === "county" ? "in your area" :
                        claim.prediction.match_scope === "state" ? "in your state" :
                        claim.prediction.match_scope === "national_payer" ? "nationwide for your insurer" :
                        "nationwide for this service"
                      }`}
                </dd>
              </div>
            )}
          </dl>
          {(() => {
            const oonStatus = classifyOutOfNetworkCoverage(claim.payer);
            const oonMsg = getOonWarning(oonStatus);
            if (!oonMsg) return null;
            return (
              <div className="mt-3 flex gap-2 rounded-lg bg-amber-50 px-3 py-2">
                <Info className="h-3.5 w-3.5 text-amber-600 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-700">{oonMsg}</p>
              </div>
            );
          })()}
          <p className="mt-3 text-xs text-muted">
            This estimate is directional and does not guarantee reimbursement.
            Actual amounts may vary depending on your insurance plan and out-of-network benefits.
          </p>
        </div>
      )}

      {/* Reimbursement Summary */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2 mb-4">
          <DollarSign className="h-4 w-4 text-muted" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Reimbursement
          </h2>
        </div>

        <dl className="space-y-3">
          <div className="flex items-center justify-between">
            <dt className="text-sm text-muted">Amount Charged</dt>
            <dd className="text-sm font-medium text-foreground">
              ${chargeAmount.toFixed(2)}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-sm text-muted">Reimbursed So Far</dt>
            <dd className="text-sm font-medium text-green-700">
              ${totalReimbursed.toFixed(2)}
            </dd>
          </div>
          {claim.insurance_paid_amount != null && (
            <div className="flex items-center justify-between">
              <dt className="text-sm text-muted">Insurance Payment</dt>
              <dd className="text-sm font-medium text-purple-700">
                ${Number(claim.insurance_paid_amount).toFixed(2)}
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border pt-3">
            <dt className="text-sm font-medium text-foreground">Remaining</dt>
            <dd
              className={`text-sm font-semibold ${
                chargeAmount - totalReimbursed > 0
                  ? "text-amber-600"
                  : "text-green-700"
              }`}
            >
              ${Math.max(0, chargeAmount - totalReimbursed).toFixed(2)}
            </dd>
          </div>
        </dl>

        {claim.reimbursements.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <h3 className="text-xs font-medium text-muted uppercase tracking-wider mb-3">
              Payment History
            </h3>
            <div className="space-y-2">
              {claim.reimbursements.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-muted">
                    {r.paid_date
                      ? new Date(r.paid_date).toLocaleDateString("en-US")
                      : "Pending"}
                    {r.eob_reference && (
                      <span className="ml-2 text-xs font-mono text-muted">
                        {r.eob_reference}
                      </span>
                    )}
                  </span>
                  <span className="font-medium text-green-700">
                    ${Number(r.amount).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Documents */}
      {claim.documents.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              Documents
            </h2>
          </div>
          <div className="space-y-2">
            {claim.documents.map((doc) => {
              const displayName = doc.file_name.startsWith("Superbill")
                ? "Superbill.pdf"
                : doc.file_name.startsWith("CMS-1500")
                  ? "CMS-1500.pdf"
                  : doc.file_name;
              return (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {displayName}
                    </p>
                    <p className="text-xs text-muted">
                      {formatFileSize(doc.file_size)} &middot;{" "}
                      {new Date(doc.uploaded_at).toLocaleDateString("en-US")}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleDownload(doc.file_path, doc.file_name, doc.id)
                    }
                    disabled={downloadingId === doc.id}
                    className="ml-3 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-gray-50 disabled:opacity-50"
                  >
                    {downloadingId === doc.id ? (
                      "..."
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Timeline */}
      {claim.events.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              Activity
            </h2>
          </div>
          <div className="relative">
            {claim.events.map((event, index) => {
              const isLast = index === claim.events.length - 1;
              const dotColor =
                eventDotColors[event.event_type] || "bg-gray-400";
              const label =
                patientEventLabels[event.event_type] ||
                event.event_description;

              return (
                <div
                  key={index}
                  className="relative flex gap-3 pb-4 last:pb-0"
                >
                  {!isLast && (
                    <div className="absolute left-[5px] top-3 bottom-0 w-px bg-border" />
                  )}
                  <div
                    className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${dotColor}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground leading-snug">
                      {label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatRelativeTime(event.created_at)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer */}
      <p className="text-center text-xs text-muted pb-4">
        Powered by Oonra &middot; Questions? Contact your provider.
      </p>
    </div>
  );
}
