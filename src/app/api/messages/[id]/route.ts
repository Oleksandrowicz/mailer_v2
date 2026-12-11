import { getMessage } from "@/lib/messages";
import { instrument, json } from "@/lib/http";

export const dynamic = "force-dynamic";

/** GET /api/messages/:id — one journal entry including the full body. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  return instrument(request, "/api/messages/:id", async () => {
    const { id } = await context.params;
    const message = getMessage(id);
    if (!message) return json({ error: "not_found", message: "Лист не знайдено в журналі." }, { status: 404 });
    return json({ message });
  });
}
