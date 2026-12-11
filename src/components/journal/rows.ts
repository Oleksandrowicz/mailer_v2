import { formatDateTime, formatRelative, formatTimeShort } from "@/lib/format";
import type { Message } from "@/lib/messages";

/** Journal row as rendered in the UI: raw fields plus server-formatted time labels. */
export type JournalRow = {
  id: string;
  campaignId: string;
  recipient: string;
  subject: string;
  status: Message["status"];
  latencyMs: number;
  createdAt: string;
  timeShort: string;
  timeFull: string;
  timeRelative: string;
  body: string;
  error: string | null;
  providerId: string | null;
};

export function toJournalRow(message: Message, timeZone: string, now: Date = new Date()): JournalRow {
  return {
    id: message.id,
    campaignId: message.campaignId,
    recipient: message.recipient,
    subject: message.subject,
    status: message.status,
    latencyMs: message.latencyMs,
    createdAt: message.createdAt,
    timeShort: formatTimeShort(message.createdAt, timeZone, now),
    timeFull: formatDateTime(message.createdAt, timeZone),
    timeRelative: formatRelative(message.createdAt, now),
    body: message.body,
    error: message.error,
    providerId: message.providerId,
  };
}

export function toJournalRows(messages: Message[], timeZone: string, now = new Date()): JournalRow[] {
  return messages.map((message) => toJournalRow(message, timeZone, now));
}
