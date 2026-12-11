import { describe, expect, it } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { GET as metrics } from "@/app/api/metrics/route";
import { GET as listMessages, POST as createMessages } from "@/app/api/messages/route";
import { GET as exportCsv } from "@/app/api/messages/export.csv/route";
import { GET as oneMessage } from "@/app/api/messages/[id]/route";
import { GET as stats } from "@/app/api/stats/route";
import { isolatedDatabase } from "./helpers";

isolatedDatabase();

const BASE = "http://mailer.test";

function post(body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return createMessages(
    new Request(`${BASE}/api/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/messages", () => {
  it("creates a campaign and returns 201 with per-recipient outcomes", async () => {
    const response = await post({ to: "anna@example.com, fail.x@bounce.example", subject: "Привіт", body: "Текст" });
    expect(response.status).toBe(201);
    const json = (await response.json()) as { total: number; sent: number; failed: number; campaignId: string };
    expect(json).toMatchObject({ total: 2, sent: 1, failed: 1 });
    expect(json.campaignId).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns 400 with per-field messages for invalid input", async () => {
    const response = await post({ to: "nope", subject: "", body: "" });
    expect(response.status).toBe(400);
    const json = (await response.json()) as { error: string; fields: Record<string, string[]> };
    expect(json.error).toBe("validation_failed");
    expect(Object.keys(json.fields).sort()).toEqual(["body", "subject", "to"]);
  });

  it("rejects non-JSON content types (CSRF defence)", async () => {
    const response = await post("to=a@b.com", { "Content-Type": "application/x-www-form-urlencoded" });
    expect(response.status).toBe(415);
  });

  it("rejects cross-origin browsers requests but allows non-browser clients", async () => {
    expect((await post({ to: "a@b.com", subject: "s", body: "b" }, { Origin: "http://evil.example" })).status).toBe(403);
    expect((await post({ to: "a@b.com", subject: "s", body: "b" }, { Origin: BASE })).status).toBe(201);
    expect((await post({ to: "c@d.com", subject: "s", body: "b" })).status).toBe(201);
  });

  it("rejects malformed and oversized bodies", async () => {
    expect((await post("{not json")).status).toBe(400);
    const big = "x".repeat(70 * 1024);
    const response = await post({ to: "a@b.com", subject: "s", body: big });
    expect(response.status).toBe(413);
    const declared = await post({ to: "a@b.com", subject: "s", body: "b" }, { "Content-Length": String(10 * 1024 * 1024) });
    expect(declared.status).toBe(413);
  });
});

describe("GET endpoints", () => {
  it("lists messages with filters and pagination", async () => {
    await post({ to: "anna@example.com, ihor@example.com, fail@bounce.example", subject: "Тиждень 1", body: "Текст" });
    const all = await (await listMessages(new Request(`${BASE}/api/messages`))).json();
    expect(all.total).toBe(3);
    expect(all.items[0]).toMatchObject({ subject: "Тиждень 1" });

    const failed = await (await listMessages(new Request(`${BASE}/api/messages?status=failed`))).json();
    expect(failed.total).toBe(1);
    expect(failed.items[0].status).toBe("failed");

    const search = await (await listMessages(new Request(`${BASE}/api/messages?q=${encodeURIComponent("тиждень")}`))).json();
    expect(search.total).toBe(3);

    const paged = await (await listMessages(new Request(`${BASE}/api/messages?pageSize=2&page=2`))).json();
    expect(paged.items).toHaveLength(1);
    expect(paged.pages).toBe(2);

    const campaignId = all.items[0].campaignId;
    const byCampaign = await (await listMessages(new Request(`${BASE}/api/messages?campaign=${campaignId}`))).json();
    expect(byCampaign.total).toBe(3);
    expect((await (await listMessages(new Request(`${BASE}/api/messages?campaign=nope`))).json()).total).toBe(0);
  });

  it("returns a single message or 404", async () => {
    const created = (await (await post({ to: "solo@example.com", subject: "s", body: "b" })).json()) as { messages: Array<{ id: string }> };
    const ok = await oneMessage(new Request(`${BASE}/api/messages/${created.messages[0].id}`), { params: Promise.resolve({ id: created.messages[0].id }) });
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { message: { recipient: string } }).message.recipient).toBe("solo@example.com");

    const missing = await oneMessage(new Request(`${BASE}/api/messages/nope`), { params: Promise.resolve({ id: "nope" }) });
    expect(missing.status).toBe(404);
  });

  it("reports health and aggregates", async () => {
    const healthResponse = await health(new Request(`${BASE}/api/health`));
    expect(healthResponse.status).toBe(200);
    expect(((await healthResponse.json()) as { status: string; db: string })).toMatchObject({ status: "ok", db: "ok" });

    const statsResponse = await stats(new Request(`${BASE}/api/stats`));
    expect(((await statsResponse.json()) as { total: number }).total).toBe(0);
  });

  it("exposes Prometheus metrics including process metrics", async () => {
    await post({ to: "anna@example.com", subject: "s", body: "b" });
    const response = await metrics(new Request(`${BASE}/api/metrics`));
    expect(response.headers.get("content-type")).toContain("text/plain");
    const text = await response.text();
    // counters are process-wide, so earlier tests in this file may have incremented them — assert "at least one"
    const sent = Number(/mailer_messages_total\{status="sent"\} (\d+)/.exec(text)?.[1]);
    expect(sent).toBeGreaterThanOrEqual(1);
    expect(text).toMatch(/mailer_messages_in_db\{status="sent"\} 1/);
    expect(text).toContain("mailer_http_requests_total");
    expect(text).toContain("mailer_process_");
  });

  it("exports CSV with BOM, attachment headers and escapes formulas", async () => {
    await post({ to: "+admin@example.com", subject: "=SUM(1)", body: "plain" });
    const response = await exportCsv(new Request(`${BASE}/api/messages/export.csv`));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="mailer-journal-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(response.headers.get("x-export-rows")).toBe("1");
    // Response.text() strips a leading BOM, so verify the BOM on raw bytes and decode the rest for content checks.
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes.subarray(3));
    expect(text.startsWith("id,campaign_id")).toBe(true);
    expect(text).toContain("'+admin@example.com");
    expect(text).toContain("'=SUM(1)");
  });
});
