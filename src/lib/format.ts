/**
 * Formatting helpers used on the server (server components pass the already
 * formatted strings to client components, so the browser never needs these).
 */

const numberFormatter = new Intl.NumberFormat("uk-UA");

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatPercent(ratio: number, digits = 1): string {
  return `${new Intl.NumberFormat("uk-UA", { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(ratio * 100)} %`;
}

/** "10 груд. 2026, 18:45" in the given time zone. */
export function formatDateTime(iso: string, timeZone: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone })
    .format(date)
    .replace(/\s+г\./, "");
}

/** "18:45" or "10 груд., 18:45" when not today. */
export function formatTimeShort(iso: string, timeZone: string, now = new Date()): string {
  const date = new Date(iso);
  const sameDay = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date)
    === new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const time = new Intl.DateTimeFormat("uk-UA", { hour: "2-digit", minute: "2-digit", timeZone }).format(date);
  if (sameDay) return time;
  return `${new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short", timeZone }).format(date).replace(/\s+г\./, "")}, ${time}`;
}

const relativeFormatter = new Intl.RelativeTimeFormat("uk-UA", { numeric: "auto" });

/** "5 хвилин тому" / "майже 2 години тому" — coarse on purpose (journal precision lives in the title attribute). */
export function formatRelative(iso: string, now = new Date()): string {
  const diffSeconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSeconds);
  if (abs < 45) return relativeFormatter.format(Math.round(diffSeconds), "second");
  if (abs < 2_700) return relativeFormatter.format(Math.round(diffSeconds / 60), "minute");
  if (abs < 86_400) return relativeFormatter.format(Math.round(diffSeconds / 3_600), "hour");
  if (abs < 2_592_000) return relativeFormatter.format(Math.round(diffSeconds / 86_400), "day");
  return relativeFormatter.format(Math.round(diffSeconds / 2_592_000), "month");
}

/** "14 груд." for sparkline axis labels. */
export function formatDayLabel(date: string, timeZone: string): string {
  return new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short", timeZone })
    .format(new Date(`${date}T12:00:00.000Z`))
    .replace(/\s+г\./, "");
}
