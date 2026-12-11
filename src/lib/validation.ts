import { getEnv } from "./env";
import { isValidEmail, splitRecipients } from "./email";
import { LIMITS } from "./limits";

export { LIMITS };

export type FieldErrors = {
  to?: string[];
  subject?: string[];
  body?: string[];
};

export type ComposeInput = {
  /** Raw recipients: a single string ("a@x.com, b@y.com") or an already split list. */
  to: string | string[];
  subject: string;
  body: string;
};

export type ComposeData = {
  to: string[];
  subject: string;
  body: string;
};

export type ValidationResult =
  | { ok: true; data: ComposeData }
  | { ok: false; fields: FieldErrors };

/** Thrown by the service layer when input does not pass validation. */
export class ValidationError extends Error {
  readonly fields: FieldErrors;

  constructor(fields: FieldErrors) {
    super("Validation failed");
    this.name = "ValidationError";
    this.fields = fields;
  }
}

/**
 * Normalises free text (or an already split list) into a de-duplicated list of
 * e-mail addresses. Order is preserved; duplicates are compared case-insensitively.
 */
export function parseRecipients(raw: string | string[]): string[] {
  const parts = Array.isArray(raw) ? raw : splitRecipients(raw);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of parts) {
    const value = part.trim().toLowerCase();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

// C0 controls except tab/newline (legitimate inside a mail body) and DEL
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Strips non-printable control characters; optionally collapses line breaks (for single-line fields). */
export function sanitizeText(value: string, { keepNewlines = true }: { keepNewlines?: boolean } = {}): string {
  const cleaned = value.replace(CONTROL_CHARS, "");
  return keepNewlines ? cleaned : cleaned.replace(/[\r\n]+/g, " ");
}

/** Validates the compose form / API payload. Invalid addresses are reported individually. */
export function validateCompose(input: ComposeInput | unknown): ValidationResult {
  const raw = (input ?? {}) as Partial<ComposeInput>;
  const maxRecipients = getEnv().MAX_RECIPIENTS;

  // --- recipients -----------------------------------------------------------
  const toSource = Array.isArray(raw.to) ? raw.to.join(",") : String(raw.to ?? "");
  const to = parseRecipients(toSource.slice(0, LIMITS.recipientsText));
  const fields: FieldErrors = {};

  if (to.length === 0) {
    fields.to = ["Додайте хоча б одного отримувача."];
  } else {
    const invalid = to.filter((address) => !isValidEmail(address));
    const valid = to.filter((address) => isValidEmail(address));
    const problems: string[] = [];
    if (invalid.length > 0) problems.push(`Некоректні адреси: ${invalid.join(", ")}`);
    if (valid.length > maxRecipients) {
      problems.push(`За одну розсилку — не більше ${maxRecipients} отримувачів (зараз ${valid.length}).`);
    }
    if (problems.length > 0) fields.to = problems;
  }

  // --- subject --------------------------------------------------------------
  const subject = sanitizeText(String(raw.subject ?? ""), { keepNewlines: false }).trim();
  if (!subject) fields.subject = ["Вкажіть тему листа."];
  else if (subject.length > LIMITS.subject) {
    fields.subject = [`Тема — не більше ${LIMITS.subject} символів (зараз ${subject.length}).`];
  }

  // --- body -----------------------------------------------------------------
  const body = sanitizeText(String(raw.body ?? "")).trim();
  if (!body) fields.body = ["Напишіть текст листа."];
  else if (body.length > LIMITS.body) {
    fields.body = [`Текст — не більше ${LIMITS.body} символів (зараз ${body.length}).`];
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, data: { to: to.filter(isValidEmail), subject, body } };
}
