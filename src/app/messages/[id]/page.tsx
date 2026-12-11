import type { Metadata } from "next";
import { ArrowLeft, Mail } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MessageView } from "@/components/journal/message-view";
import { toJournalRow } from "@/components/journal/rows";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/ui/badge";
import { getEnv } from "@/lib/env";
import { getMessage } from "@/lib/messages";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: RouteContext): Promise<Metadata> {
  const { id } = await params;
  const message = getMessage(id);
  // Throwing here (before streaming starts) yields a real HTTP 404 instead of a 200 with a not-found body.
  if (!message) notFound();
  return { title: message.subject, robots: { index: false } };
}

/** Permanent page of a single journal entry — linkable from the dialog, reports and logs. */
export default async function MessagePage({ params }: RouteContext) {
  const { id } = await params;
  const message = getMessage(id);
  if (!message) notFound();

  const { APP_TIMEZONE } = getEnv();
  const row = toJournalRow(message, APP_TIMEZONE);
  const timeZoneLabel = APP_TIMEZONE === "Europe/Kyiv" ? "Київ" : APP_TIMEZONE;

  return (
    <>
      <div aria-hidden="true" className="bg-mesh pointer-events-none fixed inset-0 -z-10" />
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 sm:px-6">
        <div className="pt-8">
          <ButtonLink href="/journal" variant="ghost" size="sm">
            <ArrowLeft className="size-4" aria-hidden="true" />
            До журналу
          </ButtonLink>
        </div>
        <Card className="mt-4 p-6 sm:p-8">
          <header className="flex flex-wrap items-start gap-4 border-b border-line pb-6">
            <span className="icon-tile size-12 rounded-[1.25rem] [&>svg]:size-6">
              <Mail aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium tracking-wide text-ink-3 uppercase">Лист у журналі</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight break-words text-ink">{row.subject}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-3">
                <span className="font-mono text-[13px] text-ink-2">{row.recipient}</span>
                <span aria-hidden="true">·</span>
                <span>{row.timeRelative}</span>
                <span aria-hidden="true">·</span>
                <StatusBadge status={row.status} />
              </p>
            </div>
          </header>
          <div className="pt-6">
            <MessageView row={row} timeZoneLabel={timeZoneLabel} />
          </div>
        </Card>
      </main>
    </>
  );
}
