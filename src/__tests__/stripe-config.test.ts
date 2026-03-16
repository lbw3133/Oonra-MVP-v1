import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Test Stripe config guardrails.
 * Verifies that missing env vars throw clear errors instead of silently failing.
 */

describe("Stripe config guardrails", () => {
  beforeEach(() => {
    // Reset module cache so each test gets fresh imports
    vi.resetModules();
  });

  it("getStripe throws when STRIPE_SECRET_KEY is missing", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    const { getStripe } = await import("@/lib/stripe");
    expect(() => getStripe()).toThrow("STRIPE_SECRET_KEY is not set");
  });

  it("getPriceId throws when STRIPE_PRICE_ID is missing", async () => {
    vi.stubEnv("STRIPE_PRICE_ID", "");
    const { getPriceId } = await import("@/lib/stripe");
    expect(() => getPriceId()).toThrow("STRIPE_PRICE_ID is not set");
  });

  it("getWebhookSecret throws when STRIPE_WEBHOOK_SECRET is missing", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    const { getWebhookSecret } = await import("@/lib/stripe");
    expect(() => getWebhookSecret()).toThrow("STRIPE_WEBHOOK_SECRET is not set");
  });

  it("getPriceId returns value when set", async () => {
    vi.stubEnv("STRIPE_PRICE_ID", "price_test123");
    const { getPriceId } = await import("@/lib/stripe");
    expect(getPriceId()).toBe("price_test123");
  });

  it("getWebhookSecret returns value when set", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test123");
    const { getWebhookSecret } = await import("@/lib/stripe");
    expect(getWebhookSecret()).toBe("whsec_test123");
  });
});
