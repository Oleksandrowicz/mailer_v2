import type { Message } from "./messages";

export type CsvColumn<T> = { header: string; value: (row: T) => string | number | null | undefined };

/** RFC 4180 field quoting. */
function quote(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Neutralises spreadsheet formula injection: a cell that starts with `=`, `+`, `-`, `@`,
 * tab or CR is prefixed with an apostrophe so Excel/Google Sheets render it as text.
 */
export function neutraliseFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const lines = [columns.map((column) => quote(column.header)).join(",")];
  for (const row of rows) {
    lines.push(
      columns
        .map((column) => {
          const raw = column.value(row);
          return quote(neutraliseFormula(raw == null ? "" : String(raw)));
        })
        .join(","),
    );
  }
  return lines.join("\r\n") + "\r\n";
}

export const MESSAGE_CSV_COLUMNS: CsvColumn<Message>[] = [
  { header: "id", value: (m) => m.id },
  { header: "campaign_id", value: (m) => m.campaignId },
  { header: "created_at_utc", value: (m) => m.createdAt },
  { header: "status", value: (m) => m.status },
  { header: "recipient", value: (m) => m.recipient },
  { header: "subject", value: (m) => m.subject },
  { header: "body", value: (m) => m.body },
  { header: "error", value: (m) => m.error },
  { header: "provider_id", value: (m) => m.providerId },
  { header: "latency_ms", value: (m) => m.latencyMs },
];
