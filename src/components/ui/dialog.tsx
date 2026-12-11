"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
};

/**
 * Accessible modal built on the native <dialog> element:
 * `showModal()` moves focus inside, traps Tab, closes on Escape and returns
 * focus to the opener on close. A backdrop click also closes it.
 */
export function Dialog({ open, onClose, title, subtitle, icon, children, footer, className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "fixed inset-0 m-auto h-fit max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl rounded-card bg-surface p-0 text-ink shadow-soft-lg",
        "open:flex open:flex-col",
        className,
      )}
    >
      {open ? (
        <>
          <header className="flex items-start gap-3 border-b border-line px-6 py-5">
            {icon ? <span className="icon-tile">{icon}</span> : null}
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-lg font-semibold leading-tight break-words">
                {title}
              </h2>
              {subtitle ? <p className="mt-1 text-sm text-ink-3">{subtitle}</p> : null}
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} aria-label="Закрити" className="-mr-2 -mt-1 size-9 px-0">
              <X className="size-4" aria-hidden="true" />
            </Button>
          </header>
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer ? <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4">{footer}</footer> : null}
        </>
      ) : null}
    </dialog>
  );
}
