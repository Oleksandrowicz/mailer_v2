import { describe, expect, it } from "vitest";
import {
  SESSION_COOKIE,
  createSessionValue,
  parseBasicAuth,
  safeEqual,
  verifyBasicAuth,
  verifySessionValue,
} from "@/lib/security";

describe("parseBasicAuth / verifyBasicAuth", () => {
  it("parses a Basic header", () => {
    expect(parseBasicAuth(`Basic ${btoa("admin:p@ss:word")}`)).toEqual({ user: "admin", password: "p@ss:word" });
    expect(parseBasicAuth("Bearer abc")).toBeNull();
    expect(parseBasicAuth("Basic !!!not-base64")).toBeNull();
    expect(parseBasicAuth(null)).toBeNull();
    expect(parseBasicAuth("Basic " + btoa("nocolon"))).toBeNull();
  });

  it("verifies credentials exactly", () => {
    expect(verifyBasicAuth(`Basic ${btoa("admin:secret")}`, "admin", "secret")).toBe(true);
    expect(verifyBasicAuth(`Basic ${btoa("admin:Secret")}`, "admin", "secret")).toBe(false);
    expect(verifyBasicAuth(`Basic ${btoa("root:secret")}`, "admin", "secret")).toBe(false);
  });

  it("compares in constant time semantics (equal length check first)", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "ab")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});

describe("signed session cookie", () => {
  const secret = "0123456789abcdef0123456789abcdef";

  it("round-trips a valid value", async () => {
    const value = await createSessionValue("admin", secret, 1_000);
    expect(value.split(".")).toHaveLength(3);
    expect(await verifySessionValue(value, secret, 1_001)).toEqual({ user: "admin", expiresAt: 1_000 + 43_200 });
  });

  it("rejects expired, tampered and foreign values", async () => {
    const value = await createSessionValue("admin", secret, 1_000);
    expect(await verifySessionValue(value, secret, 1_000 + 43_201)).toBeNull();
    expect(await verifySessionValue(value.replace("admin", "root"), secret)).toBeNull();
    expect(await verifySessionValue(value, "another-secret-another-secret")).toBeNull();
    expect(await verifySessionValue("", secret)).toBeNull();
    expect(await verifySessionValue("garbage", secret)).toBeNull();
    expect(await verifySessionValue("a.b.c", secret)).toBeNull();
    expect(SESSION_COOKIE).toBe("mailer_session");
  });
});
