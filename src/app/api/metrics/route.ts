import { instrument } from "@/lib/http";
import { renderMetrics } from "@/lib/metrics";

export const dynamic = "force-dynamic";

/** GET /api/metrics — Prometheus exposition format (process resources + module counters). */
export async function GET(request: Request): Promise<Response> {
  return instrument(request, "/api/metrics", async () => {
    const body = await renderMetrics();
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  });
}
