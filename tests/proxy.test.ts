import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { resetRateLimitStore } from "@/lib/rate-limit";
import { SESSION_COOKIE } from "@/lib/security";

const BASE = "http://mailer.test";

function post(ip = "203.0.113.9"): NextRequest {
  return new NextRequest(`${BASE}/api/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: "{}",
  });
}

describe("proxy — security headers", () => {
  it("adds the hardening headers to pass-through responses", async () => {
    const response = await proxy(new NextRequest(`${BASE}/`, { headers: { "x-forwarded-for": "203.0.113.1" } }));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });

  it("documents the rate-limit budget on mutating requests", async () => {
    process.env.RATE_LIMIT_PER_MINUTE = "30";
    resetRateLimitStore();
    const response = await proxy(post("203.0.113.2"));
    expect(response.headers.get("x-ratelimit-limit")).toBe("30");
    expect(response.headers.get("x-ratelimit-remaining")).toBe("29");
  });
});

describe("proxy — rate limiting", () => {
  it("returns a real 429 (not a pass-through) once the limit is exceeded", async () => {
    process.env.RATE_LIMIT_PER_MINUTE = "3";
    resetRateLimitStore();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const allowed = await proxy(post("203.0.113.10"));
      expect(allowed.headers.get("x-middleware-next")).toBe("1");
    }
    const blocked = await proxy(post("203.0.113.10"));
    expect(blocked.status).toBe(429);
    // Regression: copying headers from NextResponse.next() leaked this marker and let the request through.
    expect(blocked.headers.get("x-middleware-next")).toBeNull();
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(blocked.headers.get("x-ratelimit-remaining")).toBe("0");
    expect(blocked.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(JSON.parse(await blocked.text())).toMatchObject({ error: "rate_limited", retryAfterSeconds: 60 });

    // Other clients and read-only requests are not affected.
    expect((await proxy(post("203.0.113.11"))).headers.get("x-middleware-next")).toBe("1");
    const read = await proxy(new NextRequest(`${BASE}/api/messages`, { headers: { "x-forwarded-for": "203.0.113.10" } }));
    expect(read.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("proxy — optional Basic Auth", () => {
  it("returns 401 with a challenge, accepts credentials and issues a signed session cookie", async () => {
    process.env.BASIC_AUTH_USER = "admin";
    process.env.BASIC_AUTH_PASSWORD = "secret";
    process.env.APP_SECRET = "0123456789abcdef0123456789abcdef";

    const anonymous = await proxy(new NextRequest(`${BASE}/`));
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get("www-authenticate")).toMatch(/^Basic realm="Mailer"/);

    const health = await proxy(new NextRequest(`${BASE}/api/health`));
    expect(health.headers.get("x-middleware-next")).toBe("1");

    const wrong = await proxy(new NextRequest(`${BASE}/`, { headers: { authorization: `Basic ${btoa("admin:nope")}` } }));
    expect(wrong.status).toBe(401);

    const right = await proxy(new NextRequest(`${BASE}/`, { headers: { authorization: `Basic ${btoa("admin:secret")}` } }));
    expect(right.headers.get("x-middleware-next")).toBe("1");
    const cookie = right.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${SESSION_COOKIE}=admin.`);

    const withCookie = await proxy(new NextRequest(`${BASE}/`, { headers: { cookie: cookie.split(";")[0] } }));
    expect(withCookie.headers.get("x-middleware-next")).toBe("1");
    expect(withCookie.headers.get("set-cookie")).toBeNull();
  });

  it("refuses to run with a half-configured gate (500 instead of silently open)", async () => {
    process.env.BASIC_AUTH_USER = "admin";
    process.env.BASIC_AUTH_PASSWORD = "";
    const response = await proxy(new NextRequest(`${BASE}/`));
    expect(response.status).toBe(500);
    expect(JSON.parse(await response.text())).toMatchObject({ error: "misconfigured" });
  });
});
