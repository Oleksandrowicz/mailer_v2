import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

/** Large page title shared by every route — keeps the "app" feel consistent. */
export function PageHeader({ eyebrow, title, description, actions, className }: Props) {
  return (
    <div className={cn("flex flex-col gap-4 pt-10 pb-8 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="max-w-2xl">
        {eyebrow ? <p className="text-sm font-medium text-ink-3">{eyebrow}</p> : null}
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{title}</h1>
        {description ? <p className="mt-3 text-base leading-relaxed text-ink-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
