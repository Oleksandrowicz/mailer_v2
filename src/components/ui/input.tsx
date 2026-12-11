import type { InputHTMLAttributes, LabelHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { CircleX } from "lucide-react";
import { cn } from "@/lib/cn";

export const controlStyles =
  "w-full rounded-control border border-transparent bg-surface-2/70 text-[15px] text-ink placeholder:text-ink-3 transition duration-200 ease-out-quart focus:border-primary focus:bg-surface focus:shadow-ring focus:outline-none aria-[invalid=true]:border-danger aria-[invalid=true]:shadow-ring-danger disabled:opacity-60 dark:bg-surface-2/60";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlStyles, "h-11 px-4", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(controlStyles, "min-h-40 field-sizing-content resize-y px-4 py-3 leading-relaxed", className)}
      {...props}
    />
  );
}

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-medium text-ink-2", className)} {...props} />;
}

/** Inline field error — referenced through aria-describedby so screen readers announce it with the field. */
export function FieldError({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <p id={id} role="alert" className={cn("mt-2 flex items-start gap-1.5 text-[13px] font-medium text-danger", className)}>
      <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export function Hint({ id, children, className }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <p id={id} className={cn("mt-2 text-[13px] text-ink-3", className)}>
      {children}
    </p>
  );
}

export function Counter({ value, max, className }: { value: number; max: number; className?: string }) {
  const near = value > max * 0.9;
  const over = value > max;
  return (
    <span className={cn("tabular-nums text-xs", over ? "text-danger" : near ? "text-warning" : "text-ink-3", className)}>
      {value} / {max}
    </span>
  );
}
