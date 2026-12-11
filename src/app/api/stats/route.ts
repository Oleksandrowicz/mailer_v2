import { getStats } from "@/lib/messages";
import { instrument, json } from "@/lib/http";

export const dynamic = "force-dynamic";

/** GET /api/stats — aggregates shown on the dashboard tiles. */
export async function GET(request: Request): Promise<Response> {
  return instrument(request, "/api/stats", async () => json(getStats()));
}
