/**
 * CMS-1500 field validation.
 * Returns a list of missing required fields.
 */

import type { CMS1500Input } from "./cms1500-mapper";

export interface CMS1500ValidationResult {
  valid: boolean;
  missing: string[];
}

export function validateCMS1500(input: CMS1500Input): CMS1500ValidationResult {
  const missing: string[] = [];

  // Patient
  if (!input.patient.first_name || !input.patient.last_name) {
    missing.push("Patient name");
  }
  if (!input.patient.date_of_birth) {
    missing.push("Patient date of birth");
  }
  if (!input.patient.sex) {
    missing.push("Patient sex");
  }
  if (!input.patient.address_street || !input.patient.address_city || !input.patient.address_state || !input.patient.address_zip) {
    missing.push("Patient address");
  }
  if (!input.patient.insurance_member_id) {
    missing.push("Insurance member ID");
  }

  // Claim
  if (!input.claim.diagnosis_code) {
    missing.push("Diagnosis code");
  }
  if (!input.claim.cpt_code) {
    missing.push("CPT code");
  }
  if (!input.claim.date_of_service) {
    missing.push("Date of service");
  }
  if (!input.claim.charge_amount || Number(input.claim.charge_amount) <= 0) {
    missing.push("Charge amount");
  }
  if (!input.claim.place_of_service) {
    missing.push("Place of service");
  }
  if (!input.claim.service_units || input.claim.service_units < 1) {
    missing.push("Service units");
  }

  // Clinic
  if (!input.clinic.name) {
    missing.push("Clinic name");
  }
  if (!input.clinic.npi) {
    missing.push("Clinic NPI");
  }
  if (!input.clinic.address_street || !input.clinic.address_city || !input.clinic.address_state || !input.clinic.address_zip) {
    missing.push("Clinic address");
  }

  return {
    valid: missing.length === 0,
    missing,
  };
}
