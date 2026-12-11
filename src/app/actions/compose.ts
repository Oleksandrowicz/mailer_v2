"use server";

import { revalidatePath } from "next/cache";
import type { ComposeState } from "@/components/compose/compose-state";
import { getLogger } from "@/lib/logger";
import { sendMessages } from "@/lib/mailer/service";
import { parseRecipients, ValidationError } from "@/lib/validation";

/**
 * Server Action behind the compose form.
 * Progressive-enhancement friendly: the form works even before hydration,
 * values are preserved on validation errors, and a successful send refreshes
 * the dashboard (journal + stats) through revalidatePath.
 *
 * NOTE: a "use server" module may export async functions only — shared types and
 * the initial state live in components/compose/compose-state.ts.
 */
export async function sendCompose(_previous: ComposeState, formData: FormData): Promise<ComposeState> {
  const to = formData
    .getAll("to")
    .flatMap((value) => parseRecipients(String(value)))
    .concat(parseRecipients(String(formData.get("to") ?? "")));

  const input = {
    to,
    subject: String(formData.get("subject") ?? ""),
    body: String(formData.get("body") ?? ""),
  };

  try {
    const outcome = await sendMessages(input);
    // refresh every route (overview, journal, this page) — the journal may be filtered by campaign
    revalidatePath("/", "layout");
    return {
      status: "success",
      outcome: {
        campaignId: outcome.campaignId,
        total: outcome.total,
        sent: outcome.sent,
        failed: outcome.failed,
        results: outcome.messages.map((message) => ({
          recipient: message.recipient,
          status: message.status,
          error: message.error,
          latencyMs: message.latencyMs,
        })),
      },
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { status: "error", fields: error.fields, message: "Перевірте виділені поля." };
    }
    getLogger().error({ event: "action.send_failed", err: error }, "compose action failed");
    return { status: "error", message: "Не вдалося виконати імітацію відправки. Спробуйте ще раз." };
  }
}
