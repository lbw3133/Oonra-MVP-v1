import { ClaimStatus } from "@/lib/types";

const statusConfig: Record<
  ClaimStatus,
  { label: string; className: string }
> = {
  draft: {
    label: "Draft",
    className: "bg-gray-100 text-gray-700",
  },
  sent_to_patient: {
    label: "Sent to Patient",
    className: "bg-blue-50 text-blue-700",
  },
  patient_submitted: {
    label: "Submitted by Patient",
    className: "bg-indigo-50 text-indigo-700",
  },
  submitted: {
    label: "Sent to Patient",
    className: "bg-blue-50 text-blue-700",
  },
  processing: {
    label: "Payer Reviewing",
    className: "bg-yellow-50 text-yellow-700",
  },
  insurance_paid: {
    label: "Insurance Paid",
    className: "bg-purple-50 text-purple-700",
  },
  patient_paid: {
    label: "Patient Received",
    className: "bg-teal-50 text-teal-700",
  },
  reimbursed: {
    label: "Fully Reimbursed",
    className: "bg-green-50 text-green-700",
  },
  denied: {
    label: "Denied",
    className: "bg-red-50 text-red-700",
  },
};

export function StatusBadge({ status }: { status: ClaimStatus }) {
  const config = statusConfig[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${config.className}`}
    >
      {config.label}
    </span>
  );
}
