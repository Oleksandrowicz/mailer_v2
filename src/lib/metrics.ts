import client, { Counter, Gauge, Histogram, Registry } from "prom-client";
import { getDb } from "./db";

/**
 * Prometheus metrics exposed at GET /api/metrics.
 * Counters/histograms are updated in-process; gauges for the journal are
 * recomputed from SQLite when the endpoint is scraped.
 */
const registry = new Registry();

export const messagesTotal = new Counter({
  name: "mailer_messages_total",
  help: "Simulated messages processed since start, by status",
  labelNames: ["status"],
  registers: [registry],
});

export const messagesInDb = new Gauge({
  name: "mailer_messages_in_db",
  help: "Messages currently stored in the journal, by status",
  labelNames: ["status"],
  registers: [registry],
});

export const uptimeSeconds = new Gauge({
  name: "mailer_uptime_seconds",
  help: "Seconds since the Node.js process started",
  registers: [registry],
});

export const lastSentAt = new Gauge({
  name: "mailer_last_sent_timestamp_seconds",
  help: "Unix timestamp of the last simulated send (0 = never)",
  registers: [registry],
});

export const simulationLatency = new Histogram({
  name: "mailer_simulation_latency_ms",
  help: "Simulated delivery latency in milliseconds",
  buckets: [10, 25, 50, 100, 200, 400],
  registers: [registry],
});

export const httpRequestsTotal = new Counter({
  name: "mailer_http_requests_total",
  help: "HTTP requests served by API route handlers",
  labelNames: ["method", "route", "status"],
  registers: [registry],
});

export const httpRequestDuration = new Histogram({
  name: "mailer_http_request_duration_seconds",
  help: "Latency of API route handlers",
  labelNames: ["method", "route"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
  registers: [registry],
});

let defaultsCollected = false;

/** Process-level metrics (CPU, heap, event loop lag) — "resources" part of the monitoring story. */
export function ensureDefaultMetrics(): void {
  if (defaultsCollected) return;
  client.collectDefaultMetrics({ register: registry, prefix: "mailer_process_" });
  defaultsCollected = true;
}

export async function renderMetrics(): Promise<string> {
  ensureDefaultMetrics();
  uptimeSeconds.set(process.uptime());
  const rows = getDb()
    .prepare("SELECT status, COUNT(*) AS count FROM messages GROUP BY status")
    .all() as Array<{ status: string; count: number }>;
  for (const status of ["sent", "failed"] as const) {
    messagesInDb.labels(status).set(rows.find((row) => row.status === status)?.count ?? 0);
  }
  return registry.metrics();
}

/** Records one API request in the request counter + duration histogram. */
export function observeHttpRequest(method: string, route: string, status: number, seconds: number): void {
  httpRequestsTotal.inc({ method, route, status: String(status) });
  httpRequestDuration.labels(method, route).observe(seconds);
}
