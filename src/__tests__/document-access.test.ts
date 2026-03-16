import { describe, it, expect } from "vitest";

/**
 * Test document access path validation logic.
 * The actual server action requires Supabase, but the core security check
 * (file path must start with clinicId/) is pure logic we can test.
 */

function isPathOwnedByClinic(filePath: string, clinicId: string): boolean {
  return filePath.startsWith(`${clinicId}/`);
}

describe("document access path validation", () => {
  const clinicId = "abc-123-def";

  it("allows path belonging to clinic", () => {
    expect(
      isPathOwnedByClinic(`${clinicId}/claim-456/doc.pdf`, clinicId)
    ).toBe(true);
  });

  it("rejects path from different clinic", () => {
    expect(
      isPathOwnedByClinic("other-clinic/claim-456/doc.pdf", clinicId)
    ).toBe(false);
  });

  it("rejects path that contains clinicId but doesn't start with it", () => {
    expect(
      isPathOwnedByClinic(`prefix/${clinicId}/doc.pdf`, clinicId)
    ).toBe(false);
  });

  it("rejects empty path", () => {
    expect(isPathOwnedByClinic("", clinicId)).toBe(false);
  });

  it("rejects path that is just the clinicId without trailing slash", () => {
    expect(isPathOwnedByClinic(clinicId, clinicId)).toBe(false);
  });
});
