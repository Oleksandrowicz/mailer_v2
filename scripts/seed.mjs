#!/usr/bin/env node
/**
 * Seeds demo data through the public API of a running Mailer instance.
 *
 *   node scripts/seed.mjs [--base http://localhost:3000] [--campaigns 8]
 *
 * Each campaign has 1–6 recipients; roughly a quarter of them bounce so both
 * statuses appear in the UI. Use scripts/seed-db.mjs if you need history spread
 * over several days (for the sparkline) — the API always stamps "now".
 */
const args = process.argv.slice(2);
const read = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const base = (read("--base", process.env.BASE_URL) ?? "http://localhost:3000").replace(/\/$/, "");
const campaigns = Number(read("--campaigns", "8"));

const headers = { "Content-Type": "application/json", Origin: base };
if (process.env.BASIC_AUTH) headers.Authorization = `Basic ${btoa(process.env.BASIC_AUTH)}`;

const people = ["anna.petrenko", "ihor.kovalenko", "olena.shevchenko", "dmytro.bondarenko", "natalia.tkachenko", "andrii.melnyk", "ira.savchenko", "max.pavlenko"];
const domains = ["example.com", "company.ua", "startup.io"];
const subjects = [
  "Вітання з Mailer",
  "Тижневий дайджест",
  "Нагадування про захист практики",
  "Оновлення розкладу",
  "Запрошення на демо",
  "Підсумки спринту",
  "Новини модуля розсилки",
];
const bodies = [
  "Привіт!\n\nЦе демонстраційний лист: модуль зберіг його в журналі, але на реальну пошту нічого не пішло.\n\nЗ повагою,\nкоманда Mailer",
  "Коротко про головне:\n• форма розсилки з чипами отримувачів;\n• журнал «відправлених» листів;\n• логування та метрики.\n\nДо зустрічі!",
  "Шановний колего,\n\nнагадуємо, що демонстрація модуля відбудеться цього тижня.\n\nЗ повагою,\nоргкомітет",
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const int = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

let sent = 0;
let failed = 0;
for (let campaign = 1; campaign <= campaigns; campaign += 1) {
  const recipients = Array.from({ length: int(1, 6) }, () => `${pick(people)}@${pick(domains)}`);
  if (Math.random() < 0.35) recipients.push(`fail.${pick(people)}@bounce.example`);
  const response = await fetch(`${base}/api/messages`, {
    method: "POST",
    headers,
    body: JSON.stringify({ to: [...new Set(recipients)], subject: `${pick(subjects)} #${campaign}`, body: pick(bodies) }),
  });
  if (!response.ok) {
    console.error(`campaign ${campaign} failed: HTTP ${response.status}`, await response.text());
    process.exit(1);
  }
  const outcome = await response.json();
  sent += outcome.sent;
  failed += outcome.failed;
  console.log(`campaign ${campaign}: ${outcome.total} letters (${outcome.sent} sent, ${outcome.failed} bounce)`);
}
console.log(`\nDone: ${campaigns} campaigns, ${sent} sent, ${failed} bounced.`);
