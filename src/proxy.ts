import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  SESSION_COOKIE,
  createSessionValue,
  parseBasicAuth,
  safeEqual,
  verifySessionValue,
} from "@/lib/security";

/**
 * Edge proxy (Next 16 convention; the file used to be called `middleware.ts`) —
 * runs before every request that is not a static asset.
 *
 *  1. security headers (CSP, click-jacking, MIME sniffing, referrer, HSTS)
 *  2. optional HTTP Basic Auth gate (BASIC_AUTH_USER / BASIC_AUTH_PASSWORD);
 *     a signed session cookie keeps the user logged in after the first 401
 *  3. sliding-window rate limit for mutating requests (RATE_LIMIT_PER_MINUTE)
 *
 * /api/health stays open so container orchestrators can probe it.
 */

const SECURITY_HEADERS: Array<[string, string]> = [
  ["X-Content-Type-Options", "nosniff"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["X-Frame-Options", "DENY"],
  ["Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()"],
  ["Cross-Origin-Opener-Policy", "same-origin"],
  ["X-Robots-Tag", "noindex, nofollow"],
];

function contentSecurityPolicy(production: boolean): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${production ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "media-src 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];
  // Only meaningful behind HTTPS; it would break a plain-http dev server.
  if (production) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

function applySecurityHeaders(headers: Headers, production: boolean): void {
  for (const [name, value] of SECURITY_HEADERS) headers.set(name, value);
  headers.set("Content-Security-Policy", contentSecurityPolicy(production));
  if (production) headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
}

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") ?? "unknown";
}

function log(level: "warn" | "error", event: string, data: Record<string, unknown>): void {
  // The Edge runtime cannot use pino; a plain structured line keeps the format consistent.
  console[level](JSON.stringify({ level, service: "mailer", event, time: new Date().toISOString(), ...data }));
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const production = process.env.NODE_ENV === "production";

  // ---- optional authentication ------------------------------------------------------
  const user = process.env.BASIC_AUTH_USER ?? "";
  const password = process.env.BASIC_AUTH_PASSWORD ?? "";
  const secret = process.env.APP_SECRET ?? "";
  const isHealthProbe = pathname.replace(/\/+$/, "") === "/api/health";

  let freshSession: string | null = null;

  if (!isHealthProbe && (user || password)) {
    if (!user || !password || secret.length < 16) {
      log("error", "auth.misconfigured", { path: pathname });
      const response = NextResponse.json(
        { error: "misconfigured", message: "BASIC_AUTH_* потребує APP_SECRET (≥ 16 символів)." },
        { status: 500 },
      );
      applySecurityHeaders(response.headers, production);
      return response;
    }

    const session = await verifySessionValue(request.cookies.get(SESSION_COOKIE)?.value, secret);
    const credentials = parseBasicAuth(request.headers.get("authorization"));
    const basicOk =
      credentials !== null && safeEqual(credentials.user, user) && safeEqual(credentials.password, password);

    if (!session && !basicOk) {
      log("warn", "auth.rejected", { path: pathname, ip: clientIp(request) });
      const response = NextResponse.json({ error: "unauthorized", message: "Потрібна автентифікація." }, { status: 401 });
      response.headers.set("WWW-Authenticate", 'Basic realm="Mailer", charset="UTF-8"');
      applySecurityHeaders(response.headers, production);
      return response;
    }

    if (basicOk && !session) freshSession = await createSessionValue(user, secret);
  }

  // ---- pass through (or rate-limit) with hardening headers --------------------------
  const response = applyRateLimit(request, production);
  if (freshSession) {
    response.cookies.set(SESSION_COOKIE, freshSession, {
      httpOnly: true,
      sameSite: "lax",
      secure: production,
      path: "/",
      maxAge: 60 * 60 * 12,
    });
  }
  return response;
}

/** Final response for the request: pass-through with headers, or a 429 that really stops here. */
function applyRateLimit(request: NextRequest, production: boolean): NextResponse {
  const mutating = ["POST", "PUT", "PATCH", "DELETE"].includes(request.method);
  const limit = Number(process.env.RATE_LIMIT_PER_MINUTE) || 30;
  const result = mutating
    ? checkRateLimit(`${request.method} ${clientIp(request)}`, limit)
    : { allowed: true, limit, remaining: limit, retryAfterSeconds: 0 };

  if (!result.allowed) {
    log("warn", "rate_limited", { path: request.nextUrl.pathname, ip: clientIp(request), retryAfter: result.retryAfterSeconds });
    // Build a fresh response: never copy headers from NextResponse.next(), whose internal
    // `x-middleware-next` marker would turn this rejection into a pass-through.
    const rejected = NextResponse.json(
      {
        error: "rate_limited",
        message: `Перевищено ліміт ${result.limit} запитів за хвилину. Спробуйте через ${result.retryAfterSeconds} с.`,
        retryAfterSeconds: result.retryAfterSeconds,
      },
      { status: 429 },
    );
    rejected.headers.set("Retry-After", String(result.retryAfterSeconds));
    rejected.headers.set("X-RateLimit-Limit", String(result.limit));
    rejected.headers.set("X-RateLimit-Remaining", "0");
    applySecurityHeaders(rejected.headers, production);
    return rejected;
  }

  const allowed = NextResponse.next();
  if (mutating) {
    allowed.headers.set("X-RateLimit-Limit", String(result.limit));
    allowed.headers.set("X-RateLimit-Remaining", String(result.remaining));
  }
  applySecurityHeaders(allowed.headers, production);
  return allowed;
}

export const config = {
  // everything except Next's own static chunks and image optimizer
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
