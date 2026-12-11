#!/usr/bin/env node
/**
 * Smoke test against a running Mailer instance (no test framework, plain fetch).
 *
 *   node scripts/smoke.mjs [baseUrl]        # default: BASE_URL env or http://localhost:3000
 *   BASIC_AUTH=user:pass node scripts/smoke.mjs https://mailer.example.com
 *
 * Exits with code 1 when any check fails. Used by CI after `docker run`.
 */
const base = (process.argv[2] ?? process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const headers = { Origin: base };
if (process.env.BASIC_AUTH) headers.Authorization = `Basic ${btoa(process.env.BASIC_AUTH)}`;

let failures = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "✓" : "✗"} ${name}${extra ? ` — ${extra}` : ""}`);
  if (!ok) failures += 1;
}
const stamp = Date.now().toString(36);
const subject = `Smoke ${stamp}`;

async function json(response) {
  return response.json().catch(() => ({}));
}
async function page(path, mustContain) {
  const response = await fetch(`${base}${path}`, { headers });
  const html = await response.text();
  return { response, html, ok: response.status === 200 && mustContain.every((text) => html.includes(text)) };
}

console.log(`Mailer smoke test → ${base}\n`);

// 1. health
const health = await fetch(`${base}/api/health`, { headers });
const healthBody = await json(health);
check("GET /api/health → 200, status ok", health.status === 200 && healthBody.status === "ok", `status=${health.status} db=${healthBody.db} uptime=${healthBody.uptimeSeconds}s`);

// 2. pages render with security headers
const overview = await page("/", ["Останні розсилки", "Нова розсилка"]);
const compose = await page("/compose", ["Нова розсилка", "Надіслати (імітація)"]);
const journal = await page("/journal", ["Журнал листів", "Експорт CSV"]);
check("GET / (Огляд) → 200 with recent letters + CTA", overview.ok);
check("GET /compose → 200 with the compose form", compose.ok);
check("GET /journal → 200 with the journal table", journal.ok);
const requiredHeaders = ["content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy"];
const missing = requiredHeaders.filter((name) => !overview.response.headers.get(name));
check("security headers present", missing.length === 0, missing.length ? `missing: ${missing.join(", ")}` : requiredHeaders.join(", "));

// 3. create a campaign (one recipient bounces on purpose)
const created = await fetch(`${base}/api/messages`, {
  method: "POST",
  headers: { ...headers, "Content-Type": "application/json" },
  body: JSON.stringify({ to: [`smoke-${stamp}@example.com`, `fail.smoke-${stamp}@bounce.example`], subject, body: "Автоматична перевірка після розгортання." }),
});
const createdBody = await json(created);
check("POST /api/messages → 201, 2 letters (1 bounce)", created.status === 201 && createdBody.total === 2 && createdBody.failed === 1, `status=${created.status} total=${createdBody.total} failed=${createdBody.failed}`);
check("rate-limit headers exposed", created.headers.get("x-ratelimit-limit") !== null, `limit=${created.headers.get("x-ratelimit-limit")} remaining=${created.headers.get("x-ratelimit-remaining")}`);

// 4. journal lists the new letters; campaign filter, detail and export work
const list = await fetch(`${base}/api/messages?q=${encodeURIComponent(subject)}`, { headers });
const listBody = await json(list);
check("GET /api/messages?q= → finds the campaign", list.status === 200 && listBody.total === 2, `total=${listBody.total}`);
const first = listBody.items?.[0];
if (first) {
  const detail = await fetch(`${base}/api/messages/${first.id}`, { headers });
  check("GET /api/messages/:id → 200", detail.status === 200 && (await json(detail)).message?.id === first.id);
  const letterPage = await page(`/messages/${first.id}`, ["Текст листа"]);
  check("GET /messages/:id page → 200", letterPage.ok);
  const byCampaign = await fetch(`${base}/api/messages?campaign=${first.campaignId}`, { headers });
  const byCampaignBody = await json(byCampaign);
  check("GET /api/messages?campaign= → only that campaign", byCampaignBody.total === 2 && byCampaignBody.items.every((item) => item.campaignId === first.campaignId));
  const journalCampaign = await page(`/journal?campaign=${first.campaignId}`, ["кампанія"]);
  check("GET /journal?campaign= → 200 with the campaign chip", journalCampaign.ok);
}
const csv = await fetch(`${base}/api/messages/export.csv?q=${encodeURIComponent(subject)}`, { headers });
check("GET /api/messages/export.csv → text/csv", csv.status === 200 && (csv.headers.get("content-type") ?? "").includes("text/csv"), `rows=${csv.headers.get("x-export-rows")}`);

// 5. metrics
const metrics = await fetch(`${base}/api/metrics`, { headers });
const metricsText = await metrics.text();
check("GET /api/metrics → Prometheus format", metrics.status === 200 && metricsText.includes("mailer_messages_total") && metricsText.includes("mailer_process_"));

// 6. negative paths
const invalid = await fetch(`${base}/api/messages`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ to: "nope", subject: "", body: "" }) });
check("POST invalid input → 400", invalid.status === 400);
const crossOrigin = await fetch(`${base}/api/messages`, { method: "POST", headers: { ...headers, "Content-Type": "application/json", Origin: "https://evil.example" }, body: JSON.stringify({ to: "a@b.co", subject: "x", body: "y" }) });
check("POST cross-origin → 403", crossOrigin.status === 403);
const notFound = await fetch(`${base}/messages/00000000-0000-0000-0000-000000000000`, { headers });
check("GET unknown letter page → 404", notFound.status === 404);

console.log(`\n${failures === 0 ? "All checks passed" : `${failures} check(s) failed`}`);
process.exit(failures === 0 ? 0 : 1);
