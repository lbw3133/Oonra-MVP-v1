import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getProfile, getPatients, getPayers } from "@/lib/queries";
import { ClaimForm } from "./claim-form";

export default async function NewClaimPage({
  searchParams,
}: {
  searchParams: Promise<{ patient?: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const [patients, payers, resolvedParams] = await Promise.all([
    getPatients(profile.clinic_id),
    getPayers(profile.clinic_id),
    searchParams,
  ]);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/claims"
          className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground transition-colors mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Claims
        </Link>
        <PageHeader
          title="New Claim"
          description="Create a new out-of-network reimbursement claim."
        />
      </div>

      <ClaimForm
        patients={patients.map((p) => ({
          id: p.id,
          first_name: p.first_name,
          last_name: p.last_name,
          insurance_payer: p.insurance_payer,
          consent_signed: p.consent_signed,
        }))}
        payers={payers.map((p) => ({ id: p.id, name: p.name }))}
        initialPatientId={resolvedParams.patient}
      />
    </div>
  );
}
