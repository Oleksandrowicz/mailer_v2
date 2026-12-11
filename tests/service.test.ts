import { describe, expect, it } from "vitest";
import { getDb } from "@/lib/db";
import { sendMessages } from "@/lib/mailer/service";
import { countMessages, getMessagesByCampaign, getStats } from "@/lib/messages";
import { ValidationError } from "@/lib/validation";
import { isolatedDatabase } from "./helpers";

isolatedDatabase();

describe("sendMessages", () => {
  it("simulates one journal row per recipient inside a single campaign", async () => {
    const outcome = await sendMessages({
      to: "anna@example.com, ihor@test.ua, fail.x@bounce.example",
      subject: "Привіт",
      body: "Текст листа",
    });

    expect(outcome.total).toBe(3);
    expect(outcome.sent).toBe(2);
    expect(outcome.failed).toBe(1);
    expect(new Set(outcome.messages.map((m) => m.campaignId)).size).toBe(1);
    expect(outcome.messages.map((m) => m.status).sort()).toEqual(["failed", "sent", "sent"]);
    expect(countMessages()).toBe(3);
    expect(getMessagesByCampaign(outcome.campaignId)).toHaveLength(3);
    expect(getStats().failed).toBe(1);
  });

  it("de-duplicates recipients and normalises them", async () => {
    const outcome = await sendMessages({ to: ["Anna@Example.com", "anna@example.com", "IHOR@test.ua"], subject: "s", body: "b" });
    expect(outcome.messages.map((m) => m.recipient)).toEqual(["anna@example.com", "ihor@test.ua"]);
  });

  it("stores sanitised text and generates provider ids for delivered letters", async () => {
    const outcome = await sendMessages({ to: "a@b.com", subject: "Тема\u0000", body: "Рядок\nДругий\u0007" });
    const message = outcome.messages[0];
    expect(message.subject).toBe("Тема");
    expect(message.body).toBe("Рядок\nДругий");
    expect(message.providerId).toMatch(/^<[0-9a-f-]{36}@mailer-sim\.local>$/);
    expect(getDb().prepare("SELECT search_text FROM messages").get()).toMatchObject({ search_text: "a@b.com\nтема\nрядок\nдругий" });
  });

  it("throws ValidationError without writing anything for invalid input", async () => {
    await expect(sendMessages({ to: "nope", subject: "", body: "" })).rejects.toBeInstanceOf(ValidationError);
    expect(countMessages()).toBe(0);
  });

  it("rolls back the whole campaign if a row cannot be inserted", async () => {
    getDb().exec("CREATE TRIGGER reject_before_insert BEFORE INSERT ON messages WHEN NEW.recipient = 'boom@x.com' BEGIN SELECT RAISE(ABORT, 'simulated failure'); END");
    await expect(sendMessages({ to: "ok@x.com, boom@x.com", subject: "s", body: "b" })).rejects.toThrow("simulated failure");
    expect(countMessages()).toBe(0);
  });
});
