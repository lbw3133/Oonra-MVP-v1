export type ClaimStatus =
  | "draft"
  | "sent_to_patient"
  | "patient_submitted"
  | "submitted"
  | "processing"
  | "insurance_paid"
  | "patient_paid"
  | "reimbursed"
  | "denied";

export type ClinicRole = "owner" | "admin" | "staff";

export interface ClinicMembership {
  id: string;
  clinic_id: string;
  user_id: string;
  role: ClinicRole;
  created_at: string;
}

export interface Clinic {
  id: string;
  name: string;
  npi: string | null;
  tax_id: string | null;
  phone: string | null;
  address: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  taxonomy_code: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  clinic_id: string;
  full_name: string;
  email: string;
  role: "admin" | "provider";
  created_at: string;
}

export interface Patient {
  id: string;
  clinic_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  email: string | null;
  phone: string | null;
  insurance_payer: string | null;
  insurance_member_id: string | null;
  insurance_group_id: string | null;
  subscriber_name: string | null;
  subscriber_dob: string | null;
  relationship_to_subscriber: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  sex: string | null;
  consent_signed: boolean;
  consent_signed_at: string | null;
  created_at: string;
}

export interface Payer {
  id: string;
  clinic_id: string;
  name: string;
  payer_type: string | null;
  claims_address: string | null;
  portal_url: string | null;
  notes: string | null;
  created_at: string;
}

export interface Claim {
  id: string;
  clinic_id: string;
  patient_id: string;
  payer: string;
  payer_id: string | null;
  cpt_code: string;
  diagnosis_code: string;
  charge_amount: number;
  date_of_service: string;
  status: ClaimStatus;
  notes: string | null;
  submitted_at: string | null;
  submission_reference: string | null;
  submission_method: string | null;
  insurance_paid_at: string | null;
  insurance_paid_amount: number | null;
  patient_paid_at: string | null;
  patient_paid_amount: number | null;
  collection_notes: string | null;
  estimated_reimbursement_amount: number | null;
  estimated_patient_responsibility: number | null;
  estimate_confidence_label: string | null;
  estimate_notes: string | null;
  estimate_source: string | null;
  place_of_service: string | null;
  service_units: number | null;
  rendering_provider_name: string | null;
  rendering_provider_npi: string | null;
  modifiers: string | null;
  public_token: string;
  sent_to_patient_at: string | null;
  created_at: string;
  updated_at: string;
  patient?: Patient;
  payer_record?: Payer;
}

export interface Reimbursement {
  id: string;
  claim_id: string;
  amount: number;
  paid_date: string | null;
  eob_reference: string | null;
  notes: string | null;
  created_at: string;
  claim?: Claim;
}

export interface ClaimEvent {
  id: string;
  claim_id: string;
  event_type: string;
  event_description: string;
  created_at: string;
  created_by: string | null;
}

export interface ClaimFollowup {
  id: string;
  claim_id: string;
  clinic_id: string;
  note: string;
  due_date: string | null;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
}

export interface ClaimDenial {
  id: string;
  claim_id: string;
  clinic_id: string;
  denial_reason: string;
  denial_code: string | null;
  denial_date: string;
  appeal_deadline: string | null;
  appeal_submitted_at: string | null;
  appeal_notes: string | null;
  created_at: string;
}

export interface SubmissionGuide {
  id: string;
  payer_name: string;
  preferred_method: string;
  portal_url: string | null;
  portal_instructions: string | null;
  mail_address: string | null;
  mail_instructions: string | null;
  fax_number: string | null;
  fax_instructions: string | null;
  requires_cms1500: boolean;
  requires_superbill: boolean;
  additional_docs_notes: string | null;
  typical_processing_days: number | null;
  notes: string | null;
  structured_steps: string[] | null;
  required_documents: string[] | null;
}

export interface PatientSubmission {
  id: string;
  submitted_at: string;
  submission_method: string | null;
  confirmation_number: string | null;
  notes: string | null;
}

export interface PatientDocument {
  id: string;
  document_type: string;
  file_name: string;
  file_size: number;
  file_path: string;
  uploaded_at: string;
  notes: string | null;
}

export interface PatientReimbursement {
  id: string;
  amount: number;
  received_date: string | null;
  method: string | null;
  eob_reference: string | null;
  notes: string | null;
  created_at: string;
  allowed_amount: number | null;
  patient_responsibility: number | null;
  eob_claim_number: string | null;
  processed_date: string | null;
  source_document_id: string | null;
  parse_confidence: string | null;
}

export type MatchScope =
  | "county"
  | "state"
  | "national_payer"
  | "national_cpt"
  | "fallback";

export interface PredictionData {
  reimbursement_estimate: number;
  patient_cost_estimate: number;
  reimbursement_timeline_estimate: string;
  confidence_score: "Low" | "Medium" | "High";
  comparable_claim_count: number;
  match_scope: MatchScope;
  match_scope_label: string;
}

export interface PublicClaimData {
  id: string;
  status: ClaimStatus;
  payer: string;
  cpt_code: string;
  diagnosis_code: string;
  charge_amount: number;
  date_of_service: string;
  submitted_at: string | null;
  sent_to_patient_at: string | null;
  insurance_paid_amount: number | null;
  patient_paid_amount: number | null;
  created_at: string;
  updated_at: string;
  estimated_reimbursement_amount: number | null;
  estimated_patient_responsibility: number | null;
  prediction: PredictionData | null;
  patient_name: string;
  reimbursements: Array<{
    amount: number;
    paid_date: string | null;
    eob_reference: string | null;
  }>;
  events: Array<{
    event_type: string;
    event_description: string;
    created_at: string;
  }>;
  documents: Array<{
    id: string;
    file_name: string;
    file_size: number;
    file_path: string;
    uploaded_at: string;
  }>;
  submission_guide: SubmissionGuide | null;
  patient_submissions: PatientSubmission[];
  patient_documents: PatientDocument[];
  patient_reimbursements: PatientReimbursement[];
}

export interface ClaimDocument {
  id: string;
  claim_id: string;
  clinic_id: string;
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export interface BenchmarkSource {
  id: string;
  name: string;
  description: string | null;
  source_type: string;
  imported_at: string;
  imported_by: string | null;
  created_at: string;
}

export interface BenchmarkRate {
  id: string;
  source_id: string;
  cpt_code: string;
  payer: string | null;
  state: string | null;
  zip_prefix: string | null;
  provider_type: string | null;
  rate: number;
  confidence: string;
  effective_date: string | null;
  notes: string | null;
  created_at: string;
}
