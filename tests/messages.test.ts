import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { buildSearchText, closeDb, getDb, openDb } from "@/lib/db";
import {
  countMessages,
  exportMessages,
  getMessage,
  getMessagesByCampaign,
  getStats,
  insertMessage,
  listMessages,
  toMessage,
  type NewMessage,
} from "@/lib/messages";
import { isolatedDatabase } from "./helpers";

isolatedDatabase();

function seed(count: number, prefix = "user"): void {
  const db = getDb();
  db.exec("BEGIN");
  for (let index = 0; index < count; index += 1) {
    const message: NewMessage = {
      id: `id-${index}`,
      campaignId: `campaign-${Math.floor(index / 2)}`,
      recipient: `${prefix}${index}@example.com`,
      subject: `Лист ${index}`,
      body: `Текст ${index}`,
      status: index % 5 === 0 ? "failed" : "sent",
      error: index % 5 === 0 ? "550 simulated" : null,
      providerId: index % 5 === 0 ? null : `<id-${index}@mailer-sim.local>`,
      latencyMs: 50 + index,
      createdAt: new Date(Date.UTC(2026, 11, 10, 12, 0, 0, index)).toISOString(),
    };
    insertMessage(db, message);
  }
  db.exec("COMMIT");
}

describe("messages repository", () => {
  it("creates the schema and starts empty", () => {
    expect(countMessages()).toBe(0);
    const stats = getStats();
    expect(stats.total).toBe(0);
    expect(stats.deliveredRate).toBe(1);
    expect(stats.perDay).toHaveLength(14);
  });

  it("inserts and reads back a message with derived fields", () => {
    seed(1);
    const message = getMessage("id-0");
    expect(message).not.toBeNull();
    expect(message).toMatchObject({ recipient: "user0@example.com", status: "failed", recipientDomain: "example.com" });
    expect(getMessage("missing")).toBeNull();
  });

  it("paginates with a stable newest-first order", () => {
    seed(25);
    const page1 = listMessages({ page: 1, pageSize: 10 });
    const page3 = listMessages({ page: 3, pageSize: 10 });
    expect(page1.total).toBe(25);
    expect(page1.pages).toBe(3);
    expect(page1.items[0].id).toBe("id-24");
    expect(page1.items).toHaveLength(10);
    expect(page3.items).toHaveLength(5);
    expect(listMessages({ page: 99 }).page).toBe(3);
    expect(listMessages({ pageSize: 10_000 }).pageSize).toBe(100);
  });

  it("filters by status and searches case-insensitively in Ukrainian", () => {
    seed(10);
    expect(listMessages({ status: "failed" }).total).toBe(2);
    expect(listMessages({ status: "sent" }).total).toBe(8);
    expect(listMessages({ q: "ЛИСТ 7" }).items.map((m) => m.id)).toEqual(["id-7"]);
    expect(listMessages({ q: "user3@" }).items.map((m) => m.id)).toEqual(["id-3"]);
    expect(listMessages({ q: "%" }).total).toBe(0);
    expect(countMessages({ q: "текст" })).toBe(10);
  });

  it("filters by campaign", () => {
    seed(6);
    const campaign = listMessages({ campaignId: "campaign-1" });
    expect(campaign.items.map((m) => m.id).sort()).toEqual(["id-2", "id-3"]);
    expect(countMessages({ campaignId: "campaign-1", status: "failed" })).toBe(0);
    expect(countMessages({ campaignId: "campaign-2", status: "failed" })).toBe(1);
  });

  it("exports everything matching the filter up to the cap", () => {
    seed(12);
    expect(exportMessages()).toHaveLength(12);
    expect(exportMessages({ status: "failed" })).toHaveLength(3);
  });

  it("groups a campaign together", () => {
    seed(4);
    expect(getMessagesByCampaign("campaign-0").map((m) => m.id)).toEqual(["id-0", "id-1"]);
  });

  it("computes stats with per-day buckets", () => {
    seed(10);
    const stats = getStats(new Date("2026-12-10T15:00:00.000Z"));
    expect(stats.total).toBe(10);
    expect(stats.sent).toBe(8);
    expect(stats.failed).toBe(2);
    expect(stats.deliveredRate).toBeCloseTo(0.8);
    expect(stats.uniqueRecipients).toBe(10);
    expect(stats.last7Days).toBe(10);
    expect(stats.previous7Days).toBe(0);
    expect(stats.avgLatencyMs).toBe(Math.round((50 + 59) / 2));
    expect(stats.perDay.at(-1)).toEqual({ date: "2026-12-10", count: 10 });
    expect(stats.latest?.id).toBe("id-9");
  });

  it("maps rows to the domain model", () => {
    seed(1);
    const row = getDb().prepare("SELECT * FROM messages").get() as unknown as Parameters<typeof toMessage>[0];
    expect(toMessage(row)).toMatchObject({ id: "id-0", campaignId: "campaign-0", latencyMs: 50 });
  });
});

describe("schema migration", () => {
  it("adds search_text to a legacy database and backfills it", () => {
    // Build a database that predates the search column.
    closeDb();
    const legacy = new DatabaseSync(process.env.DATABASE_PATH as string);
    legacy.exec(`CREATE TABLE messages (
      id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL, recipient TEXT NOT NULL, recipient_domain TEXT NOT NULL,
      subject TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, error TEXT, provider_id TEXT,
      latency_ms INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`);
    legacy
      .prepare(
        "INSERT INTO messages VALUES ('legacy-1', 'c', 'Old@Example.com', 'example.com', 'Старий Лист', 'Привіт', 'sent', NULL, '<x@y>', 10, '2026-01-01T00:00:00.000Z')",
      )
      .run();
    legacy.close();

    const migrated = openDb(process.env.DATABASE_PATH as string);
    const row = migrated.prepare("SELECT search_text FROM messages WHERE id = 'legacy-1'").get() as { search_text: string };
    expect(row.search_text).toBe(buildSearchText("Old@Example.com", "Старий Лист", "Привіт"));
    migrated.close();

    // The running connection picks it up like any other database.
    expect(listMessages({ q: "старий" }).items.map((m) => m.id)).toEqual(["legacy-1"]);
    expect(listMessages({ q: "old@" }).total).toBe(1);
  });
});
