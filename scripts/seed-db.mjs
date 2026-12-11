#!/usr/bin/env node
/**
 * Writes demo history straight into the SQLite journal (spread over N days so the
 * 14-day sparkline has something to show). Development/demo utility only.
 *
 *   node scripts/seed-db.mjs [--db data/mailer.db] [--count 120] [--days 14]
 *
 * The schema below mirrors src/lib/db.ts; the application applies its own
 * migrations on the next start, so the two never drift silently.
 */
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import path from "node:path";
import fs from "node:fs";

const args = process.argv.slice(2);
const read = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const dbPath = read("--db", process.env.DATABASE_PATH ?? "data/mailer.db");
const count = Number(read("--count", "120"));
const days = Number(read("--days", "14"));

fs.mkdirSync(path.dirname(dbPath) || ".", { recursive: true });
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode = WAL;");
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL, recipient TEXT NOT NULL, recipient_domain TEXT NOT NULL,
    subject TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('sent','failed')),
    error TEXT, provider_id TEXT, latency_ms INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL,
    search_text TEXT NOT NULL DEFAULT '');
  CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages (created_at DESC);
`);
const columns = db.prepare("PRAGMA table_info(messages)").all();
if (!columns.some((column) => column.name === "search_text")) {
  db.exec("ALTER TABLE messages ADD COLUMN search_text TEXT NOT NULL DEFAULT ''");
}

const insert = db.prepare(
  "INSERT INTO messages (id, campaign_id, recipient, recipient_domain, subject, body, status, error, provider_id, latency_ms, created_at, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
);

const people = ["anna.petrenko", "ihor.kovalenko", "olena.shevchenko", "dmytro.bondarenko", "natalia.tkachenko", "andrii.melnyk", "ira.savchenko", "max.pavlenko", "solomiia.hrytsenko", "taras.lysenko"];
const domains = ["example.com", "company.ua", "startup.io", "university.edu.ua"];
const subjects = ["Вітання з Mailer", "Тижневий дайджест", "Нагадування про захист практики", "Оновлення розкладу", "Запрошення на демо", "Підсумки спринту", "Новини модуля розсилки", "Дякуємо за реєстрацію"];
const body = "Привіт!\n\nЦе демонстраційний лист із seeded-історії. Модуль зберіг його в журналі зі статусом «надіслано».\n\nЗ повагою,\nкоманда Mailer";
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const int = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const now = Date.now();
let sent = 0;
let failed = 0;
db.exec("BEGIN");
try {
  for (let index = 0; index < count; index += 1) {
    const daysAgo = Math.floor(Math.random() * days);
    const createdAt = new Date(now - daysAgo * 86_400_000 - int(0, 50_000) * 1_000).toISOString();
    const bounce = Math.random() < 0.18;
    const recipient = bounce ? `fail.${pick(people)}@bounce.example` : `${pick(people)}@${pick(domains)}`;
    const subject = `${pick(subjects)} №${int(1, 40)}`;
    const latency = bounce ? int(5, 40) : int(35, 220);
    insert.run(
      randomUUID(),
      randomUUID(),
      recipient,
      recipient.slice(recipient.lastIndexOf("@") + 1),
      subject,
      body,
      bounce ? "failed" : "sent",
      bounce ? "550 Mailbox unavailable (simulated bounce)" : null,
      bounce ? null : `<${randomUUID()}@mailer-sim.local>`,
      latency,
      createdAt,
      `${recipient}\n${subject}\n${body}`.toLowerCase(),
    );
    if (bounce) failed += 1;
    else sent += 1;
  }
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
}
const total = db.prepare("SELECT COUNT(*) AS count FROM messages").get().count;
console.log(`Seeded ${count} letters over ${days} days (${sent} sent, ${failed} bounced). Journal now holds ${total} rows in ${dbPath}.`);
db.close();
