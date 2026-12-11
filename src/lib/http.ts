import { getLogger } from "./logger";
import { observeHttpRequest } from "./metrics";

/** JSON response helper that disables caching (every response here is live data). */
export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
  return Response.json(data, { ...init, headers });
}

export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return request.headers.get("x-real-ip");
}

/**
 * CSRF defence for the JSON API:
 *  1. browsers always send `Origin` on cross-site requests → reject when it is not ours;
 *  2. HTML forms can only post urlencoded / multipart / text-plain, so requiring
 *     `application/json` makes a cross-site `<form>` impossible in the first place
 *     (a real cross-site JSON request would need a CORS preflight, which we never allow).
 */
export type OriginCheck = { ok: true } | { ok: false; status: 415 | 403; error: string; message: string };

export function assertJsonSameOrigin(request: Request): OriginCheck {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return { ok: false, status: 415, error: "unsupported_media_type", message: "Очікується Content-Type: application/json." };
  }
  const origin = request.headers.get("origin");
  if (!origin) return { ok: true }; // non-browser clients (curl, CI) — no ambient credentials to abuse

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return { ok: false, status: 403, error: "forbidden", message: "Некоректний заголовок Origin." };
  }
  // Behind a proxy the forwarded host wins; direct requests carry `host`; handler-level tests may have neither.
  const expected = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  if (!expected || originHost !== expected) {
    return { ok: false, status: 403, error: "forbidden", message: "Cross-origin запити заборонені." };
  }
  return { ok: true };
}

export const MAX_JSON_BODY_BYTES = 64 * 1024;

/** Reads a small JSON body with an explicit size cap and friendly error mapping. */
export async function readJsonBody(request: Request): Promise<{ ok: true; data: unknown } | { ok: false; status: 400 | 413; error: string; message: string }> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_JSON_BODY_BYTES) {
    return { ok: false, status: 413, error: "payload_too_large", message: "Тіло запиту завелике (максимум 64 КБ)." };
  }
  const text = await request.text();
  if (text.length > MAX_JSON_BODY_BYTES) {
    return { ok: false, status: 413, error: "payload_too_large", message: "Тіло запиту завелике (максимум 64 КБ)." };
  }
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, error: "invalid_json", message: "Тіло запиту не є коректним JSON." };
  }
}

/**
 * Wraps a route handler with timing, metrics and a structured access log line.
 * Errors are logged with the request id and re-thrown for Next.js to report.
 */
export async function instrument<T>(
  request: Request,
  route: string,
  handler: () => Promise<T>,
  logger = getLogger(),
): Promise<T> {
  const start = performance.now();
  const requestId = crypto.randomUUID();
  try {
    const result = await handler();
    const seconds = (performance.now() - start) / 1000;
    const response = result as unknown as { status?: number };
    observeHttpRequest(request.method, route, response?.status ?? 200, seconds);
    logger.debug(
      { event: "http.request", requestId, method: request.method, route, status: response?.status ?? 200, durationMs: Math.round(seconds * 1000) },
      "request handled",
    );
    return result;
  } catch (error) {
    const seconds = (performance.now() - start) / 1000;
    observeHttpRequest(request.method, route, 500, seconds);
    logger.error({ event: "http.error", requestId, method: request.method, route, err: error }, "request failed");
    throw error;
  }
}
