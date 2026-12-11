import type { DatabaseSync, StatementSync } from "node:sqlite";
import { buildSearchText, getDb, type MessageRow } from "./db";

/** Domain model of one simulated letter. */
export interface Message {
  id: string;
  campaignId: string;
  recipient: string;
  recipientDomain: string;
  subject: string;
  body: string;
  status: "sent" | "failed";
  error: string | null;
  providerId: string | null;
  latencyMs: number;
  /** ISO-8601 UTC */
  createdAt: string;
}

export interface NewMessage {
  id: string;
  campaignId: string;
  recipient: string;
  subject: string;
  body: string;
  status: "sent" | "failed";
  error: string | null;
  providerId: string | null;
  latencyMs: number;
  createdAt: string;
}

export type MessageStatusFilter = "sent" | "failed";

export interface ListParams {
  q?: string;
  status?: MessageStatusFilter;
  /** Restrict to a single campaign. */
  campaignId?: string;
  page?: number;
  pageSize?: number;
}

export interface ListResult {
  items: Message[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export interface DailyCount {
  /** YYYY-MM-DD (UTC) */
  date: string;
  count: number;
}

export interface Stats {
  total: number;
  sent: number;
  failed: number;
  /** 0..1 — share of letters with status "sent" (1 when the journal is empty) */
  deliveredRate: number;
  last7Days: number;
  previous7Days: number;
  uniqueRecipients: number;
  avgLatencyMs: number;
  /** Last 14 UTC days, zero-filled, oldest first */
  perDay: DailyCount[];
  latest: Message | null;
}

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;
const EXPORT_CAP = 10_000;

export function toMessage(row: MessageRow): Message {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    recipient: row.recipient,
    recipientDomain: row.recipient_domain,
    subject: row.subject,
    body: row.body,
    status: row.status,
    error: row.error,
    providerId: row.provider_id,
    latencyMs: row.latency_ms,
    createdAt: row.created_at,
  };
}

// ---------- write -----------------------------------------------------------------

const insertStatements = new WeakMap<DatabaseSync, StatementSync>();

/** Inserts one journal row. Prepared once per connection; wrap campaigns in a transaction. */
export function insertMessage(conn: DatabaseSync, message: NewMessage): void {
  let statement = insertStatements.get(conn);
  if (!statement) {
    statement = conn.prepare(
      `INSERT INTO messages
         (id, campaign_id, recipient, recipient_domain, subject, body, status, error, provider_id, latency_ms, created_at, search_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    insertStatements.set(conn, statement);
  }
  const at = message.recipient.lastIndexOf("@");
  statement.run(
    message.id,
    message.campaignId,
    message.recipient,
    at > 0 ? message.recipient.slice(at + 1) : "",
    message.subject,
    message.body,
    message.status,
    message.error,
    message.providerId,
    message.latencyMs,
    message.createdAt,
    buildSearchText(message.recipient, message.subject, message.body),
  );
}

// ---------- read ------------------------------------------------------------------

/** Substring match on the pre-lowercased search column — Unicode-aware, no LIKE wildcards to escape. */
function buildWhere(params: ListParams): { clause: string; args: Array<string | number> } {
  const where: string[] = [];
  const args: Array<string | number> = [];
  if (params.q) {
    where.push("instr(search_text, ?) > 0");
    args.push(params.q.toLowerCase());
  }
  if (params.status === "sent" || params.status === "failed") {
    where.push("status = ?");
    args.push(params.status);
  }
  if (params.campaignId) {
    where.push("campaign_id = ?");
    args.push(params.campaignId);
  }
  return { clause: where.length ? `WHERE ${where.join(" AND ")}` : "", args };
}

/** Journal listing with search, status filter and stable pagination. */
export function listMessages(params: ListParams = {}): ListResult {
  const db = getDb();
  const pageSize = Math.min(Math.max(params.pageSize ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const { clause, args } = buildWhere(params);

  const total = (db.prepare(`SELECT COUNT(*) AS count FROM messages ${clause}`).get(...args) as { count: number }).count;
  const pages = Math.max(Math.ceil(total / pageSize), 1);
  const page = Math.min(Math.max(params.page ?? 1, 1), pages);

  const rows = db
    .prepare(`SELECT * FROM messages ${clause} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`)
    .all(...args, pageSize, (page - 1) * pageSize) as unknown as MessageRow[];

  return { items: rows.map(toMessage), total, page, pageSize, pages };
}

export function countMessages(params: ListParams = {}): number {
  const { clause, args } = buildWhere(params);
  return (getDb().prepare(`SELECT COUNT(*) AS count FROM messages ${clause}`).get(...args) as { count: number }).count;
}

export function getMessage(id: string): Message | null {
  const row = getDb().prepare("SELECT * FROM messages WHERE id = ?").get(id) as MessageRow | undefined;
  return row ? toMessage(row) : null;
}

export function getMessagesByCampaign(campaignId: string): Message[] {
  const rows = getDb()
    .prepare("SELECT * FROM messages WHERE campaign_id = ? ORDER BY rowid ASC")
    .all(campaignId) as unknown as MessageRow[];
  return rows.map(toMessage);
}

/** Everything matching the filter, capped — used for CSV export. */
export function exportMessages(params: ListParams = {}): Message[] {
  const { clause, args } = buildWhere(params);
  const rows = getDb()
    .prepare(`SELECT * FROM messages ${clause} ORDER BY created_at DESC, rowid DESC LIMIT ?`)
    .all(...args, EXPORT_CAP) as unknown as MessageRow[];
  return rows.map(toMessage);
}

// ---------- stats -----------------------------------------------------------------

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Aggregates for the dashboard tiles. Day buckets are UTC; the UI labels them in APP_TIMEZONE. */
export function getStats(now: Date = new Date()): Stats {
  const db = getDb();
  const byStatus = db
    .prepare("SELECT status, COUNT(*) AS count, AVG(latency_ms) AS latency FROM messages GROUP BY status")
    .all() as Array<{ status: "sent" | "failed"; count: number; latency: number | null }>;

  const sent = byStatus.find((row) => row.status === "sent")?.count ?? 0;
  const failed = byStatus.find((row) => row.status === "failed")?.count ?? 0;
  const total = sent + failed;
  const weightedLatency = byStatus.reduce((sum, row) => sum + (row.latency ?? 0) * row.count, 0);

  const last7Start = new Date(now.getTime() - 6 * 86_400_000);
  last7Start.setUTCHours(0, 0, 0, 0);
  const prev7Start = new Date(last7Start.getTime() - 7 * 86_400_000);
  const last7Days = (
    db.prepare("SELECT COUNT(*) AS count FROM messages WHERE created_at >= ?").get(last7Start.toISOString()) as { count: number }
  ).count;
  const previous7Days = (
    db
      .prepare("SELECT COUNT(*) AS count FROM messages WHERE created_at >= ? AND created_at < ?")
      .get(prev7Start.toISOString(), last7Start.toISOString()) as { count: number }
  ).count;

  const uniqueRecipients = (db.prepare("SELECT COUNT(DISTINCT recipient) AS count FROM messages").get() as { count: number }).count;

  const perDay = new Map<string, number>();
  const days: string[] = [];
  for (let index = 13; index >= 0; index -= 1) {
    const date = toIsoDate(new Date(now.getTime() - index * 86_400_000));
    days.push(date);
    perDay.set(date, 0);
  }
  const dailyRows = db
    .prepare("SELECT substr(created_at, 1, 10) AS date, COUNT(*) AS count FROM messages WHERE created_at >= ? GROUP BY date")
    .all(`${days[0]}T00:00:00.000Z`) as Array<{ date: string; count: number }>;
  for (const row of dailyRows) if (perDay.has(row.date)) perDay.set(row.date, row.count);

  const latestRow = db.prepare("SELECT * FROM messages ORDER BY created_at DESC, rowid DESC LIMIT 1").get() as MessageRow | undefined;

  return {
    total,
    sent,
    failed,
    deliveredRate: total === 0 ? 1 : sent / total,
    last7Days,
    previous7Days,
    uniqueRecipients,
    avgLatencyMs: total === 0 ? 0 : Math.round(weightedLatency / total),
    perDay: days.map((date) => ({ date, count: perDay.get(date) ?? 0 })),
    latest: latestRow ? toMessage(latestRow) : null,
  };
}
