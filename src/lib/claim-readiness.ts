export interface ReadinessCheck {
  label: string;
  met: boolean;
}

export interface ReadinessResult {
  ready: boolean;
  checks: ReadinessCheck[];
}

export function evaluateReadiness(
  claim: {
    payer: string;
    cpt_code: string;
    diagnosis_code: string;
    date_of_service: string;
    charge_amount: number;
    place_of_service?: string | null;
  },
  patient: {
    first_name?: string;
    last_name?: string;
    date_of_birth?: string;
    insurance_member_id?: string | null;
    address_street?: string | null;
    address_city?: string | null;
    address_state?: string | null;
    address_zip?: string | null;
    consent_signed?: boolean;
  } | null,
  clinic?: {
    npi?: string | null;
    address_street?: string | null;
    address_city?: string | null;
    address_state?: string | null;
    address_zip?: string | null;
  } | null
): ReadinessResult {
  const checks: ReadinessCheck[] = [
    { label: "Patient", met: !!patient?.first_name },
    { label: "Patient DOB", met: !!patient?.date_of_birth },
    { label: "Patient address", met: !!(patient?.address_street && patient?.address_city && patient?.address_state && patient?.address_zip) },
    { label: "Insurance payer", met: !!claim.payer },
    { label: "Member ID", met: !!patient?.insurance_member_id },
    { label: "Patient consent", met: !!patient?.consent_signed },
    { label: "CPT code", met: !!claim.cpt_code },
    { label: "Diagnosis code", met: !!claim.diagnosis_code },
    { label: "Date of service", met: !!claim.date_of_service },
    { label: "Charge amount", met: Number(claim.charge_amount) > 0 },
    { label: "Place of service", met: !!claim.place_of_service },
    { label: "Clinic NPI", met: !!clinic?.npi },
    { label: "Clinic address", met: !!(clinic?.address_street && clinic?.address_city && clinic?.address_state && clinic?.address_zip) },
  ];

  return {
    ready: checks.every((c) => c.met),
    checks,
  };
}
