/**
 * EOB (Explanation of Benefits) text parser.
 *
 * Takes raw text extracted from a PDF and attempts to identify
 * common reimbursement fields using regex patterns.
 *
 * This is a pure function module — no database access, no side effects.
 */

export interface EobParseResult {
  paid_amount: number | null;
  allowed_amount: number | null;
  patient_responsibility: number | null;
  claim_number: string | null;
  date_processed: string | null;
  confidence: "high" | "medium" | "low" | "none";
}

/* ── Text normalization ── */

/**
 * Normalize PDF-extracted text for more reliable regex matching.
 * - Collapse multiple spaces/tabs into single space
 * - Normalize line endings
 * - Remove null bytes and control characters
 */
function normalizeText(text: string): string {
  return text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "") // strip control chars
    .replace(/\r\n?/g, "\n")                         // normalize line endings
    .replace(/[ \t]+/g, " ");                         // collapse whitespace
}

/* ── Dollar amount extraction ── */

const DOLLAR_PATTERN = /\$?\s*([\d,]+\.\d{2})/;

function extractAmount(
  text: string,
  patterns: RegExp[],
  excludePatterns?: RegExp[]
): number | null {
  for (const pattern of patterns) {
    // Use a regex with global flag to find ALL occurrences, not just the first
    const globalPattern = new RegExp(pattern.source, "gi");
    let match: RegExpExecArray | null;

    while ((match = globalPattern.exec(text)) !== null) {
      // Check if this match is preceded by an exclusion pattern
      if (excludePatterns) {
        const contextBefore = text.slice(
          Math.max(0, match.index - 40),
          match.index
        );
        if (excludePatterns.some((ep) => ep.test(contextBefore))) {
          continue;
        }
      }

      // Find the dollar amount near the matched label (within 80 chars after)
      const afterMatch = text.slice(
        match.index + match[0].length,
        match.index + match[0].length + 80
      );
      const amountMatch = afterMatch.match(DOLLAR_PATTERN);
      if (amountMatch) {
        const value = parseFloat(amountMatch[1].replace(/,/g, ""));
        if (!isNaN(value) && value >= 0 && value < 1_000_000) {
          return value;
        }
      }
    }
  }
  return null;
}

/* ── Field-specific patterns ── */

const PAID_PATTERNS = [
  /plan\s+paid/i,
  /benefit\s+paid/i,
  /we\s+paid/i,
  /plan\s+pays/i,
  /paid\s+amount/i,
  /payment\s+amount/i,
  /total\s+paid/i,
  /benefits\s+paid/i,
  /amount\s+paid/i,
];

// Exclude "billed"/"charged" context so "amount paid" doesn't grab the billed figure
const PAID_EXCLUDE = [
  /billed/i,
  /charged/i,
  /submitted/i,
  /your\s+charge/i,
];

const ALLOWED_PATTERNS = [
  /allowed\s+amount/i,
  /approved\s+amount/i,
  /eligible\s+amount/i,
  /covered\s+amount/i,
  /negotiated\s+rate/i,
  /allowable\s+charge/i,
];
// Note: bare "\ballowed\b" removed — too broad, matches "not allowed", "allowed to", etc.

const PATIENT_RESPONSIBILITY_PATTERNS = [
  /your\s+responsibility/i,
  /member\s+responsibility/i,
  /patient\s+responsibility/i,
  /you\s+owe/i,
  /amount\s+you\s+owe/i,
  /your\s+share/i,
  /member\s+owes/i,
  /patient\s+owes/i,
  /your\s+cost/i,
];

/* ── Claim number extraction ── */

const CLAIM_NUMBER_PATTERNS = [
  /claim\s*(?:number|#|no\.?|id)\s*:?\s*([A-Za-z0-9\-]{4,30})/i,
  /reference\s*(?:number|#|no\.?)?\s*:?\s*([A-Za-z0-9\-]{4,30})/i,
  /claim\s*:?\s*([A-Za-z0-9\-]{6,30})/i,
];

const CLAIM_NUMBER_EXCLUDE = /^(the|your|this|that|from|with|and|for|has|was|not|are|our|its|may|can|number|status|form|type|summary|detail)$/i;

function extractClaimNumber(text: string): string | null {
  for (const pattern of CLAIM_NUMBER_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const candidate = match[1].trim();
      if (CLAIM_NUMBER_EXCLUDE.test(candidate)) continue;
      return candidate;
    }
  }
  return null;
}

/* ── Date extraction ── */

const DATE_PATTERNS = [
  /(?:date\s+processed|processed\s+on|date\s+of\s+payment|payment\s+date|processed\s+date)\s*:?\s*/i,
];

// Matches: MM/DD/YYYY, MM-DD-YYYY, Month DD YYYY, YYYY-MM-DD
const DATE_FORMAT =
  /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})/i;

function extractDate(text: string): string | null {
  for (const pattern of DATE_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      const afterMatch = text.slice(
        (match.index ?? 0) + match[0].length,
        (match.index ?? 0) + match[0].length + 40
      );
      const dateMatch = afterMatch.match(DATE_FORMAT);
      if (dateMatch) {
        return normalizeDate(dateMatch[1]);
      }
    }
  }
  return null;
}

function normalizeDate(raw: string): string | null {
  try {
    const d = new Date(raw);
    if (isNaN(d.getTime())) return null;
    // Return YYYY-MM-DD
    return d.toISOString().split("T")[0];
  } catch {
    return null;
  }
}

/* ── Main parser ── */

export function parseEobText(rawText: string): EobParseResult {
  if (!rawText || rawText.trim().length < 20) {
    return {
      paid_amount: null,
      allowed_amount: null,
      patient_responsibility: null,
      claim_number: null,
      date_processed: null,
      confidence: "none",
    };
  }

  const text = normalizeText(rawText);

  const paid_amount = extractAmount(text, PAID_PATTERNS, PAID_EXCLUDE);
  const allowed_amount = extractAmount(text, ALLOWED_PATTERNS);
  const patient_responsibility = extractAmount(
    text,
    PATIENT_RESPONSIBILITY_PATTERNS
  );
  const claim_number = extractClaimNumber(text);
  const date_processed = extractDate(text);

  // Cross-validate: paid_amount should not exceed allowed_amount
  // If it does, the labels may have been swapped — downgrade confidence
  let confidence: EobParseResult["confidence"];
  const crossValidationFailed =
    paid_amount !== null &&
    allowed_amount !== null &&
    paid_amount > allowed_amount * 1.01; // 1% tolerance for rounding

  if (crossValidationFailed) {
    // Amounts look swapped or incorrect — downgrade
    confidence = "low";
  } else if (paid_amount !== null && (allowed_amount !== null || patient_responsibility !== null)) {
    confidence = "high";
  } else if (paid_amount !== null) {
    confidence = "medium";
  } else if (allowed_amount !== null || patient_responsibility !== null) {
    confidence = "low";
  } else {
    confidence = "none";
  }

  return {
    paid_amount,
    allowed_amount,
    patient_responsibility,
    claim_number,
    date_processed,
    confidence,
  };
}
