import { Suspense } from "react";
import { JournalCard } from "@/components/journal/journal-card";
import { JournalSkeleton } from "@/components/journal/journal-skeleton";
import { PageHeader } from "@/components/page-header";
import { SiteHeader } from "@/components/site-header";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Journal page: every simulated letter with search, filters, CSV export and pagination. */
export default async function JournalPage({ searchParams }: PageProps<"/journal">) {
  const { APP_TIMEZONE } = getEnv();

  return (
    <>
      <div aria-hidden="true" className="bg-mesh pointer-events-none fixed inset-0 -z-10" />
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 sm:px-6">
        <PageHeader
          eyebrow="Журнал"
          title="Журнал листів"
          description="Усі «відправлені» листи: пошук за адресою, темою чи текстом, фільтр за статусом, експорт CSV і сторінка кожного листа."
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12">
          <Suspense fallback={<JournalSkeleton className="md:col-span-6 xl:col-span-12" />}>
            <JournalCard
              searchParams={searchParams as Promise<Record<string, string | string[] | undefined>>}
              timeZone={APP_TIMEZONE}
              timeZoneLabel={APP_TIMEZONE === "Europe/Kyiv" ? "Київ" : APP_TIMEZONE}
              className="md:col-span-6 xl:col-span-12"
            />
          </Suspense>
        </div>
      </main>
    </>
  );
}
