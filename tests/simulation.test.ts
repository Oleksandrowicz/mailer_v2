import { describe, expect, it } from "vitest";
import { BOUNCE_DOMAINS, isBounceAddress, simulateDelivery } from "@/lib/simulation";

describe("isBounceAddress", () => {
  it.each([...BOUNCE_DOMAINS].flatMap((domain) => [`someone@${domain}`, `FAIL.x@${domain}`]))("flags %s", (address) => {
    expect(isBounceAddress(address)).toBe(true);
  });

  it.each(["fail.john@any-domain.com", "bounce+tag@example.org"])("flags prefix on %s", (address) => {
    expect(isBounceAddress(address)).toBe(true);
  });

  it.each(["anna@example.com", "prefail@x.com", "user@notbounce.example", "user@example.com"])("accepts %s", (address) => {
    expect(isBounceAddress(address)).toBe(false);
  });
});

describe("simulateDelivery", () => {
  it("produces a provider id and latency for normal recipients", () => {
    const result = simulateDelivery("anna@example.com", () => 0.5);
    expect(result.status).toBe("sent");
    expect(result.error).toBeNull();
    expect(result.providerId).toMatch(/^<[0-9a-f-]{36}@mailer-sim\.local>$/);
    expect(result.latencyMs).toBeGreaterThanOrEqual(35);
    expect(result.latencyMs).toBeLessThanOrEqual(220);
  });

  it("bounces with a 550 reason for bounce addresses", () => {
    const result = simulateDelivery("fail.x@bounce.example", () => 0.5);
    expect(result.status).toBe("failed");
    expect(result.providerId).toBeNull();
    expect(result.error).toMatch(/^550 /);
    expect(result.latencyMs).toBeLessThan(35);
  });

  it("keeps latency within bounds across the random range", () => {
    for (let i = 0; i < 50; i += 1) {
      const sent = simulateDelivery("a@b.com", () => Math.random());
      const failed = simulateDelivery("fail.a@b.com", () => Math.random());
      expect(sent.latencyMs).toBeGreaterThanOrEqual(35);
      expect(sent.latencyMs).toBeLessThanOrEqual(220);
      expect(failed.latencyMs).toBeGreaterThanOrEqual(5);
      expect(failed.latencyMs).toBeLessThan(40);
    }
  });
});
