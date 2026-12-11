import { ShieldCheck, Sparkles } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { formatRelative } from "@/lib/format";
import { SIMULATION_RULES } from "@/lib/simulation";
import type { Stats } from "@/lib/messages";

type Props = {
  stats: Stats;
  className?: string;
};

// Rendered as string expressions so no raw quotes end up as JSX text.
const CURL_LINES = [
  { text: "$ curl -X POST /api/messages", tone: "muted" },
  { text: '    -H "Content-Type: application/json"', tone: "link" },
  { text: "    -d '{\"to\":\"team@example.com\",", tone: "success" },
  { text: "        \"subject\":\"Привіт\",\"body\":\"Текст\"}'", tone: "success" },
] as const;

/** Explains the simulation contract and shows a copy-paste-ready API example. */
export function SimulationCard({ stats, className }: Props) {
  return (
    <Card className={className}>
      <div className="flex h-full flex-col p-6">
        <CardHeader
          icon={<Sparkles className="size-5" aria-hidden="true" />}
          title="Як працює імітація"
          description="Simulated SMTP · без мережевих запитів"
        />

        <ul className="mt-5 space-y-3 text-sm leading-relaxed text-ink-2">
          {SIMULATION_RULES.map((rule) => (
            <li key={rule} className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-tile bg-surface-2 px-4 py-3">
            <dt className="truncate text-xs font-medium text-ink-3">Середня затримка</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums text-ink">
              {stats.total === 0 ? "—" : stats.avgLatencyMs} <span className="text-sm font-normal text-ink-3">мс</span>
            </dd>
          </div>
          <div className="rounded-tile bg-surface-2 px-4 py-3">
            <dt className="truncate text-xs font-medium text-ink-3">Остання розсилка</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{stats.latest ? formatRelative(stats.latest.createdAt) : "—"}</dd>
          </div>
        </dl>

        <div className="mt-auto pt-6">
          <p className="mb-2 text-xs font-semibold tracking-wide text-ink-3 uppercase">API модуля</p>
          <pre className="scrollbar-thin overflow-x-auto rounded-tile border border-line bg-surface-2/70 p-4 font-mono text-[12px] leading-relaxed text-ink-2">
            {CURL_LINES.map((line, index) => (
              <span key={line.text}>
                <span
                  className={
                    line.tone === "link" ? "text-link" : line.tone === "success" ? "text-success" : "text-ink-3"
                  }
                >
                  {line.text}
                </span>
                {index < CURL_LINES.length - 1 ? "\n" : null}
              </span>
            ))}
          </pre>
        </div>
      </div>
    </Card>
  );
}
