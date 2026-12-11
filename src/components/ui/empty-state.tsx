import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Helpful empty state: illustration + one-line explanation + a single call to action. */
export function EmptyState({ icon, title, description, action, className }: { icon: ReactNode; title: ReactNode; description: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="flex size-20 items-center justify-center rounded-[1.75rem] bg-primary-soft text-primary [&>svg]:size-9">{icon}</div>
      <h3 className="mt-5 text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-3">{description}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-tile bg-surface-2", className)} />;
}

