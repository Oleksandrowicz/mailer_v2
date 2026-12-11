import { Inbox } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <>
      <div aria-hidden="true" className="bg-mesh pointer-events-none fixed inset-0 -z-10" />
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col items-center px-4 py-24 sm:px-6">
        <Card className="w-full max-w-lg p-8 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-[1.25rem] bg-primary-soft text-primary">
            <Inbox className="size-7" aria-hidden="true" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold text-ink">Сторінку не знайдено</h1>
          <p className="mt-2 text-ink-2">Такого листа немає в журналі, або адреса введена неправильно.</p>
          <div className="mt-6">
            <ButtonLink href="/journal">Повернутися до журналу</ButtonLink>
          </div>
        </Card>
      </main>
    </>
  );
}
