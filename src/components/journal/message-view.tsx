import type { ReactNode } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { JournalRow } from "./rows";

function Meta({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-tile bg-surface-2 px-4 py-3", className)}>
      <dt className="text-xs font-medium text-ink-3">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

/** Full letter view — used inside the journal dialog and on the /messages/[id] page. */
export function MessageView({ row, timeZoneLabel }: { row: JournalRow; timeZoneLabel: string }) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Meta label="Кому">
          <span className="font-mono text-[13px]">{row.recipient}</span>
        </Meta>
        <Meta label="Статус">
          <StatusBadge status={row.status} />
        </Meta>
        <Meta label={`Час (${timeZoneLabel})`}>
          <time dateTime={row.createdAt}>{row.timeFull}</time>
        </Meta>
        <Meta label="Затримка доставки">{row.latencyMs} мс</Meta>
        <Meta label="Message-ID (імітація)" className="col-span-1 sm:col-span-2">
          <span className="font-mono text-[13px] text-ink-2">{row.providerId ?? "—"}</span>
        </Meta>
        <Meta label="Кампанія" className="col-span-2 sm:col-span-3">
          <span className="font-mono text-[13px] text-ink-2">{row.campaignId}</span>
        </Meta>
      </dl>

      {row.error ? (
        <p className="rounded-tile border border-danger/30 bg-danger-soft/70 px-4 py-3 text-sm text-danger">
          <strong className="font-semibold">Причина відмовки:</strong> {row.error}
        </p>
      ) : null}

      <section aria-labelledby="letter-body-title">
        <h3 id="letter-body-title" className="mb-2 text-xs font-semibold tracking-wide text-ink-3 uppercase">
          Текст листа
        </h3>
        <pre className="scrollbar-thin max-h-80 overflow-y-auto rounded-tile bg-surface-2 p-4 font-sans text-[15px] leading-relaxed whitespace-pre-wrap break-words text-ink">
          {row.body}
        </pre>
      </section>
    </div>
  );
}
