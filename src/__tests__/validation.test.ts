import { describe, it, expect } from "vitest";
import {
  validateNpi,
  validateTaxonomy,
  validateIcd10,
  validateChargeAmount,
  validatePaymentAmount,
} from "@/lib/validation";

describe("validateNpi", () => {
  it("accepts valid 10-digit NPI", () => {
    expect(validateNpi("1234567890")).toBeNull();
  });

  it("accepts NPI with formatting characters", () => {
    expect(validateNpi("123-456-7890")).toBeNull();
  });

  it("returns null for empty (optional field)", () => {
    expect(validateNpi("")).toBeNull();
  });

  it("rejects too-short NPI", () => {
    expect(validateNpi("12345")).not.toBeNull();
  });

  it("rejects too-long NPI", () => {
    expect(validateNpi("12345678901")).not.toBeNull();
  });
});

describe("validateTaxonomy", () => {
  it("accepts valid 10-char alphanumeric taxonomy", () => {
    expect(validateTaxonomy("101YM0800X")).toBeNull();
  });

  it("returns null for empty (optional field)", () => {
    expect(validateTaxonomy("")).toBeNull();
  });

  it("rejects too-short code", () => {
    expect(validateTaxonomy("101YM")).not.toBeNull();
  });

  it("rejects code with special characters", () => {
    expect(validateTaxonomy("101YM0800!")).not.toBeNull();
  });
});

describe("validateIcd10", () => {
  it("accepts F41.1", () => {
    expect(validateIcd10("F41.1")).toBeNull();
  });

  it("accepts M54.5", () => {
    expect(validateIcd10("M54.5")).toBeNull();
  });

  it("accepts Z00.00", () => {
    expect(validateIcd10("Z00.00")).toBeNull();
  });

  it("accepts code without decimal (e.g. F41)", () => {
    expect(validateIcd10("F41")).toBeNull();
  });

  it("rejects empty code (required field)", () => {
    expect(validateIcd10("")).not.toBeNull();
  });

  it("rejects numeric-only code", () => {
    expect(validateIcd10("411")).not.toBeNull();
  });

  it("rejects code with too many decimal digits", () => {
    expect(validateIcd10("F41.12345")).not.toBeNull();
  });
});

describe("validateChargeAmount", () => {
  it("accepts normal charge", () => {
    expect(validateChargeAmount(150)).toBeNull();
  });

  it("accepts max boundary", () => {
    expect(validateChargeAmount(99999.99)).toBeNull();
  });

  it("rejects zero", () => {
    expect(validateChargeAmount(0)).not.toBeNull();
  });

  it("rejects negative", () => {
    expect(validateChargeAmount(-50)).not.toBeNull();
  });

  it("rejects over max", () => {
    expect(validateChargeAmount(100000)).not.toBeNull();
  });

  it("rejects NaN", () => {
    expect(validateChargeAmount(NaN)).not.toBeNull();
  });
});

describe("validatePaymentAmount", () => {
  it("accepts valid payment", () => {
    expect(validatePaymentAmount(100, 200)).toBeNull();
  });

  it("accepts zero payment", () => {
    expect(validatePaymentAmount(0, 200)).toBeNull();
  });

  it("rejects negative payment", () => {
    expect(validatePaymentAmount(-10, 200)).not.toBeNull();
  });

  it("rejects payment exceeding 2x charge", () => {
    expect(validatePaymentAmount(500, 200)).not.toBeNull();
  });

  it("accepts payment at exactly 2x charge", () => {
    expect(validatePaymentAmount(400, 200)).toBeNull();
  });

  it("rejects NaN", () => {
    expect(validatePaymentAmount(NaN, 200)).not.toBeNull();
  });
});
