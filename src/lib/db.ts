import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { getEnv } from "./env";

/** Row shape of the `messages` table (snake_case, as stored). */
export interface MessageRow {
  id: string;
  campaign_id: string;
  recipient: string;
  recipient_domain: string;
  subject: string;
  body: string;
  status: "sent" | "failed";
  error: string | null;
  provider_id: string | null;
  latency_ms: number;
  created_at: string; // ISO-8601 UTC
  /** recipient + subject + body, lower-cased by the app (Unicode-aware, unlike SQLite LIKE). */
  search_text: string;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS messages (
  id               TEXT PRIMARY KEY,
  campaign_id      TEXT NOT NULL,
  recipient        TEXT NOT NULL,
  recipient_domain TEXT NOT NULL,
  subject          TEXT NOT NULL,
  body             TEXT NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  error            TEXT,
  provider_id      TEXT,
  latency_ms       INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL,
  search_text      TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_campaign_id ON messages (campaign_id);
CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages (recipient);
`;

/** Column added after the first release; applied to existing databases on start. */
const MIGRATIONS: Array<{ name: string; apply: (conn: DatabaseSync) => void }> = [
  {
    name: "001_search_text",
    apply: (conn) => {
      const columns = conn.prepare("PRAGMA table_info(messages)").all() as Array<{ name: string }>;
      if (columns.some((column) => column.name === "search_text")) return;
      conn.exec("ALTER TABLE messages ADD COLUMN search_text TEXT NOT NULL DEFAULT ''");
      const rows = conn.prepare("SELECT id, recipient, subject, body FROM messages").all() as Array<Pick<MessageRow, "id" | "recipient" | "subject" | "body">>;
      const update = conn.prepare("UPDATE messages SET search_text = ? WHERE id = ?");
      conn.exec("BEGIN");
      try {
        for (const row of rows) update.run(buildSearchText(row.recipient, row.subject, row.body), row.id);
        conn.exec("COMMIT");
      } catch (error) {
        conn.exec("ROLLBACK");
        throw error;
      }
    },
  },
];

/** Concatenated, lower-cased text used by the Unicode-aware journal search. */
export function buildSearchText(recipient: string, subject: string, body: string): string {
  return `${recipient}\n${subject}\n${body}`.toLowerCase();
}

let db: DatabaseSync | undefined;

/** Returns the process-wide SQLite connection, opening and migrating it on first use. */
export function getDb(): DatabaseSync {
  if (db) return db;
  db = openDb(getEnv().DATABASE_PATH);
  return db;
}

/** Opens a connection with the pragmas, schema and pending migrations used by the module. */
export function openDb(filePath: string): DatabaseSync {
  fs.mkdirSync(path.dirname(filePath) || ".", { recursive: true });
  const conn = new DatabaseSync(filePath);
  conn.exec("PRAGMA journal_mode = WAL;");
  conn.exec("PRAGMA busy_timeout = 5000;");
  conn.exec("PRAGMA foreign_keys = ON;");
  migrate(conn);
  return conn;
}

export function migrate(conn: DatabaseSync): void {
  conn.exec(SCHEMA);
  for (const migration of MIGRATIONS) migration.apply(conn);
}

/** Closes the connection (used by tests and graceful shutdown). */
export function closeDb(): void {
  try {
    db?.close();
  } finally {
    db = undefined;
  }
}
