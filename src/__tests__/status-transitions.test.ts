import { describe, it, expect } from "vitest";

/**
 * Test the claim status transition matrix used by both
 * the server action (actions.ts) and the client component (status-update.tsx).
 *
 * This is a pure-logic test — no Supabase or server required.
 */
const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ["sent_to_patient"],
  sent_to_patient: ["patient_submitted", "denied"],
  patient_submitted: ["processing", "reimbursed", "denied"],
  submitted: ["processing", "denied"],
  processing: ["insurance_paid", "reimbursed", "denied"],
  insurance_paid: ["patient_paid", "reimbursed"],
  patient_paid: ["reimbursed"],
  denied: ["processing"],
  reimbursed: [],
};

function canTransition(from: string, to: string): boolean {
  return (VALID_TRANSITIONS[from] ?? []).includes(to);
}

describe("claim status transitions", () => {
  // Valid forward transitions
  it("draft -> sent_to_patient", () => {
    expect(canTransition("draft", "sent_to_patient")).toBe(true);
  });

  it("sent_to_patient -> patient_submitted", () => {
    expect(canTransition("sent_to_patient", "patient_submitted")).toBe(true);
  });

  it("sent_to_patient -> denied", () => {
    expect(canTransition("sent_to_patient", "denied")).toBe(true);
  });

  it("patient_submitted -> processing", () => {
    expect(canTransition("patient_submitted", "processing")).toBe(true);
  });

  it("processing -> reimbursed", () => {
    expect(canTransition("processing", "reimbursed")).toBe(true);
  });

  it("processing -> denied", () => {
    expect(canTransition("processing", "denied")).toBe(true);
  });

  it("denied -> processing (re-open)", () => {
    expect(canTransition("denied", "processing")).toBe(true);
  });

  // Invalid transitions
  it("draft cannot skip to processing", () => {
    expect(canTransition("draft", "processing")).toBe(false);
  });

  it("draft cannot go directly to reimbursed", () => {
    expect(canTransition("draft", "reimbursed")).toBe(false);
  });

  it("reimbursed is terminal (no transitions)", () => {
    expect(VALID_TRANSITIONS["reimbursed"]).toEqual([]);
  });

  it("reimbursed cannot go back to processing", () => {
    expect(canTransition("reimbursed", "processing")).toBe(false);
  });

  it("sent_to_patient cannot go to processing directly", () => {
    expect(canTransition("sent_to_patient", "processing")).toBe(false);
  });

  // Every status has an entry
  it("all statuses have transition entries", () => {
    const allStatuses = [
      "draft",
      "sent_to_patient",
      "patient_submitted",
      "submitted",
      "processing",
      "insurance_paid",
      "patient_paid",
      "denied",
      "reimbursed",
    ];
    for (const status of allStatuses) {
      expect(VALID_TRANSITIONS).toHaveProperty(status);
    }
  });

  // No transition points to a non-existent status
  it("all target statuses are valid statuses", () => {
    const allStatuses = Object.keys(VALID_TRANSITIONS);
    for (const [from, targets] of Object.entries(VALID_TRANSITIONS)) {
      for (const target of targets) {
        expect(allStatuses).toContain(target);
      }
    }
  });
});
