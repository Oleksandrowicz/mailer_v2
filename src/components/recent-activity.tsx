import Link from "next/link";
import { ArrowRight, Inbox } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { toJournalRow } from "@/components/journal/rows";
import { formatNumber } from "@/lib/format";
import type { Message } from "@/lib/messages";
import { countLabel } from "@/lib/text";
import { cn } from "@/lib/cn";

type Props = {
  items: Message[];
  total: number;
  timeZone: string;
  className?: string;
};

/** Dashboard tile: the latest letters as a compact list, linking to their pages. */
export function RecentActivity({ items, total, timeZone, className }: Props) {
  const now = new Date();
  const rows = items.map((message) => toJournalRow(message, timeZone, now));

  return (
    <Card className={cn("flex flex-col", className)}>
      <div className="flex items-center justify-between gap-3 p-6 pb-3">
        <div>
          <h2 className="text-[17px] font-semibold leading-tight text-ink">Останні розсилки</h2>
          <p className="mt-0.5 text-sm text-ink-3">{countLabel(total, ["лист", "листи", "листів"])} в журналі</p>
        </div>
        <Link
          href="/journal"
          className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-link transition hover:bg-primary-soft focus-visible:outline-none focus-visible:shadow-ring"
        >
          Увесь журнал
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          className="py-10"
          icon={<Inbox aria-hidden="true" />}
          title="Журнал ще порожній"
          description="Після першої розсилки тут з'являться останні листи з їхніми статусами."
          action={
            <Link
              href="/compose"
              className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-[15px] font-medium text-on-primary transition hover:bg-primary-2 focus-visible:outline-none focus-visible:shadow-ring"
            >
              Створити розсилку
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line px-2 pb-2">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/messages/${row.id}`}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-[0.875rem] px-4 py-3 transition duration-150 ease-out-quart hover:bg-surface-2/70 focus-visible:outline-none focus-visible:shadow-ring sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.4fr)_auto]"
              >
                <StatusBadge status={row.status} />
                <span className="min-w-0 truncate font-medium text-ink" title={row.recipient}>
                  {row.recipient}
                </span>
                <span className="hidden min-w-0 truncate text-ink-2 sm:block">{row.subject}</span>
                <time dateTime={row.createdAt} title={row.timeFull} className="text-[13px] whitespace-nowrap text-ink-3">
                  {row.timeRelative}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex items-center justify-between border-t border-line px-6 py-3 text-[13px] text-ink-3">
        <span>
          Усього: <span className="font-medium tabular-nums text-ink">{formatNumber(total)}</span>
        </span>
        <Link href="/journal" className="font-medium text-link underline-offset-4 hover:underline">
          Пошук, фільтри та експорт CSV →
        </Link>
      </div>
    </Card>
  );
}
