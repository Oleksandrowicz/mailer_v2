import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type CardProps = HTMLAttributes<HTMLElement> & {
  /** Subtle lift on hover for interactive tiles. */
  hover?: boolean;
};

export function Card({ className, hover = false, ...props }: CardProps) {
  return <section {...props} className={cn("card", hover && "card-hover", className)} />;
}

type CardHeaderProps = {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

/** Consistent bento-card header: icon tile, title/description, actions on the right. */
export function CardHeader({ icon, title, description, actions, className }: CardHeaderProps) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 items-center gap-3">
        {icon ? <span className="icon-tile">{icon}</span> : null}
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold leading-tight text-ink">{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-ink-3">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
