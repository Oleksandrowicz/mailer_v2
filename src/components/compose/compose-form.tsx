"use client";

import Link from "next/link";
import { ArrowRight, CircleCheck, CircleX, Info, LoaderCircle, RotateCcw, Send, Wand } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useActionState } from "react";
import { sendCompose } from "@/app/actions/compose";
import { initialComposeState, type ComposeState } from "@/components/compose/compose-state";
import { RecipientField } from "@/components/compose/recipient-field";
import { CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Counter, FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { LIMITS } from "@/lib/limits";
import type { FieldErrors } from "@/lib/validation";
import { countLabel } from "@/lib/text";

const EXAMPLE = {
  to: ["anna@example.com", "ihor.petryk@company.ua", "fail.test@bounce.example"],
  subject: "Вітання з Mailer",
  body: "Привіт!\n\nЦе демонстраційний лист. Він не піде на реальну пошту — модуль збереже його в журналі зі статусом «надіслано», а одна з адрес імітує bounce.\n\nЗ повагою,\nкоманда Mailer",
};

type Props = {
  maxRecipients: number;
  className?: string;
};

export function ComposeForm({ maxRecipients, className }: Props) {
  const [recipients, setRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const summaryRef = useRef<HTMLDivElement>(null);

  // A rejected server action (e.g. 429 from the rate limiter, network drop) must not
  // crash the form — surface it as a regular error state instead.
  const action = useCallback(async (previous: ComposeState, formData: FormData): Promise<ComposeState> => {
    try {
      return await sendCompose(previous, formData);
    } catch {
      return {
        status: "error",
        message: "Сервер тимчасово недоступний або перевищено ліміт запитів. Зачекайте хвилину й спробуйте ще раз.",
      };
    }
  }, []);

  const [state, formAction, pending] = useActionState(action, initialComposeState);
  const failed = state.status === "error";
  const succeeded = state.status === "success";
  const fields: FieldErrors = failed ? (state.fields ?? {}) : {};

  // Error summary receives focus so keyboard and screen-reader users learn about the failure at once.
  useEffect(() => {
    if (failed) summaryRef.current?.focus();
  }, [failed, state]);

  // A successful send empties the composer (state adjusted during render, keyed by the campaign);
  // the journal and stats refresh through revalidatePath. Values are deliberately kept after a
  // validation error (UX: never make the user re-type).
  // The success banner can be dismissed per campaign ("hide result") without losing the action state.
  const outcome = succeeded ? state.outcome : undefined;
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const showOutcome = outcome !== undefined && dismissedFor !== outcome.campaignId;
  const successKey = succeeded && state.outcome ? state.outcome.campaignId : null;
  const [clearedFor, setClearedFor] = useState<string | null>(null);
  if (successKey && clearedFor !== successKey) {
    setClearedFor(successKey);
    setRecipients([]);
    setSubject("");
    setBody("");
  }

  const fillExample = () => {
    setRecipients(EXAMPLE.to.slice(0, maxRecipients));
    setSubject(EXAMPLE.subject);
    setBody(EXAMPLE.body);
  };

  const hasContent = recipients.length > 0 || subject.length > 0 || body.length > 0;

  return (
    <form action={formAction} aria-labelledby="compose-title" className={cn("flex flex-col gap-6", className)} noValidate>
      <CardHeader
        icon={<Send className="size-5" aria-hidden="true" />}
        title={
          <span id="compose-title" className="flex flex-wrap items-center gap-2">
            Нова розсилка
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-3">
              {recipients.length === 0
                ? "немає отримувачів"
                : countLabel(recipients.length, ["отримувач", "отримувачі", "отримувачів"])}
            </span>
          </span>
        }
        actions={
          <Button type="button" variant="secondary" size="sm" onClick={fillExample} disabled={pending}>
            <Wand className="size-4" aria-hidden="true" />
            Заповнити прикладом
          </Button>
        }
      />
      <p className="-mt-3 text-sm text-ink-3">Лист зберігається в журналі зі статусом «надіслано» — на пошту він не йде.</p>

      {failed ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby="compose-error-title"
          className="rounded-tile border border-danger/30 bg-danger-soft/70 p-4 outline-none focus-visible:shadow-ring-danger"
        >
          <p id="compose-error-title" className="flex items-center gap-2 font-semibold text-danger">
            <CircleX className="size-5 shrink-0" aria-hidden="true" />
            {state.message ?? "Перевірте поля форми"}
          </p>
          {Object.keys(fields).length > 0 ? (
            <ul className="mt-2 space-y-1 text-sm text-danger">
              {Object.entries(fields).map(([field, messages]) => (
                <li key={field}>
                  {messages.map((message) => (
                    <a
                      key={message}
                      href={`#${field}`}
                      className="underline decoration-danger/40 underline-offset-4 hover:decoration-danger"
                    >
                      {message}
                    </a>
                  ))}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {showOutcome && outcome ? (
        <div role="status" className="rounded-tile border border-success/25 bg-success-soft/60 p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success text-white">
              <CircleCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">
                Розсилку імітовано: {countLabel(outcome.total, ["лист", "листи", "листів"])}
              </p>
              <p className="mt-0.5 text-sm text-ink-2">
                {outcome.sent} доставлено · {outcome.failed} bounce · кампанія{" "}
                <code className="font-mono text-xs text-ink-3">{outcome.campaignId.slice(0, 8)}</code>
              </p>
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Результати за отримувачами">
                {outcome.results.map((result) => (
                  <li
                    key={result.recipient}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                      result.status === "sent" ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
                    )}
                    title={result.error ?? "Збережено в журналі"}
                  >
                    {result.status === "sent" ? (
                      <CircleCheck className="size-3.5" aria-hidden="true" />
                    ) : (
                      <CircleX className="size-3.5" aria-hidden="true" />
                    )}
                    {result.recipient}
                    <span className="opacity-70">{result.latencyMs} мс</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm">
                <Link
                  href={`/journal?campaign=${outcome.campaignId}`}
                  className="inline-flex items-center gap-1 font-medium text-link underline-offset-4 hover:underline"
                >
                  Переглянути кампанію в журналі
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <span className="mx-2 text-ink-3">·</span>
                <button
                  type="button"
                  onClick={() => outcome && setDismissedFor(outcome.campaignId)}
                  className="cursor-pointer font-medium text-link underline-offset-4 hover:underline"
                >
                  Приховати результат
                </button>
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5">
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <Label htmlFor="to">Кому</Label>
            <span className="text-xs text-ink-3">до {maxRecipients} адрес</span>
          </div>
          <RecipientField
            id="to"
            max={maxRecipients}
            value={recipients}
            onChange={setRecipients}
            invalid={Boolean(fields.to)}
            serverErrorId={fields.to ? "to-error" : undefined}
            disabled={pending}
          />
          {recipients.map((address) => (
            <input key={address} type="hidden" name="to" value={address} />
          ))}
          {fields.to ? <FieldError id="to-error">{fields.to.join(" ")}</FieldError> : null}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <Label htmlFor="subject">Тема</Label>
            <Counter value={subject.length} max={LIMITS.subject} />
          </div>
          <Input
            id="subject"
            name="subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            maxLength={LIMITS.subject}
            placeholder="Коротко — про цей лист"
            aria-invalid={Boolean(fields.subject) || undefined}
            aria-describedby={fields.subject ? "subject-error" : undefined}
            disabled={pending}
            autoComplete="off"
          />
          {fields.subject ? <FieldError id="subject-error">{fields.subject.join(" ")}</FieldError> : null}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <Label htmlFor="body">Текст листа</Label>
            <Counter value={body.length} max={LIMITS.body} />
          </div>
          <Textarea
            id="body"
            name="body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={LIMITS.body}
            rows={7}
            placeholder="Вітаємо! …"
            aria-invalid={Boolean(fields.body) || undefined}
            aria-describedby={fields.body ? "body-error" : undefined}
            disabled={pending}
          />
          {fields.body ? <FieldError id="body-error">{fields.body.join(" ")}</FieldError> : null}
        </div>
      </div>

      <footer className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-[13px] text-ink-3">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          Імітація: реальні листи не надсилаються, мережеві запити не виконуються.
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setRecipients([]);
              setSubject("");
              setBody("");
            }}
            disabled={pending || !hasContent}
            aria-label="Очистити форму"
            className="size-11 px-0"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
          </Button>
          <Button type="submit" size="lg" disabled={pending} className="min-w-56">
            {pending ? (
              <>
                <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                Імітуємо відправку…
              </>
            ) : (
              <>
                <Send className="size-5" aria-hidden="true" />
                Надіслати (імітація)
              </>
            )}
          </Button>
        </div>
      </footer>
    </form>
  );
}
