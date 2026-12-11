import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { buildQueryString, type ListQuery } from "@/lib/query";
import { cn } from "@/lib/cn";

type Props = {
  query: ListQuery;
  page: number;
  pages: number;
};

function pageLink(href: string, active: boolean, children: ReactNode, label: string) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-sm font-medium tabular-nums transition duration-200 ease-out-quart focus-visible:outline-none focus-visible:shadow-ring",
        active ? "bg-ink text-background" : "text-ink-2 hover:bg-surface-3 hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}

/** Previous / numbered pages / next, expressed purely through URLs so it works without JavaScript. */
export function Pagination({ query, page, pages }: Props) {
  if (pages <= 1) return null;

  const href = (target: number) => "/journal" + buildQueryString({ ...query, page: target });
  const windowStart = Math.max(1, Math.min(page - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, index) => windowStart + index);

  return (
    <nav aria-label="Сторінки журналу" className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
      <p className="text-[13px] text-ink-3">
        Сторінка <span className="font-medium text-ink tabular-nums">{page}</span> з{" "}
        <span className="font-medium text-ink tabular-nums">{pages}</span>
      </p>
      <div className="flex items-center gap-1">
        {page > 1 ? (
          pageLink(href(page - 1), false, <ChevronLeft className="size-4" aria-hidden="true" />, "Попередня сторінка")
        ) : (
          <span className="flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-ink-3 opacity-50" aria-hidden="true">
            <ChevronLeft className="size-4" />
          </span>
        )}
        {numbers.map((number) => (
          <span key={number} className="contents">
            {pageLink(href(number), number === page, number, `Сторінка ${number}`)}
          </span>
        ))}
        {page < pages ? (
          pageLink(href(page + 1), false, <ChevronRight className="size-4" aria-hidden="true" />, "Наступна сторінка")
        ) : (
          <span className="flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-ink-3 opacity-50" aria-hidden="true">
            <ChevronRight className="size-4" />
          </span>
        )}
      </div>
    </nav>
  );
}
