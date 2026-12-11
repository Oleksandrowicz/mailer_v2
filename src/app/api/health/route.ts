import { getDb } from "@/lib/db";
import { instrument, json } from "@/lib/http";
import { getLogger } from "@/lib/logger";
import { APP_VERSION } from "@/lib/version";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — liveness + readiness in one call.
 * 200 when the process and SQLite are healthy, 503 when the database is not usable.
 * Used by the Docker HEALTHCHECK, docker-compose, CI and the header status pill.
 */
export async function GET(request: Request): Promise<Response> {
  return instrument(request, "/api/health", async () => {
    let dbStatus: "ok" | "error" = "ok";
    try {
      getDb().prepare("SELECT 1").get();
    } catch (error) {
      dbStatus = "error";
      getLogger().error({ event: "health.db_error", err: error }, "health check: database unavailable");
    }

    const body = {
      status: dbStatus === "ok" ? "ok" : "degraded",
      db: dbStatus,
      uptimeSeconds: Math.round(process.uptime()),
      time: new Date().toISOString(),
      version: APP_VERSION,
      node: process.versions.node,
    };
    return json(body, { status: dbStatus === "ok" ? 200 : 503 });
  });
}
