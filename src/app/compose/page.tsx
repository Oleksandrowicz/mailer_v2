import { ComposeCard } from "@/components/compose/compose-card";
import { PageHeader } from "@/components/page-header";
import { SimulationCard } from "@/components/simulation-card";
import { SiteHeader } from "@/components/site-header";
import { getEnv } from "@/lib/env";
import { getStats } from "@/lib/messages";

export const dynamic = "force-dynamic";

/** Compose page: the mailing form plus the simulation rules and API example. */
export default async function ComposePage() {
  const { MAX_RECIPIENTS } = getEnv();
  const stats = getStats();

  return (
    <>
      <div aria-hidden="true" className="bg-mesh pointer-events-none fixed inset-0 -z-10" />
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 sm:px-6">
        <PageHeader
          eyebrow="Розсилка"
          title="Нова розсилка"
          description="Додайте отримувачів, тему й текст — модуль імітує доставку та збереже кожен лист у журналі зі статусом «надіслано»."
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12">
          <ComposeCard maxRecipients={MAX_RECIPIENTS} className="md:col-span-6 xl:col-span-8" />
          <SimulationCard stats={stats} className="md:col-span-6 xl:col-span-4" />
        </div>
      </main>
    </>
  );
}
