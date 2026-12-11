import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { ProgressRing, Sparkline } from "@/components/charts";
import { Card } from "@/components/ui/card";
import { formatNumber, formatPercent, formatRelative } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Stats } from "@/lib/messages";

type StatCardProps = {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function StatCard({ label, value, sub, icon, children, className }: StatCardProps) {
  return (
    <Card className={cn("flex flex-col gap-4 p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink-2">{label}</span>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[0.75rem] bg-surface-2 text-ink-3 [&>svg]:size-4">{icon}</span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[32px] leading-none font-semibold tracking-tight tabular-nums text-ink">{value}</div>
          {sub ? <div className="mt-2 text-[13px] leading-snug text-ink-3">{sub}</div> : null}
        </div>
        {children}
      </div>
    </Card>
  );
}

/** Four bento tiles: volume (with 14-day sparkline), delivery rate (ring), weekly delta, unique recipients. */
export function StatsRow({ stats }: { stats: Stats }) {
  const delta = stats.last7Days - stats.previous7Days;
  const up = delta >= 0;
  const DeltaIcon = up ? ArrowUpRight : ArrowDownRight;

  return (
    <>
      <StatCard
        className="md:col-span-3 xl:col-span-4"
        label="Надіслано (імітація)"
        value={stats.total === 0 ? "—" : formatNumber(stats.total)}
        icon={<span aria-hidden="true">Σ</span>}
        sub={`${formatNumber(stats.failed)} bounce · ${formatNumber(stats.uniqueRecipients)} отримувачів`}
      >
        <Sparkline values={stats.perDay.map((day) => day.count)} className="mb-1" />
      </StatCard>

      <StatCard
        className="md:col-span-3 xl:col-span-3"
        label="Доставлено"
        value={stats.total === 0 ? "—" : formatPercent(stats.deliveredRate)}
        icon={<span aria-hidden="true">%</span>}
        sub={`${formatNumber(stats.sent)} з ${formatNumber(stats.total)} листів`}
      >
        <ProgressRing ratio={stats.deliveredRate} />
      </StatCard>

      <StatCard
        className="md:col-span-3 xl:col-span-3"
        label="За останні 7 днів"
        value={formatNumber(stats.last7Days)}
        icon={<span aria-hidden="true">7</span>}
        sub={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium",
                up ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
              )}
            >
              <DeltaIcon className="size-3.5" aria-hidden="true" />
              {up ? "+" : "−"}
              {formatNumber(Math.abs(delta))}
            </span>
            <span>проти попереднього тижня</span>
          </span>
        }
      />

      <StatCard
        className="md:col-span-3 xl:col-span-2"
        label="Отримувачі"
        value={stats.total === 0 ? "—" : formatNumber(stats.uniqueRecipients)}
        icon={<span aria-hidden="true">@</span>}
        sub={stats.latest ? `остання розсилка ${formatRelative(stats.latest.createdAt)}` : "журнал ще порожній"}
      />
    </>
  );
}
