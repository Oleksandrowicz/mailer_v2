import { describe, expect, it } from "vitest";
import { MESSAGE_CSV_COLUMNS, neutraliseFormula, toCsv } from "@/lib/csv";
import { buildQueryString, parseListQuery } from "@/lib/query";
import type { Message } from "@/lib/messages";

describe("toCsv", () => {
  it("quotes fields with separators, quotes and newlines (RFC 4180) and uses CRLF", () => {
    const csv = toCsv(
      [
        { a: "plain", b: 'has "quote", comma', c: "line1\nline2" },
        { a: "x", b: "y", c: "z" },
      ],
      [
        { header: "A", value: (r) => r.a },
        { header: "B", value: (r) => r.b },
        { header: "C", value: (r) => r.c },
      ],
    );
    expect(csv).toBe('A,B,C\r\nplain,"has ""quote"", comma","line1\nline2"\r\nx,y,z\r\n');
  });

  it("neutralises spreadsheet formulas", () => {
    expect(neutraliseFormula("=HYPERLINK(\"http://evil\")")).toBe("'=HYPERLINK(\"http://evil\")");
    expect(neutraliseFormula("+1")).toBe("'+1");
    expect(neutraliseFormula("-5")).toBe("'-5");
    expect(neutraliseFormula("@cmd")).toBe("'@cmd");
    expect(neutraliseFormula("normal text")).toBe("normal text");
    expect(neutraliseFormula("")).toBe("");
  });

  it("renders journal rows with the documented columns", () => {
    const message: Message = {
      id: "1",
      campaignId: "c",
      recipient: "=a@b.com",
      recipientDomain: "b.com",
      subject: "s",
      body: "b",
      status: "sent",
      error: null,
      providerId: "<p>",
      latencyMs: 10,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const csv = toCsv([message], MESSAGE_CSV_COLUMNS);
    expect(csv.split("\r\n")[0]).toBe(
      "id,campaign_id,created_at_utc,status,recipient,subject,body,error,provider_id,latency_ms",
    );
    expect(csv).toContain("1,c,2026-01-01T00:00:00.000Z,sent,'=a@b.com,s,b,,<p>,10");
  });
});

describe("query helpers", () => {
  it("parses and sanitises list query parameters", () => {
    expect(parseListQuery({ q: " test ", status: "failed", page: "3", pageSize: "25" })).toEqual({ q: "test", status: "failed", page: 3, pageSize: 25 });
    expect(parseListQuery({ q: "x".repeat(300), status: "bogus", page: "abc", pageSize: "9999" })).toEqual({ status: undefined, page: undefined, pageSize: undefined, q: undefined });
    expect(parseListQuery({ q: ["a", "b"] }).q).toBe("a");
  });

  it("builds minimal query strings", () => {
    expect(buildQueryString({})).toBe("");
    expect(buildQueryString({ q: "a", status: "sent", page: 3 })).toBe("?q=a&status=sent&page=3");
    expect(buildQueryString({ q: "a", page: 1, pageSize: 10 })).toBe("?q=a");
    expect(buildQueryString({ q: "a" }, { q: undefined })).toBe("");
    expect(buildQueryString({ q: "привіт" })).toBe(`?q=${encodeURIComponent("привіт")}`);
    expect(buildQueryString({ campaign: "abc" })).toBe("?campaign=abc");
    expect(parseListQuery({ campaign: " abc " }).campaign).toBe("abc");
    expect(parseListQuery({ campaign: "x".repeat(100) }).campaign).toBeUndefined();
  });
});
