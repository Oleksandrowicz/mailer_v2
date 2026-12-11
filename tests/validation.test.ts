import { describe, expect, it } from "vitest";
import { isValidEmail, splitRecipients } from "@/lib/email";
import { resetEnvCache } from "@/lib/env";
import {
  LIMITS,
  ValidationError,
  parseRecipients,
  sanitizeText,
  validateCompose,
} from "@/lib/validation";

describe("parseRecipients", () => {
  it("splits on commas, semicolons and whitespace and lower-cases", () => {
    expect(parseRecipients("Anna@Example.com; ihor@test.ua\n third@x.io")).toEqual([
      "anna@example.com",
      "ihor@test.ua",
      "third@x.io",
    ]);
  });

  it("de-duplicates case-insensitively and keeps order", () => {
    expect(parseRecipients(["A@x.com", "a@X.com", "b@x.com", ""])).toEqual(["a@x.com", "b@x.com"]);
  });

  it("accepts arrays untouched apart from normalisation", () => {
    expect(splitRecipients("  a@x.com , b@y.ua ")).toEqual(["a@x.com", "b@y.ua"]);
    expect(parseRecipients(["c@z.io"])).toEqual(["c@z.io"]);
  });
});

describe("isValidEmail", () => {
  it.each(["user@example.com", "first.last+tag@sub.domain.org", "o'neil@example.ie"])("accepts %s", (value) => {
    expect(isValidEmail(value)).toBe(true);
  });

  it.each(["", "plainaddress", "a@b", "a b@c.com", ".dot@x.com", "a..b@x.com", "a@-x.com", `x@${"y".repeat(250)}.com`])(
    "rejects %s",
    (value) => {
      expect(isValidEmail(value)).toBe(false);
    },
  );
});

describe("sanitizeText", () => {
  it("strips control characters but keeps newlines in bodies", () => {
    expect(sanitizeText("a\u0000b\u0007c\nd")).toBe("abc\nd");
  });

  it("collapses line breaks for single-line fields (header-injection defence)", () => {
    expect(sanitizeText("Theme\r\nBcc: evil@x.com", { keepNewlines: false })).toBe("Theme Bcc: evil@x.com");
  });
});

describe("validateCompose", () => {
  const valid = { to: "anna@example.com, ihor@test.ua", subject: "Привіт", body: "Текст листа" };

  it("returns normalised data for valid input", () => {
    const result = validateCompose({ ...valid, to: "Anna@Example.com, anna@example.com" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.to).toEqual(["anna@example.com"]);
      expect(result.data.subject).toBe("Привіт");
    }
  });

  it("reports every invalid field at once", () => {
    const result = validateCompose({ to: "not-an-email", subject: "", body: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.fields).sort()).toEqual(["body", "subject", "to"]);
      expect(result.fields.to?.[0]).toMatch(/Некоректні адреси: not-an-email/);
    }
  });

  it("lists each bad address separately", () => {
    const result = validateCompose({ ...valid, to: "ok@example.com, bad@, worse@" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.to).toEqual(["Некоректні адреси: bad@, worse@"]);
  });

  it("enforces the subject and body limits", () => {
    const longSubject = validateCompose({ ...valid, subject: "x".repeat(LIMITS.subject + 1) });
    const longBody = validateCompose({ ...valid, body: "y".repeat(LIMITS.body + 1) });
    expect(longSubject.ok).toBe(false);
    expect(longBody.ok).toBe(false);
    expect(validateCompose({ ...valid, subject: "x".repeat(LIMITS.subject) }).ok).toBe(true);
  });

  it("rejects subjects with line breaks after collapsing them only when empty", () => {
    // line breaks are collapsed, so the subject is still valid but single-line
    const result = validateCompose({ ...valid, subject: "Line one\r\nLine two" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.subject).toBe("Line one Line two");
  });

  it("enforces MAX_RECIPIENTS from the environment", () => {
    process.env.MAX_RECIPIENTS = "2";
    resetEnvCache();
    const result = validateCompose({ ...valid, to: "a@x.com, b@x.com, c@x.com" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.to?.join(" ")).toMatch(/не більше 2 отримувачів/);
  });

  it("copes with unknown payloads", () => {
    expect(validateCompose(undefined).ok).toBe(false);
    expect(validateCompose({ to: { nested: true }, subject: 42, body: null }).ok).toBe(false);
  });

  it("ValidationError carries the field map", () => {
    const error = new ValidationError({ to: ["x"] });
    expect(error.fields).toEqual({ to: ["x"] });
    expect(error.name).toBe("ValidationError");
  });
});
