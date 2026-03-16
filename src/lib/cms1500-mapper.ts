/**
 * CMS-1500 Mapper
 *
 * Converts claim + patient + clinic data into CMS-1500 field values.
 * This module is pure data transformation — no PDF/rendering logic.
 */

export interface CMS1500Data {
  // PATIENT / INSURED
  box1a_memberId: string;
  box2_patientName: string;
  box3_patientDob: string;
  box3_patientSex: "M" | "F" | "";
  box4_subscriberName: string;
  box5_patientAddress: {
    street: string;
    city: string;
    state: string;
    zip: string;
  };
  box6_relationship: string;
  box7_insuredAddress: {
    street: string;
    city: string;
    state: string;
    zip: string;
  };
  box11_groupId: string;
  box11a_subscriberDob: string;

  // PROVIDER
  box25_taxId: string;
  box31_providerSignature: string;
  box32_facilityName: string;
  box32_facilityAddress: {
    street: string;
    city: string;
    state: string;
    zip: string;
  };
  box33_billingName: string;
  box33_billingAddress: {
    street: string;
    city: string;
    state: string;
    zip: string;
  };
  box33_billingPhone: string;
  box33a_billingNpi: string;
  box33b_taxonomyCode: string;

  // CLAIM / SERVICE LINE
  box21_diagnosisCode: string;
  box21_icdIndicator: "0"; // ICD-10
  serviceLine: {
    box24a_dateOfService: string;
    box24b_placeOfService: string;
    box24d_cptCode: string;
    box24d_modifiers: string;
    box24e_diagnosisPointer: string;
    box24f_chargeAmount: string;
    box24g_units: string;
    box24j_renderingNpi: string;
  };

  // TOTALS
  box28_totalCharge: string;
  box26_patientAccountNo: string;
}

export interface CMS1500Input {
  claim: {
    id: string;
    cpt_code: string;
    diagnosis_code: string;
    charge_amount: number;
    date_of_service: string;
    place_of_service: string | null;
    service_units: number | null;
    modifiers: string | null;
    rendering_provider_name: string | null;
    rendering_provider_npi: string | null;
  };
  patient: {
    first_name: string;
    last_name: string;
    date_of_birth: string | null;
    sex: string | null;
    address_street: string | null;
    address_city: string | null;
    address_state: string | null;
    address_zip: string | null;
    insurance_member_id: string | null;
    insurance_group_id: string | null;
    subscriber_name: string | null;
    subscriber_dob: string | null;
    relationship_to_subscriber: string | null;
  };
  clinic: {
    name: string;
    npi: string | null;
    tax_id: string | null;
    phone: string | null;
    address_street: string | null;
    address_city: string | null;
    address_state: string | null;
    address_zip: string | null;
    taxonomy_code: string | null;
  };
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;
}

function formatCurrency(amount: number): string {
  return amount.toFixed(2);
}

export function mapToCMS1500(input: CMS1500Input): CMS1500Data {
  const { claim, patient, clinic } = input;

  const patientAddress = {
    street: patient.address_street || "",
    city: patient.address_city || "",
    state: patient.address_state || "",
    zip: patient.address_zip || "",
  };

  const clinicAddress = {
    street: clinic.address_street || "",
    city: clinic.address_city || "",
    state: clinic.address_state || "",
    zip: clinic.address_zip || "",
  };

  const sex = patient.sex === "M" || patient.sex === "F" ? patient.sex : "";

  return {
    // PATIENT / INSURED
    box1a_memberId: patient.insurance_member_id || "",
    box2_patientName: `${patient.last_name}, ${patient.first_name}`,
    box3_patientDob: formatDate(patient.date_of_birth),
    box3_patientSex: sex,
    box4_subscriberName: patient.subscriber_name || `${patient.last_name}, ${patient.first_name}`,
    box5_patientAddress: patientAddress,
    box6_relationship: patient.relationship_to_subscriber || "Self",
    box7_insuredAddress: patientAddress, // MVP: use patient address
    box11_groupId: patient.insurance_group_id || "",
    box11a_subscriberDob: formatDate(patient.subscriber_dob),

    // PROVIDER
    box25_taxId: clinic.tax_id || "",
    box31_providerSignature: claim.rendering_provider_name || clinic.name,
    box32_facilityName: clinic.name,
    box32_facilityAddress: clinicAddress,
    box33_billingName: clinic.name,
    box33_billingAddress: clinicAddress,
    box33_billingPhone: clinic.phone || "",
    box33a_billingNpi: clinic.npi || "",
    box33b_taxonomyCode: clinic.taxonomy_code || "",

    // CLAIM / SERVICE LINE
    box21_diagnosisCode: claim.diagnosis_code,
    box21_icdIndicator: "0", // ICD-10
    serviceLine: {
      box24a_dateOfService: formatDate(claim.date_of_service),
      box24b_placeOfService: claim.place_of_service || "11",
      box24d_cptCode: claim.cpt_code,
      box24d_modifiers: claim.modifiers || "",
      box24e_diagnosisPointer: "A",
      box24f_chargeAmount: formatCurrency(Number(claim.charge_amount)),
      box24g_units: String(claim.service_units ?? 1),
      box24j_renderingNpi: claim.rendering_provider_npi || clinic.npi || "",
    },

    // TOTALS
    box28_totalCharge: formatCurrency(Number(claim.charge_amount)),
    box26_patientAccountNo: claim.id.slice(0, 8).toUpperCase(),
  };
}
