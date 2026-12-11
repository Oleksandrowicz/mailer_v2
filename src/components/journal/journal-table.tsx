"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { MessageDialog } from "./message-dialog";
import type { JournalRow } from "./rows";

type Props = {
  rows: JournalRow[];
  timeZoneLabel: string;
};

/** Journal table. Rows open the letter in a dialog; the subject is also a real button for keyboard users. */
export function JournalTable({ rows, timeZoneLabel }: Props) {
  const [selected, setSelected] = useState<JournalRow | null>(null);

  return (
    <div className="scrollbar-thin overflow-x-auto px-2 pb-2">
      <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Журнал «відправлених» листів</caption>
        <thead>
          <tr className="text-left text-xs text-ink-3">
            <th scope="col" className="px-4 py-2.5 font-medium">Статус</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Отримувач</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Тема</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Час</th>
            <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">Затримка</th>
            <th scope="col" className="w-8 px-2 py-2.5"><span className="sr-only">Переглянути</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={() => setSelected(row)}
              className="group cursor-pointer transition duration-150 ease-out-quart hover:bg-surface-2/70 first:*:rounded-t-[0.875rem] last:*:rounded-b-[0.875rem]"
            >
              <td className="px-4 py-3 whitespace-nowrap">
                <StatusBadge status={row.status} />
              </td>
              <td className="max-w-[28ch] truncate px-4 py-3 font-medium text-ink" title={row.recipient}>
                {row.recipient}
              </td>
              <td className="px-4 py-3">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelected(row);
                  }}
                  aria-label={`Переглянути лист: ${row.subject}`}
                  className="block max-w-[44ch] cursor-pointer truncate rounded-md text-left font-medium text-ink transition hover:text-link focus-visible:outline-none focus-visible:shadow-ring"
                >
                  {row.subject}
                </button>
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-ink-3">
                <time dateTime={row.createdAt} title={row.timeFull}>
                  {row.timeRelative}
                </time>
              </td>
              <td className="hidden px-4 py-3 tabular-nums whitespace-nowrap text-ink-3 sm:table-cell">{row.latencyMs} мс</td>
              <td className="px-2 py-3 text-right">
                <ChevronRight className="size-4 text-ink-3 opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <MessageDialog row={selected} timeZoneLabel={timeZoneLabel} onClose={() => setSelected(null)} />
    </div>
  );
}
