"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  FileText,
  Download,
  CheckCircle2,
  Circle,
  DollarSign,
  Calculator,
  Clock,
  ExternalLink,
  Mail,
  Upload,
  AlertCircle,
  BarChart3,
  Copy,
  Check,
  Info,
} from "lucide-react";
import type { PublicClaimData, ClaimStatus, PredictionData, SubmissionGuide } from "@/lib/types";
import { classifyOutOfNetworkCoverage, getOonWarning } from "@/lib/estimate-engine";
import type { EobParseResult } from "@/lib/eob-parser";
import {
  getPublicDocumentUrl,
  recordSubmission,
  recordReimbursementReceipt,
  reportDenial,
  uploadPatientDocument,
} from "./actions";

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

/* Network flow progress steps */
const networkProgressSteps = [
  { key: "sent_to_patient", label: "Claim Ready" },
  { key: "patient_submitted", label: "You Submitted" },
  { key: "processing", label: "Processing" },
  { key: "reimbursed", label: "Reimbursed" },
] as const;

const networkStatusOrder: Record<string, number> = {
  sent_to_patient: 0,
  patient_submitted: 1,
  processing: 2,
  reimbursed: 3,
  denied: -2,
};

/* ── Helpers ── */

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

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

/* ── Main Component ── */

export function ClaimPortal({
  claim,
  token,
}: {
  claim: PublicClaimData;
  token: string;
}) {
  const router = useRouter();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const chargeAmount = Number(claim.charge_amount);
  const totalReimbursed = claim.reimbursements.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const patientReimbursedTotal = (claim.patient_reimbursements ?? []).reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const totalReceived = totalReimbursed + patientReimbursedTotal;

  const currentStepIndex = networkStatusOrder[claim.status] ?? -1;
  const isDenied = claim.status === "denied";
  const guide = claim.submission_guide;
  const hasSubmitted = (claim.patient_submissions ?? []).length > 0;

  async function handleDownload(
    filePath: string,
    fileName: string,
    docId: string
  ) {
    setDownloadingId(docId);
    try {
      const url = await getPublicDocumentUrl(token, filePath);
      if (url) window.open(url, "_blank");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Your Reimbursement Claim
        </h1>
        <p className="mt-1 text-sm text-muted">
          {claim.patient_name} &middot; {claim.payer}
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
            {networkProgressSteps.map((step, i) => {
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
                  {i < networkProgressSteps.length - 1 && (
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
            This claim has been denied by your insurance. Contact your provider
            for next steps.
          </p>
        </div>
      )}

      {/* Claim Summary */}
      <div className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
          Visit Details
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
              Amount Charged
            </dt>
            <dd className="mt-1 text-sm text-foreground font-semibold">
              ${chargeAmount.toFixed(2)}
            </dd>
          </div>
          {claim.sent_to_patient_at && (
            <div>
              <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                Claim Prepared
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {new Date(claim.sent_to_patient_at).toLocaleDateString("en-US")}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {/* What to Expect — Predictability Card */}
      {(claim.prediction || claim.estimated_reimbursement_amount != null) && (
        <PredictabilityCard
          prediction={claim.prediction}
          estimatedReimbursement={claim.estimated_reimbursement_amount}
          estimatedPatientCost={claim.estimated_patient_responsibility}
          payer={claim.payer}
        />
      )}

      {/* Step 1: Download Documents (shown when not in guided submission flow) */}
      {claim.documents.length > 0 &&
        !(claim.status === "sent_to_patient" && !hasSubmitted) && (
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2 mb-1">
            <FileText className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              Step 1: Download Your Documents
            </h2>
          </div>
          <p className="text-xs text-muted mb-4">
            Download these documents to include with your insurance submission.
          </p>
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
                      {formatFileSize(doc.file_size)}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleDownload(doc.file_path, doc.file_name, doc.id)
                    }
                    disabled={downloadingId === doc.id}
                    className="ml-3 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-gray-50 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 2: Submission Guidance + Confirm Submission */}
      {claim.status === "sent_to_patient" && !hasSubmitted && (
        <SubmissionGuidance
          guide={guide}
          documents={claim.documents}
          token={token}
          onDownload={handleDownload}
          downloadingId={downloadingId}
          onSuccess={() => router.refresh()}
        />
      )}

      {/* Outcome Hub — unified post-submission experience */}
      {claim.status === "patient_submitted" && (
        <OutcomeHub
          token={token}
          claimId={claim.id}
          guide={guide}
          onSuccess={() => router.refresh()}
        />
      )}

      {/* Outcome actions for processing status (no hub header) */}
      {claim.status === "processing" && (
        <>
          <UploadEobForm
            token={token}
            claimId={claim.id}
            onSuccess={() => router.refresh()}
          />
          <ReimbursementReceiptForm
            token={token}
            onSuccess={() => router.refresh()}
          />
          <DenialReportForm
            token={token}
            onSuccess={() => router.refresh()}
          />
        </>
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
          {totalReceived > 0 && (
            <div className="flex items-center justify-between">
              <dt className="text-sm text-muted">Total Received</dt>
              <dd className="text-sm font-medium text-green-700">
                ${totalReceived.toFixed(2)}
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border pt-3">
            <dt className="text-sm font-medium text-foreground">Remaining</dt>
            <dd
              className={`text-sm font-semibold ${
                chargeAmount - totalReceived > 0
                  ? "text-amber-600"
                  : "text-green-700"
              }`}
            >
              ${Math.max(0, chargeAmount - totalReceived).toFixed(2)}
            </dd>
          </div>
        </dl>

        {/* Patient reimbursement history */}
        {(claim.patient_reimbursements ?? []).length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <h3 className="text-xs font-medium text-muted uppercase tracking-wider mb-3">
              Your Reimbursements
            </h3>
            <div className="space-y-2">
              {claim.patient_reimbursements.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-muted">
                    {r.received_date
                      ? new Date(r.received_date).toLocaleDateString("en-US")
                      : "Date not specified"}
                    {r.method && ` (${r.method})`}
                  </span>
                  <span className="font-medium text-green-700">
                    ${Number(r.amount).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Provider-recorded reimbursements */}
        {claim.reimbursements.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <h3 className="text-xs font-medium text-muted uppercase tracking-wider mb-3">
              Provider-Recorded Payments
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
                      <span className="ml-2 text-xs font-mono">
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

      {/* Reimbursement Report Link */}
      {((claim.patient_reimbursements ?? []).length > 0 ||
        claim.reimbursements.length > 0) && (
        <Link
          href={`/claim/${token}/report`}
          className="flex items-center justify-center gap-2 rounded-xl border border-border bg-surface p-4 text-sm font-medium text-orange-600 transition-colors hover:bg-orange-50"
        >
          <BarChart3 className="h-4 w-4" />
          View Your Reimbursement Report
        </Link>
      )}

      {/* Activity Timeline */}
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
              return (
                <div
                  key={index}
                  className="relative flex gap-3 pb-4 last:pb-0"
                >
                  {!isLast && (
                    <div className="absolute left-[5px] top-3 bottom-0 w-px bg-border" />
                  )}
                  <div className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full bg-gray-400" />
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
        </div>
      )}

      {/* Footer */}
      <p className="text-center text-xs text-muted pb-4">
        Powered by Oonra &middot; Questions? Contact your provider.
      </p>
    </div>
  );
}

/* ── Predictability Card ── */

const confidenceColors: Record<string, string> = {
  High: "text-green-700",
  Medium: "text-amber-700",
  Low: "text-gray-600",
};

/**
 * Build the confidence detail string.
 * Examples:
 *   "Medium — based on 22 similar claims in your state"
 *   "Low — based on 7 similar claims nationwide for your insurer"
 *   "Low — based on standard rates for this type of service"
 */
function formatConfidenceDetail(prediction: PredictionData): string {
  const { confidence_score, comparable_claim_count, match_scope } = prediction;

  if (match_scope === "fallback" || comparable_claim_count === 0) {
    return `${confidence_score} — based on standard rates for this type of service`;
  }

  const scopeDescriptions: Record<string, string> = {
    county: "in your area",
    state: "in your state",
    national_payer: "nationwide for your insurer",
    national_cpt: "nationwide for this service",
  };
  const where = scopeDescriptions[match_scope] ?? "";

  return `${confidence_score} — based on ${comparable_claim_count} similar claims ${where}`.trim();
}

function PredictabilityCard({
  prediction,
  estimatedReimbursement,
  estimatedPatientCost,
  payer,
}: {
  prediction: PredictionData | null;
  estimatedReimbursement: number | null;
  estimatedPatientCost: number | null;
  payer: string;
}) {
  const reimbursement =
    prediction?.reimbursement_estimate ?? estimatedReimbursement;
  const patientCost =
    prediction?.patient_cost_estimate ?? estimatedPatientCost;
  const timeline = prediction?.reimbursement_timeline_estimate;
  const oonStatus = classifyOutOfNetworkCoverage(payer);
  const oonMsg = getOonWarning(oonStatus);

  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2 mb-4">
        <Calculator className="h-4 w-4 text-muted" />
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          What to Expect
        </h2>
      </div>
      <dl className="space-y-3">
        {reimbursement != null && (
          <div className="flex items-center justify-between">
            <dt className="text-sm text-muted">Estimated Reimbursement</dt>
            <dd className="text-sm font-medium text-green-700">
              ${Number(reimbursement).toFixed(2)}
            </dd>
          </div>
        )}
        {patientCost != null && (
          <div className="flex items-center justify-between">
            <dt className="text-sm text-muted">Estimated Cost to You</dt>
            <dd className="text-sm font-medium text-foreground">
              ${Number(patientCost).toFixed(2)}
            </dd>
          </div>
        )}
        {timeline && (
          <div className="flex items-center justify-between">
            <dt className="text-sm text-muted">
              Typical Reimbursement Timeline
            </dt>
            <dd className="text-sm font-medium text-foreground">{timeline}</dd>
          </div>
        )}
        {prediction?.confidence_score && (
          <div className="flex items-center justify-between">
            <dt className="text-sm text-muted">Confidence</dt>
            <dd
              className={`text-sm font-medium ${confidenceColors[prediction.confidence_score] ?? "text-foreground"}`}
            >
              {formatConfidenceDetail(prediction)}
            </dd>
          </div>
        )}
      </dl>
      {oonMsg && (
        <div className="mt-3 flex gap-2 rounded-lg bg-amber-50 px-3 py-2">
          <Info className="h-3.5 w-3.5 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-700">{oonMsg}</p>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">
        This estimate is directional and does not guarantee reimbursement.
        Actual amounts may vary depending on your insurance plan and out-of-network benefits.
      </p>
    </div>
  );
}

/* ── Submission Guidance ── */

function parseInstructionsToSteps(instructions: string): string[] {
  return instructions
    .split("\n")
    .map((line) => line.replace(/^\d+\.\s*/, "").trim())
    .filter((line) => line.length > 0);
}

function SubmissionGuidance({
  guide,
  documents,
  token,
  onDownload,
  downloadingId,
  onSuccess,
}: {
  guide: SubmissionGuide | null;
  documents: PublicClaimData["documents"];
  token: string;
  onDownload: (filePath: string, fileName: string, docId: string) => void;
  downloadingId: string | null;
  onSuccess: () => void;
}) {
  const [showConfirmForm, setShowConfirmForm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const payerName = guide?.payer_name ?? "your insurance";
  const processingDays = guide?.typical_processing_days;
  const processingWeeks = processingDays
    ? `${Math.floor(processingDays / 7)}–${Math.ceil(processingDays / 7) + 1} weeks`
    : null;

  // Use structured steps when available, fall back to parsing text instructions
  let instructionSteps: string[] = [];
  if (guide?.structured_steps && guide.structured_steps.length > 0) {
    instructionSteps = guide.structured_steps;
  } else if (guide?.preferred_method === "portal" && guide.portal_instructions) {
    instructionSteps = parseInstructionsToSteps(guide.portal_instructions);
  } else if (guide?.preferred_method === "mail" && guide.mail_instructions) {
    instructionSteps = parseInstructionsToSteps(guide.mail_instructions);
  }

  // Identify available documents
  const hasCms1500 = documents.some((d) => d.file_name.startsWith("CMS-1500"));
  const hasSuperbill = documents.some((d) => d.file_name.startsWith("Superbill"));

  async function handleConfirmSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setPending(true);
    setError(null);

    const result = await recordSubmission(
      token,
      (fd.get("method") as string) || null,
      (fd.get("confirmation_number") as string) || null,
      (fd.get("notes") as string) || null
    );

    if (result.error) {
      setError(result.error);
      setPending(false);
    } else {
      onSuccess();
    }
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="space-y-4">
      {/* Document Reassurance */}
      {(hasCms1500 || hasSuperbill) && (
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3">
            Before you start
          </p>
          <p className="text-xs text-muted mb-3">
            Your provider has prepared these documents for your submission:
          </p>
          <div className="space-y-2">
            {documents.map((doc) => {
              const displayName = doc.file_name.startsWith("Superbill")
                ? "Superbill"
                : doc.file_name.startsWith("CMS-1500")
                  ? "CMS-1500 Form"
                  : doc.file_name;
              return (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50/50 px-4 py-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Check className="h-4 w-4 shrink-0 text-green-600" />
                    <span className="text-sm font-medium text-foreground truncate">
                      {displayName}
                    </span>
                    <span className="text-xs text-muted">
                      — generated by your provider
                    </span>
                  </div>
                  <button
                    onClick={() => onDownload(doc.file_path, doc.file_name, doc.id)}
                    disabled={downloadingId === doc.id}
                    className="shrink-0 ml-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-gray-50 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Submission Instructions */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-6 space-y-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {guide?.preferred_method === "portal" ? (
              <ExternalLink className="h-4 w-4 text-blue-600" />
            ) : (
              <Mail className="h-4 w-4 text-blue-600" />
            )}
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              Submit to {payerName}
            </h2>
          </div>
          <p className="text-xs text-muted">
            Follow these steps to submit your claim for reimbursement.
          </p>
        </div>

        {/* Portal link */}
        {guide?.preferred_method === "portal" && guide.portal_url && (
          <a
            href={guide.portal_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <ExternalLink className="h-4 w-4" />
            Go to {payerName} Portal
          </a>
        )}

        {/* Mail address */}
        {guide?.preferred_method === "mail" && guide.mail_address && (
          <div className="rounded-lg bg-white/60 p-3">
            <p className="text-xs font-medium text-foreground uppercase tracking-wider mb-1">
              Mail To
            </p>
            <p className="text-sm text-foreground">{guide.mail_address}</p>
          </div>
        )}

        {/* Visual checklist */}
        {instructionSteps.length > 0 && (
          <div>
            <p className="text-xs font-medium text-foreground uppercase tracking-wider mb-2">
              Step-by-step
            </p>
            <ol className="space-y-2">
              {instructionSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="shrink-0 flex items-center justify-center h-5 w-5 rounded-full bg-blue-600 text-[10px] font-bold text-white mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-sm text-foreground leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* What to include — use required_documents array, fall back to boolean flags */}
        {guide && (guide.required_documents?.length || guide.requires_cms1500 || guide.requires_superbill || guide.additional_docs_notes) && (
          <div className="rounded-lg bg-white/60 p-3 text-xs text-muted">
            <p className="font-medium text-foreground mb-1">Documents to include:</p>
            <ul className="space-y-1">
              {guide.required_documents && guide.required_documents.length > 0 ? (
                <>
                  {guide.required_documents.map((doc) => {
                    const label = doc === "cms1500" ? "CMS-1500 form" : doc === "superbill" ? "Superbill" : doc;
                    const isAvailable = doc === "cms1500" ? hasCms1500 : doc === "superbill" ? hasSuperbill : false;
                    return (
                      <li key={doc} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-green-600" />
                        <span>{label} {isAvailable ? "(download above)" : ""}</span>
                      </li>
                    );
                  })}
                </>
              ) : (
                <>
                  {guide.requires_cms1500 && (
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-green-600" />
                      <span>CMS-1500 form {hasCms1500 ? "(download above)" : ""}</span>
                    </li>
                  )}
                  {guide.requires_superbill && (
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-green-600" />
                      <span>Superbill {hasSuperbill ? "(download above)" : ""}</span>
                    </li>
                  )}
                </>
              )}
              {guide.additional_docs_notes && (
                <li className="flex items-center gap-2">
                  <Circle className="h-3.5 w-3.5 text-muted" />
                  <span>{guide.additional_docs_notes}</span>
                </li>
              )}
            </ul>
          </div>
        )}

        {guide?.notes && (
          <p className="text-xs text-muted italic">{guide.notes}</p>
        )}
      </div>

      {/* After You Submit — return step + confirm */}
      <div className="rounded-xl border border-green-200 bg-green-50/50 p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-1">
            After you submit
          </h2>
          <p className="text-sm text-muted">
            Once you&apos;ve submitted your claim in the {payerName} portal, come
            back here and confirm so your provider can track it.
          </p>
        </div>

        {!showConfirmForm ? (
          <>
            <button
              onClick={() => setShowConfirmForm(true)}
              className="w-full rounded-lg bg-green-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-green-700"
            >
              I Submitted My Claim
            </button>
            <p className="text-xs text-muted text-center">
              This lets your provider track your reimbursement and helps improve
              estimates for future patients.
            </p>
          </>
        ) : (
          <form onSubmit={handleConfirmSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                How did you submit?
              </label>
              <select
                name="method"
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
              >
                <option value="portal">Online portal</option>
                <option value="mail">Mail</option>
                <option value="fax">Fax</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Confirmation number (optional)
              </label>
              <input
                name="confirmation_number"
                type="text"
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
                placeholder="e.g. CLM-2025-12345"
              />
              <p className="mt-1 text-xs text-muted">
                If the portal gave you a confirmation number, enter it here.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Notes (optional)
              </label>
              <textarea
                name="notes"
                rows={2}
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
                placeholder="Any additional details..."
              />
            </div>
            {error && <p className="text-sm text-red-700">{error}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={pending}
                className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
              >
                {pending ? "Confirming..." : "Confirm Submission"}
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmForm(false)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-white"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Timeline messaging */}
      {processingDays && (
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-start gap-3">
            <Clock className="h-4 w-4 text-muted shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-foreground">
                Most {payerName} reimbursements take {processingWeeks}.
              </p>
              <p className="mt-1 text-xs text-muted">
                If you haven&apos;t received a response after {processingDays} days,
                contact {payerName} member services.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Save this page */}
      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">
              Save this page for later
            </p>
            <p className="text-xs text-muted mt-0.5">
              Return here when you receive your Explanation of Benefits.
            </p>
          </div>
          <button
            onClick={handleCopyLink}
            className="shrink-0 ml-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-gray-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-green-600" />
                Link copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Link
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Submission Form (standalone, used as fallback when no guide exists) ── */

function SubmissionForm({
  token,
  onSuccess,
}: {
  token: string;
  onSuccess: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setPending(true);
    setError(null);

    const result = await recordSubmission(
      token,
      (fd.get("method") as string) || null,
      (fd.get("confirmation_number") as string) || null,
      (fd.get("notes") as string) || null
    );

    if (result.error) {
      setError(result.error);
      setPending(false);
    } else {
      onSuccess();
    }
  }

  if (!open) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50/50 p-6">
        <div className="flex items-center gap-2 mb-1">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Step 3: Confirm Submission
          </h2>
        </div>
        <p className="text-xs text-muted mb-4">
          After you&apos;ve submitted your claim to insurance, let us know so we
          can track it.
        </p>
        <button
          onClick={() => setOpen(true)}
          className="w-full rounded-lg bg-green-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green-700"
        >
          I Submitted My Claim
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-green-200 bg-green-50/50 p-6">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
        Confirm Submission
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            How did you submit?
          </label>
          <select
            name="method"
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
          >
            <option value="portal">Online portal</option>
            <option value="mail">Mail</option>
            <option value="fax">Fax</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Confirmation number (optional)
          </label>
          <input
            name="confirmation_number"
            type="text"
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            placeholder="e.g. CLM-2025-12345"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Notes (optional)
          </label>
          <textarea
            name="notes"
            rows={2}
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            placeholder="Any additional details..."
          />
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
          >
            {pending ? "Confirming..." : "Confirm"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-white"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

/* ── Upload EOB Form ── */

function UploadEobForm({
  token,
  claimId,
  onSuccess,
  initialOpen = false,
}: {
  token: string;
  claimId: string;
  onSuccess: () => void;
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [parsed, setParsed] = useState<EobParseResult | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setPending(true);
    setError(null);

    const result = await uploadPatientDocument(token, claimId, fd);

    if (result.error) {
      setError(result.error);
    } else {
      const parsedData = result.parsed ?? null;
      setSuccess(true);
      setParsed(parsedData);
      const hasParsedData = parsedData && parsedData.confidence !== "none";
      setTimeout(() => onSuccess(), hasParsedData ? 4000 : 1500);
    }
    setPending(false);
  }

  if (!open) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2 mb-1">
          <Upload className="h-4 w-4 text-muted" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Upload EOB
          </h2>
        </div>
        <p className="text-xs text-muted mb-3">
          Received an Explanation of Benefits from your insurance? Upload it
          here.
        </p>
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-gray-50"
        >
          Upload Document
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
        Upload EOB
      </h2>

      {/* Success: high/medium confidence — auto-saved */}
      {success && parsed && (parsed.confidence === "high" || parsed.confidence === "medium") ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-green-200 bg-green-50 p-4">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <p className="text-sm font-semibold text-green-800">
                Detected from your EOB
              </p>
              <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${
                parsed.confidence === "high"
                  ? "bg-green-100 text-green-700"
                  : "bg-yellow-100 text-yellow-700"
              }`}>
                {parsed.confidence} confidence
              </span>
            </div>
            <p className="text-xs text-green-700 mb-3">
              These values were automatically saved from your uploaded document.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {parsed.paid_amount !== null && (
                <div>
                  <p className="text-xs text-green-600 mb-0.5">Plan Paid</p>
                  <p className="text-sm font-semibold text-green-800">
                    ${parsed.paid_amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                </div>
              )}
              {parsed.allowed_amount !== null && (
                <div>
                  <p className="text-xs text-green-600 mb-0.5">Allowed Amount</p>
                  <p className="text-sm font-semibold text-green-800">
                    ${parsed.allowed_amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                </div>
              )}
              {parsed.patient_responsibility !== null && (
                <div>
                  <p className="text-xs text-green-600 mb-0.5">Your Responsibility</p>
                  <p className="text-sm font-semibold text-green-800">
                    ${parsed.patient_responsibility.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                </div>
              )}
              {parsed.claim_number && (
                <div>
                  <p className="text-xs text-green-600 mb-0.5">Claim Number</p>
                  <p className="text-sm font-semibold text-green-800">{parsed.claim_number}</p>
                </div>
              )}
              {parsed.date_processed && (
                <div>
                  <p className="text-xs text-green-600 mb-0.5">Date Processed</p>
                  <p className="text-sm font-semibold text-green-800">
                    {new Date(parsed.date_processed + "T00:00:00").toLocaleDateString("en-US")}
                  </p>
                </div>
              )}
            </div>
          </div>
          <p className="text-xs text-muted">
            If anything looks incorrect, you can update it using the
            reimbursement form below.
          </p>
        </div>
      ) : success && parsed && parsed.confidence === "low" ? (
        /* Success: low confidence — show detected values but prompt manual confirmation */
        <div className="space-y-4">
          <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
            <div className="flex items-center gap-2 mb-1">
              <AlertCircle className="h-5 w-5 text-yellow-600" />
              <p className="text-sm font-semibold text-yellow-800">
                Detected from your EOB — please confirm
              </p>
              <span className="ml-auto rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">
                low confidence
              </span>
            </div>
            <p className="text-xs text-yellow-700 mb-3">
              We found some values but couldn&apos;t confirm them reliably.
              Please review and enter the correct amounts using the
              reimbursement form below.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {parsed.paid_amount !== null && (
                <div>
                  <p className="text-xs text-yellow-600 mb-0.5">Plan Paid (detected)</p>
                  <p className="text-sm font-semibold text-yellow-800">
                    ${parsed.paid_amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                </div>
              )}
              {parsed.allowed_amount !== null && (
                <div>
                  <p className="text-xs text-yellow-600 mb-0.5">Allowed Amount (detected)</p>
                  <p className="text-sm font-semibold text-yellow-800">
                    ${parsed.allowed_amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                </div>
              )}
              {parsed.patient_responsibility !== null && (
                <div>
                  <p className="text-xs text-yellow-600 mb-0.5">Your Responsibility (detected)</p>
                  <p className="text-sm font-semibold text-yellow-800">
                    ${parsed.patient_responsibility.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : success ? (
        /* Success: no parsed data at all */
        <div className="space-y-3">
          <div className="rounded-lg border border-green-200 bg-green-50 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <p className="text-sm font-medium text-green-800">
                Document uploaded successfully.
              </p>
            </div>
          </div>
          <p className="text-xs text-muted">
            We couldn&apos;t automatically read reimbursement data from this
            document. You can enter the details manually using the reimbursement
            form below.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1">
              Document type
            </label>
            <select
              name="document_type"
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            >
              <option value="eob">Explanation of Benefits (EOB)</option>
              <option value="denial_letter">Denial Letter</option>
              <option value="reimbursement_receipt">Reimbursement Receipt</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground mb-1">
              File
            </label>
            <input
              name="file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              required
              className="w-full text-sm"
            />
          </div>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="flex-1 rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
            >
              {pending ? "Uploading & analyzing..." : "Upload"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ── Reimbursement Receipt Form ── */

function ReimbursementReceiptForm({
  token,
  onSuccess,
  initialOpen = false,
}: {
  token: string;
  onSuccess: () => void;
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const amount = parseFloat(fd.get("amount") as string);
    if (!amount || amount <= 0) {
      setError("Please enter a valid amount.");
      return;
    }
    setPending(true);
    setError(null);

    const result = await recordReimbursementReceipt(
      token,
      amount,
      (fd.get("received_date") as string) || null,
      (fd.get("method") as string) || null,
      (fd.get("eob_reference") as string) || null,
      (fd.get("notes") as string) || null
    );

    if (result.error) {
      setError(result.error);
      setPending(false);
    } else {
      onSuccess();
    }
  }

  if (!open) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50/50 p-6">
        <div className="flex items-center gap-2 mb-1">
          <DollarSign className="h-4 w-4 text-green-600" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Received a Reimbursement?
          </h2>
        </div>
        <p className="text-xs text-muted mb-3">
          Got a check or direct deposit from your insurance? Record it here.
        </p>
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700"
        >
          I Received a Reimbursement
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-green-200 bg-green-50/50 p-6">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
        Record Reimbursement
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Amount received
          </label>
          <input
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            placeholder="0.00"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Date received
          </label>
          <input
            name="received_date"
            type="date"
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            How was it received?
          </label>
          <select
            name="method"
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
          >
            <option value="check">Check</option>
            <option value="direct_deposit">Direct Deposit</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Check/EOB number (optional)
          </label>
          <input
            name="eob_reference"
            type="text"
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Notes (optional)
          </label>
          <textarea
            name="notes"
            rows={2}
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            placeholder="Any additional details..."
          />
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
          >
            {pending ? "Recording..." : "Record Reimbursement"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-white"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

/* ── Outcome Hub ── */

function OutcomeHub({
  token,
  claimId,
  guide,
  onSuccess,
}: {
  token: string;
  claimId: string;
  guide: { payer_name: string; typical_processing_days: number | null } | null;
  onSuccess: () => void;
}) {
  const [activePanel, setActivePanel] = useState<
    "reimbursement" | "eob" | "denial" | null
  >(null);
  const [copied, setCopied] = useState(false);

  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-6 space-y-5">
      {/* Header */}
      <div className="text-center">
        <CheckCircle2 className="mx-auto h-7 w-7 text-green-500 mb-2" />
        <p className="text-base font-semibold text-foreground">
          You submitted your claim!
        </p>
        <p className="mt-1 text-sm text-muted">
          Your insurance is now reviewing it.
          {guide?.typical_processing_days
            ? ` ${guide.payer_name} typically takes ~${guide.typical_processing_days} days to process.`
            : " Processing times vary by insurance company."}
        </p>
      </div>

      {/* Action Buttons */}
      <div>
        <p className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3">
          When you hear back
        </p>
        <div className="space-y-2">
          <button
            onClick={() =>
              setActivePanel(activePanel === "reimbursement" ? null : "reimbursement")
            }
            className="w-full flex items-center gap-3 rounded-lg bg-green-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-green-700"
          >
            <DollarSign className="h-4 w-4" />
            I Got Reimbursed
          </button>
          <button
            onClick={() =>
              setActivePanel(activePanel === "eob" ? null : "eob")
            }
            className="w-full flex items-center gap-3 rounded-lg border border-border bg-white px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-gray-50"
          >
            <Upload className="h-4 w-4 text-muted" />
            Upload EOB or Document
          </button>
          <button
            onClick={() =>
              setActivePanel(activePanel === "denial" ? null : "denial")
            }
            className="w-full flex items-center gap-3 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
          >
            <AlertCircle className="h-4 w-4" />
            My Claim Was Denied
          </button>
        </div>
      </div>

      {/* Inline form panels */}
      {activePanel === "reimbursement" && (
        <ReimbursementReceiptForm token={token} onSuccess={onSuccess} initialOpen />
      )}
      {activePanel === "eob" && (
        <UploadEobForm
          token={token}
          claimId={claimId}
          onSuccess={onSuccess}
          initialOpen
        />
      )}
      {activePanel === "denial" && (
        <DenialReportForm token={token} onSuccess={onSuccess} initialOpen />
      )}

      {/* Why report */}
      <div className="rounded-lg bg-white/60 p-4">
        <p className="text-xs font-medium text-foreground mb-1">
          Why report your outcome?
        </p>
        <p className="text-xs text-muted leading-relaxed">
          Reporting helps your provider track your claim and improves
          reimbursement estimates for future patients. It only takes a minute.
        </p>
      </div>

      {/* Save this page */}
      <div className="flex items-center justify-between rounded-lg bg-white/60 p-4">
        <div>
          <p className="text-xs font-medium text-foreground">Save this page</p>
          <p className="text-xs text-muted">
            Bookmark this link to come back when your insurance responds.
          </p>
        </div>
        <button
          onClick={handleCopyLink}
          className="shrink-0 ml-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-gray-50"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-green-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Link
            </>
          )}
        </button>
      </div>
    </div>
  );
}

/* ── Denial Report Form ── */

function DenialReportForm({
  token,
  onSuccess,
  initialOpen = false,
}: {
  token: string;
  onSuccess: () => void;
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setPending(true);
    setError(null);

    const result = await reportDenial(
      token,
      (fd.get("reason") as string) || null
    );

    if (result.error) {
      setError(result.error);
      setPending(false);
    } else {
      onSuccess();
    }
  }

  if (!open) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2 mb-1">
          <AlertCircle className="h-4 w-4 text-muted" />
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
            Claim Denied?
          </h2>
        </div>
        <p className="text-xs text-muted mb-3">
          If your insurance denied this claim, report it here.
        </p>
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
        >
          Report Denial
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-red-200 bg-red-50/50 p-6">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
        Report Denial
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1">
            Denial reason (optional)
          </label>
          <textarea
            name="reason"
            rows={2}
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            placeholder="e.g. Out-of-network not covered, pre-authorization required..."
          />
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
          >
            {pending ? "Reporting..." : "Report Denial"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-white"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
