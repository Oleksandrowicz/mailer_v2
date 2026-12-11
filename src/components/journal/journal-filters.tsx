"use client";

import Link from "next/link";
import { LoaderCircle, Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { controlStyles } from "@/components/ui/input";
import { buildQueryString, type ListQuery } from "@/lib/query";
import { cn } from "@/lib/cn";

type Status = ListQuery["status"];

type Props = {
  initialQuery: string;
  status: Status;
  /** Campaign filter kept while searching or switching status (set by the "view in journal" link). */
  campaign?: string;
};

const STATUS_OPTIONS: Array<{ value: Status | undefined; label: string }> = [
  { value: undefined, label: "Усі" },
  { value: "sent", label: "Надіслані" },
  { value: "failed", label: "Bounce" },
];

/** Search box (debounced) + segmented status filter; both just navigate to `?q=&status=&campaign=`. */
export function JournalFilters({ initialQuery, status, campaign }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(initialQuery);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const navigate = (nextQuery: string, nextStatus: Status = status) => {
    const url = pathname + buildQueryString({ q: nextQuery || undefined, status: nextStatus, campaign });
    startTransition(() => router.replace(url, { scroll: false }));
  };

  // Keep the input in sync when the URL changes elsewhere (reset, back button) — adjusted during render, not in an effect.
  const [syncedQuery, setSyncedQuery] = useState(initialQuery);
  if (syncedQuery !== initialQuery) {
    setSyncedQuery(initialQuery);
    setQuery(initialQuery);
  }

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const onChange = (value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => navigate(value), 350);
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative w-full sm:max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (timer.current) clearTimeout(timer.current);
              navigate(query);
            }
          }}
          placeholder="Пошук: адреса, тема, текст"
          aria-label="Пошук у журналі"
          className={cn(controlStyles, "h-10 pr-9 pl-10 text-sm")}
        />
        {isPending ? (
          <LoaderCircle className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-ink-3" aria-hidden="true" />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              navigate("");
            }}
            aria-label="Очистити пошук"
            className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-3 transition hover:bg-surface-3 hover:text-ink focus-visible:outline-none focus-visible:shadow-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div role="group" aria-label="Фільтр за статусом" className="flex w-fit items-center gap-1 rounded-full border border-line bg-surface-2/70 p-1">
        {STATUS_OPTIONS.map((option) => {
          const active = option.value === status;
          return (
            <Link
              key={option.label}
              href={pathname + buildQueryString({ q: query || undefined, status: option.value, campaign })}
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={cn(
                "flex h-9 items-center rounded-full px-4 text-sm font-medium transition duration-200 ease-out-quart focus-visible:outline-none focus-visible:shadow-ring",
                active ? "bg-surface text-ink shadow-soft" : "text-ink-2 hover:bg-surface/60 hover:text-ink",
              )}
            >
              {option.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
