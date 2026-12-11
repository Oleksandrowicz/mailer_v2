import { CircleCheck, CircleX } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Message } from "@/lib/messages";

export const STATUS_LABEL: Record<Message["status"], string> = {
  sent: "Надіслано",
  failed: "Bounce",
};

/** Soft tinted pill with a coloured dot — the only place status is conveyed visually (plus text, never colour alone). */
export function StatusBadge({ status, className }: { status: Message["status"]; className?: string }) {
  const sent = status === "sent";
  const Icon = sent ? CircleCheck : CircleX;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        sent ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Pill({ children, className, tone = "neutral" }: { children: ReactNode; className?: string; tone?: "neutral" | "primary" | "warning" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        tone === "neutral" && "bg-surface-2 text-ink-2",
        tone === "primary" && "bg-primary-soft text-link",
        tone === "warning" && "bg-warning-soft text-warning",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Dot({ tone = "success", className }: { tone?: "success" | "warning" | "danger" | "muted"; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        tone === "success" && "bg-success",
        tone === "warning" && "bg-warning",
        tone === "danger" && "bg-danger",
        tone === "muted" && "bg-ink-3",
        className,
      )}
    />
  );
}
