/**
 * Lightweight billing data validation utilities.
 * Used in server actions to prevent obviously bad data.
 */

/** NPI: must be exactly 10 digits */
export function validateNpi(npi: string): string | null {
  if (!npi) return null; // optional field
  const cleaned = npi.replace(/\D/g, "");
  if (cleaned.length !== 10) return "NPI must be exactly 10 digits (e.g. 1234567890).";
  return null;
}

/** Taxonomy code: must be exactly 10 alphanumeric characters */
export function validateTaxonomy(code: string): string | null {
  if (!code) return null; // optional field
  if (!/^[A-Za-z0-9]{10}$/.test(code)) {
    return "Taxonomy code must be exactly 10 alphanumeric characters (e.g. 101YM0800X).";
  }
  return null;
}

/** ICD-10 diagnosis code: basic pattern like F41.1, M54.5, Z00.00 */
export function validateIcd10(code: string): string | null {
  if (!code) return "Diagnosis code is required.";
  // ICD-10 format: letter + 2 digits, optionally followed by . and 1-4 chars
  if (!/^[A-Za-z]\d{2}(\.\d{1,4})?$/.test(code)) {
    return "Diagnosis code must follow ICD-10 format (e.g. F41.1, M54.5).";
  }
  return null;
}

/** Charge amount: must be > 0 and not absurdly large */
export function validateChargeAmount(amount: number): string | null {
  if (isNaN(amount) || amount <= 0) return "Charge amount must be greater than $0.";
  if (amount > 99999.99) return "Charge amount exceeds maximum ($99,999.99).";
  return null;
}

const ALLOWED_UPLOAD_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
]);

const ALLOWED_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg"]);

const MAX_UPLOAD_SIZE = 10 * 1024 * 1024; // 10 MB

/** File upload: must be an allowed type and within size limit */
export function validateFileUpload(file: File): string | null {
  if (!file || file.size === 0) return "No file selected.";

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_UPLOAD_TYPES.has(file.type)) {
    return "Only PDF, PNG, and JPG files are allowed.";
  }

  if (file.size > MAX_UPLOAD_SIZE) {
    return `File size (${(file.size / 1024 / 1024).toFixed(1)} MB) exceeds the 10 MB limit.`;
  }

  return null;
}

/* ── CPT Code Validation ── */

/** Common CPT codes for therapy/chiropractic claims */
export const COMMON_CPT_CODES = [
  { code: "97110", label: "97110 — Therapeutic Exercise" },
  { code: "97530", label: "97530 — Therapeutic Activities" },
  { code: "97140", label: "97140 — Manual Therapy" },
  { code: "97012", label: "97012 — Mechanical Traction" },
  { code: "97035", label: "97035 — Ultrasound" },
  { code: "97018", label: "97018 — Paraffin Bath" },
  { code: "97150", label: "97150 — Therapeutic Procedure (Group)" },
  { code: "97116", label: "97116 — Gait Training" },
  { code: "98940", label: "98940 — Chiropractic Manipulation (1-2 regions)" },
  { code: "98941", label: "98941 — Chiropractic Manipulation (3-4 regions)" },
  { code: "98942", label: "98942 — Chiropractic Manipulation (5 regions)" },
  { code: "97010", label: "97010 — Hot/Cold Packs" },
  { code: "97014", label: "97014 — Electrical Stimulation" },
] as const;

/**
 * Normalize a CPT/HCPCS code: trim whitespace, uppercase letters.
 */
export function normalizeCptCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Validate a CPT or HCPCS code format.
 * - CPT: exactly 5 digits (e.g. 97110)
 * - HCPCS Level II: letter + 4 digits (e.g. G0283, A4550)
 */
export function validateCptCode(code: string): string | null {
  if (!code) return "CPT code is required.";
  const normalized = normalizeCptCode(code);
  // 5 digits (CPT-I) or letter + 4 digits (HCPCS Level II)
  if (!/^\d{5}$/.test(normalized) && !/^[A-Z]\d{4}$/.test(normalized)) {
    return "CPT code must be 5 digits (e.g. 97110) or a HCPCS code (e.g. G0283).";
  }
  return null;
}

/** Reimbursement / payment amount: must be >= 0 */
export function validatePaymentAmount(
  amount: number,
  chargeAmount: number
): string | null {
  if (isNaN(amount) || amount < 0) return "Amount must be $0 or greater.";
  if (amount > chargeAmount * 2) {
    return `Amount ($${amount.toFixed(2)}) exceeds twice the charge amount ($${chargeAmount.toFixed(2)}). Please verify.`;
  }
  return null;
}
