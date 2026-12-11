"use client";

import { X } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type ClipboardEvent } from "react";
import { FieldError, Hint } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { isValidEmail, splitRecipients } from "@/lib/email";

type Props = {
  id: string;
  max: number;
  value: string[];
  onChange: (next: string[]) => void;
  invalid?: boolean;
  serverErrorId?: string;
  disabled?: boolean;
};

const SEPARATOR_KEYS = ["Enter", ",", ";", " "];

/**
 * Chips input for recipients: type or paste addresses, separate with commas,
 * spaces or Enter. Valid addresses become chips; invalid text stays in the
 * field with an inline explanation so it can be corrected.
 */
export function RecipientField({ id, max, value, onChange, invalid = false, serverErrorId, disabled = false }: Props) {
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = (raw: string) => {
    const parts = splitRecipients(raw);
    if (parts.length === 0) return;
    const valid: string[] = [];
    const invalidParts: string[] = [];
    for (const part of parts) (isValidEmail(part) ? valid : invalidParts).push(part);

    const next = [...value];
    for (const address of valid) {
      if (next.length >= max) break;
      if (!next.includes(address)) next.push(address);
    }
    const dropped = valid.length - (next.length - value.length);
    onChange(next);

    if (invalidParts.length > 0) setDraftError(`Некоректні адреси: ${invalidParts.join(", ")}`);
    else if (dropped > 0) setDraftError(`Максимум ${max} отримувачів за одну розсилку — зайвих ${dropped} вилучено`);
    else setDraftError(null);
    setDraft(invalidParts.length > 0 ? invalidParts.join(", ") : "");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (SEPARATOR_KEYS.includes(event.key)) {
      event.preventDefault();
      commit(draft);
    } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text");
    if (/[,;\s]/.test(text.trim())) {
      event.preventDefault();
      commit(text);
    }
  };

  const atLimit = value.length >= max;
  const hintId = `${id}-hint`;
  const draftErrorId = `${id}-draft-error`;
  const describedBy = [hintId, draftError ? draftErrorId : null, serverErrorId].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <div
        onClick={() => !disabled && inputRef.current?.focus()}
        className={cn(
          "flex min-h-14 w-full flex-wrap items-center gap-1.5 rounded-control border border-transparent bg-surface-2/70 p-2 transition duration-200 ease-out-quart",
          "focus-within:border-primary focus-within:bg-surface focus-within:shadow-ring",
          invalid && "border-danger shadow-ring-danger",
          disabled && "opacity-60",
        )}
      >
        {value.map((address) => (
          <span
            key={address}
            className="inline-flex h-8 items-center gap-0.5 rounded-full bg-primary-soft pl-3 pr-1 text-[13px] font-medium text-ink"
          >
            {address}
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onChange(value.filter((item) => item !== address));
              }}
              aria-label={`Вилучити ${address}`}
              className="flex size-6 cursor-pointer items-center justify-center rounded-full text-ink-2 transition hover:bg-surface-3 hover:text-ink focus-visible:outline-none focus-visible:shadow-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </span>
        ))}

        {atLimit ? (
          <p className="px-2 text-[13px] text-ink-3">Досягнуто ліміту {max} отримувачів</p>
        ) : (
          <input
            ref={inputRef}
            id={id}
            name="to"
            type="text"
            inputMode="email"
            autoComplete="off"
            spellCheck={false}
            placeholder={value.length === 0 ? "name@company.com, інший@домен.ua" : "Ще одна адреса…"}
            value={draft}
            disabled={disabled}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onBlur={() => commit(draft)}
            aria-invalid={invalid || draftError ? true : undefined}
            aria-describedby={describedBy}
            className="h-8 min-w-40 flex-1 bg-transparent px-2 text-[15px] text-ink outline-none placeholder:text-ink-3"
          />
        )}
      </div>

      {draftError ? <FieldError id={draftErrorId}>{draftError}</FieldError> : null}
      <Hint id={hintId}>
        Розділяйте адреси комами, пробілами або Enter. Адреси з доменом <code className="font-mono text-ink-2">bounce.example</code> імітують
        відмову.
      </Hint>
    </div>
  );
}
