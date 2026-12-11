"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col items-center px-4 py-24 sm:px-6">
      <Card className="w-full max-w-lg p-8 text-center">
        <h1 className="text-2xl font-semibold text-ink">Щось пішло не так</h1>
        <p className="mt-2 text-ink-2">
          Сталася непередбачена помилка під час обробки сторінки. Деталі записані в лог сервісу.
        </p>
        <p className="mt-3 font-mono text-xs text-ink-3">
          {error.digest ?? error.message}
        </p>
        <div className="mt-6">
          <Button onClick={reset}>
            <RotateCcw className="size-4" aria-hidden="true" />
            Спробувати ще раз
          </Button>
        </div>
      </Card>
    </main>
  );
}
