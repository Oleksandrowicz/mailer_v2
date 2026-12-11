/**
 * Edge- and Node-compatible security helpers built exclusively on WebCrypto
 * (`crypto.subtle`), `btoa`/`atob` — no `node:crypto`, no `Buffer`.
 *
 *  • HTTP Basic Auth parsing with constant-time comparison
 *  • Signed session cookie: `<user>.<expiresAt>.<base64url(HMAC-SHA-256)>`
 */

export const SESSION_COOKIE = "mailer_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

async function hmac(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return base64Url(new Uint8Array(signature));
}

/** Constant-time string comparison (length differences leak nothing useful: both sides are server-controlled). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface BasicCredentials {
  user: string;
  password: string;
}

export function parseBasicAuth(header: string | null | undefined): BasicCredentials | null {
  if (!header?.startsWith("Basic ")) return null;
  try {
    const decoded = atob(header.slice(6).trim());
    const separator = decoded.indexOf(":");
    if (separator < 0) return null;
    return { user: decoded.slice(0, separator), password: decoded.slice(separator + 1) };
  } catch {
    return null;
  }
}

export function verifyBasicAuth(header: string | null | undefined, expectedUser: string, expectedPassword: string): boolean {
  const credentials = parseBasicAuth(header);
  if (!credentials) return false;
  return safeEqual(credentials.user, expectedUser) && safeEqual(credentials.password, expectedPassword);
}

export interface SessionPayload {
  user: string;
  expiresAt: number; // unix seconds
}

export async function createSessionValue(user: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): Promise<string> {
  const expiresAt = nowSeconds + SESSION_TTL_SECONDS;
  const payload = `${user}.${expiresAt}`;
  return `${payload}.${await hmac(payload, secret)}`;
}

export async function verifySessionValue(value: string | null | undefined, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): Promise<SessionPayload | null> {
  if (!value) return null;
  const lastDot = value.lastIndexOf(".");
  if (lastDot <= 0) return null;
  const payload = value.slice(0, lastDot);
  const signature = value.slice(lastDot + 1);
  const separator = payload.lastIndexOf(".");
  if (separator <= 0) return null;
  const expiresAt = Number(payload.slice(separator + 1));
  if (!Number.isFinite(expiresAt) || expiresAt < nowSeconds) return null;
  const expected = await hmac(payload, secret);
  const given = base64UrlDecode(signature);
  const wanted = base64UrlDecode(expected);
  if (!given || !wanted || given.length !== wanted.length) return null;
  let diff = 0;
  for (let i = 0; i < wanted.length; i += 1) diff |= given[i] ^ wanted[i];
  if (diff !== 0) return null;
  return { user: payload.slice(0, separator), expiresAt };
}
