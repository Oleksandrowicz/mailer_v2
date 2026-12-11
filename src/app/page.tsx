import { Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { RecentActivity } from "@/components/recent-activity";
import { SiteHeader } from "@/components/site-header";
import { StatsRow } from "@/components/stats/stats-row";
import { getEnv } from "@/lib/env";
import { getStats, listMessages } from "@/lib/messages";

export const dynamic = "force-dynamic";

/** Overview: key numbers and the latest letters. */
export default async function DashboardPage() {
  const { APP_TIMEZONE } = getEnv();
  const stats = getStats();
  const recent = listMessages({ pageSize: 6 });

  return (
    <>
      <div aria-hidden="true" className="bg-mesh pointer-events-none fixed inset-0 -z-10" />
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1200px] px-4 pb-20 sm:px-6">
        <PageHeader
          eyebrow="Завдання 18 · Модуль розсилки e-mail (імітація)"
          title="Огляд"
          description="Створюйте розсилки та переглядайте журнал «відправлених» листів. Відправка імітується: кожен лист зберігається в журналі, логується та враховується в метриках — на реальну пошту нічого не йде."
          actions={
            <ButtonLink href="/compose">
              <Plus className="size-5" aria-hidden="true" />
              Нова розсилка
            </ButtonLink>
          }
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12">
          <StatsRow stats={stats} />
          <RecentActivity items={recent.items} total={recent.total} timeZone={APP_TIMEZONE} className="md:col-span-6 xl:col-span-12" />
        </div>
      </main>
    </>
  );
}
