import { instrument, assertJsonSameOrigin, json, readJsonBody } from "@/lib/http";
import { getLogger } from "@/lib/logger";
import { sendMessages } from "@/lib/mailer/service";
import { listMessages, type MessageStatusFilter } from "@/lib/messages";
import { parseListQuery } from "@/lib/query";
import { ValidationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * GET /api/messages?q=&status=&page=&pageSize=
 * Journal as JSON — same filters and pagination as the UI table.
 */
export async function GET(request: Request): Promise<Response> {
  return instrument(request, "/api/messages", async () => {
    const query = parseListQuery(Object.fromEntries(new URL(request.url).searchParams));
    return json(
      listMessages({
        q: query.q,
        status: query.status as MessageStatusFilter | undefined,
        page: query.page,
        pageSize: query.pageSize,
        campaignId: query.campaign,
      }),
    );
  });
}

/**
 * POST /api/messages  { to: string | string[], subject, body }
 * Simulates a campaign: one journal row per recipient. Returns 201 with the outcome.
 * Requires `Content-Type: application/json` and a same-origin `Origin` (see lib/http.ts).
 */
export async function POST(request: Request): Promise<Response> {
  return instrument(request, "/api/messages", async () => {
    const origin = assertJsonSameOrigin(request);
    if (!origin.ok) return json({ error: origin.error, message: origin.message }, { status: origin.status });

    const body = await readJsonBody(request);
    if (!body.ok) return json({ error: body.error, message: body.message }, { status: body.status });

    try {
      const outcome = await sendMessages(body.data);
      return json(outcome, { status: 201 });
    } catch (error) {
      if (error instanceof ValidationError) {
        return json({ error: "validation_failed", message: "Перевірте введені дані.", fields: error.fields }, { status: 400 });
      }
      getLogger().error({ event: "api.send_failed", err: error }, "POST /api/messages failed");
      return json({ error: "internal_error", message: "Не вдалося обробити запит." }, { status: 500 });
    }
  });
}
