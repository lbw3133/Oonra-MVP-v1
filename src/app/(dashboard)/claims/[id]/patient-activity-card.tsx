import { CheckCircle2, Upload, DollarSign, XCircle } from "lucide-react";

interface PatientSubmission {
  id: string;
  submitted_at: string;
  submission_method: string | null;
  confirmation_number: string | null;
}

interface PatientDocument {
  id: string;
  document_type: string;
  file_name: string;
  uploaded_at: string;
}

interface PatientReimbursement {
  id: string;
  amount: number;
  received_date: string | null;
  method: string | null;
}

export function PatientActivityCard({
  submissions,
  documents,
  reimbursements,
  claimStatus,
}: {
  submissions: PatientSubmission[];
  documents: PatientDocument[];
  reimbursements: PatientReimbursement[];
  claimStatus: string;
}) {
  const hasActivity =
    submissions.length > 0 || documents.length > 0 || reimbursements.length > 0;

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
        Patient Activity
      </h2>

      {!hasActivity ? (
        <p className="text-sm text-muted">
          {claimStatus === "sent_to_patient"
            ? "Waiting for patient to submit claim."
            : "No patient activity yet."}
        </p>
      ) : (
        <div className="space-y-3">
          {submissions.map((s) => (
            <div
              key={s.id}
              className="flex items-start gap-2.5 text-sm"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
              <div>
                <p className="font-medium text-foreground">
                  Patient submitted to payer
                </p>
                <p className="text-xs text-muted">
                  {new Date(s.submitted_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                  {s.submission_method && ` via ${s.submission_method}`}
                  {s.confirmation_number && ` (ref: ${s.confirmation_number})`}
                </p>
              </div>
            </div>
          ))}

          {documents.map((d) => (
            <div
              key={d.id}
              className="flex items-start gap-2.5 text-sm"
            >
              <Upload className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <div>
                <p className="font-medium text-foreground">
                  {d.document_type === "eob"
                    ? "EOB uploaded"
                    : d.document_type === "denial_letter"
                      ? "Denial letter uploaded"
                      : `Document uploaded: ${d.file_name}`}
                </p>
                <p className="text-xs text-muted">
                  {new Date(d.uploaded_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>
          ))}

          {reimbursements.map((r) => (
            <div
              key={r.id}
              className="flex items-start gap-2.5 text-sm"
            >
              <DollarSign className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
              <div>
                <p className="font-medium text-foreground">
                  Patient received ${Number(r.amount).toFixed(2)}
                </p>
                <p className="text-xs text-muted">
                  {r.received_date
                    ? new Date(r.received_date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "Date not specified"}
                  {r.method && ` via ${r.method}`}
                </p>
              </div>
            </div>
          ))}

          {claimStatus === "denied" && (
            <div className="flex items-start gap-2.5 text-sm">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              <div>
                <p className="font-medium text-foreground">
                  Claim denied
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
