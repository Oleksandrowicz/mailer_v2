# Моніторинг і логування Mailer

> **Що тут є.** У Mailer три канали спостережуваності, і всі вони — частина самого застосунку: перевірка стану `GET /api/health`, метрики у форматі Prometheus `GET /api/metrics` і структурні логи (pino). Опційний стек із `monitoring/` (Prometheus + Grafana) збирає метрики й показує їх на дашборді.

## Зміст

1. [Огляд каналів](#overview)
2. [Health: `/api/health`](#health)
3. [Метрики: `/api/metrics`](#metrics)
4. [Логування](#logs)
5. [Prometheus + Grafana: покроково](#stack)
6. [Приклад alert rules](#alerts)
7. [Дашборд Grafana `mailer-overview`](#dashboard)
8. [Супровід](#ops)

<a id="overview"></a>
## 1. Огляд каналів

| Канал | Куди | Хто споживає | На які питання відповідає |
|---|---|---|---|
| `GET /api/health` | JSON, 200 або 503 | Docker HEALTHCHECK, compose, CI (очікування старту), `scripts/smoke.mjs` | «Чи живий процес і чи доступна база?» |
| `GET /api/metrics` | Текст Prometheus (0.0.4) | Prometheus (кожні 10 с), Grafana, `curl` | «Скільки листів, який відсоток bounce, яка затримка, скільки запитів, скільки пам'яті?» |
| Логи | stdout + `LOG_FILE` | `docker logs`, `journalctl`, переглядач файлів | «Що саме сталося: хто, коли, з яким результатом і помилкою?» |

Усі три канали не кешуються (`Cache-Control: no-store`) і є динамічними — кожен запит читає свіжі дані.

<a id="health"></a>
## 2. Health: `/api/health`

**Семантика.** Один ендпоінт поєднує liveness (процес відповідає) і readiness (може обслуговувати запити, бо SQLite доступна):

- `200` — `status: "ok"`, `db: "ok"`;
- `503` — `status: "degraded"`, `db: "error"`: запит `SELECT 1` до бази не виконався (том не змонтовано, немає прав запису, диск повний). Одночасно в лог пишеться подія `health.db_error`.

```bash
curl -s http://localhost:3000/api/health | jq
```

```json
{"status":"ok","db":"ok","uptimeSeconds":256,"time":"2026-12-10T19:32:22.385Z","version":"1.0.0","node":"24.18.0"}
```

| Поле | Значення |
|---|---|
| `status` | `ok` або `degraded` — зведений стан |
| `db` | `ok` або `error` — результат перевірки SQLite |
| `uptimeSeconds` | секунди з моменту старту процесу |
| `time` | час відповіді сервера (ISO-8601 UTC) |
| `version` | версія застосунку (`APP_VERSION` з `src/lib/version.ts`) |
| `node` | версія Node.js |

**Хто і як його використовує**

| Споживач | Періодичність / параметри | Реакція |
|---|---|---|
| Docker HEALTHCHECK | кожні 30 с, timeout 5 с, start-period 15 с, 3 спроби | `healthy` / `unhealthy` у `docker ps` |
| Compose | — | `restart: unless-stopped` перезапускає процес, якщо той завершився |
| CI | до 30 разів із інтервалом 1 с після старту | переходить до smoke-тесту, щойно отримає 200 |
| `scripts/smoke.mjs` | одноразово | перша з 17 перевірок |

**Важливі нюанси**

- Ендпоінт звільнено від Basic Auth у Edge proxy (за точним збігом шляху `/api/health`), щоб оркестратор міг робити проби без credentials.
- Якщо база недоступна, `/api/metrics` теж не працює (він робить `SELECT … GROUP BY status`), тобто Prometheus бачить target `DOWN` — тому моніторинг доступності за `up` покриває й «живий процес, мертва база».
- `uptimeSeconds` — вік **процесу**, а не контейнера: якщо він скидається, процес перезапускався.
- Статус `unhealthy` від HEALTHCHECK сам по собі не перезапускає контейнер: `restart: unless-stopped` спрацьовує лише коли процес завершується. Тому «живий, але degraded» екземпляр треба ловити моніторингом (`/api/health` → 503, алерт `MailerNoHealth`).

<a id="metrics"></a>
## 3. Метрики: `/api/metrics`

```bash
curl -s http://localhost:3000/api/metrics | head -40
```

- Формат exposition Prometheus, `Content-Type: text/plain; version=0.0.4; charset=utf-8`.
- Лічильники й гістограми оновлюються в процесі під час роботи; gauge для журналу та `mailer_uptime_seconds` перераховується під час кожного scrape.
- Усе живе в пам'яті процесу: після перезапуску лічильники починаються з нуля, а `mailer_last_sent_timestamp_seconds` дорівнює 0, доки не виконають нову розсилку. Функції `rate()`/`increase()` коректно обробляють такі скидання.

**Метрики застосунку**

| Метрика | Тип | Мітки | Що показує | Коли змінюється |
|---|---|---|---|---|
| `mailer_messages_total` | counter | `status` (`sent`, `failed`) | кількість імітованих листів із моменту старту процесу | +1 на кожного отримувача в `sendMessages()` |
| `mailer_messages_in_db` | gauge | `status` | кількість записів у журналі SQLite за статусом | перераховується при scrape |
| `mailer_last_sent_timestamp_seconds` | gauge | — | Unix-час останньої імітації; 0 — ще не було | після кожної кампанії |
| `mailer_uptime_seconds` | gauge | — | вік процесу, с | при scrape |
| `mailer_simulation_latency_ms` | histogram | — | затримка «доставки», мс; бакети 10, 25, 50, 100, 200, 400 | на кожного отримувача |
| `mailer_http_requests_total` | counter | `method`, `route`, `status` | запити до route handlers `/api/*` (наприклад `route="/api/messages"`, `status="201"`) | після кожного виклику handler |
| `mailer_http_request_duration_seconds` | histogram | `method`, `route` | тривалість route handlers, с; бакети 0.005 … 1 | після кожного виклику handler |

**Process-метрики** (`prom-client`, `collectDefaultMetrics` із префіксом `mailer_process_`; точний набір залежить від платформи):

| Група | Метрики |
|---|---|
| Процес | `mailer_process_process_cpu_seconds_total`, `…_process_cpu_user_seconds_total`, `…_process_cpu_system_seconds_total`, `mailer_process_process_resident_memory_bytes`, `mailer_process_process_start_time_seconds` (на Linux також лічильники файлових дескрипторів) |
| Пам'ять Node.js | `mailer_process_nodejs_heap_size_used_bytes`, `…_heap_size_total_bytes`, `…_external_memory_bytes`, `…_heap_space_size_{used,total,available}_bytes` |
| Event loop | `mailer_process_nodejs_eventloop_lag_seconds` (+ `_min`, `_max`, `_mean`, `_stddev`, `_p50`, `_p90`, `_p99`) |
| Дескриптори й ресурси | `mailer_process_nodejs_active_handles`, `…_active_handles_total`, `…_active_requests`, `…_active_requests_total`, `…_active_resources`, `…_active_resources_total` |
| GC і версія | `mailer_process_nodejs_gc_duration_seconds` (histogram, `kind`), `mailer_process_nodejs_version_info` |

**Чого у метриках немає (дивіться у логах):** запити до сторінок `/`, `/messages/*` і виклики Server Action не інструментовані (ліше `/api/*`); відповіді `401`/`429`/`misconfigured` формує proxy до того, як запит дійде до handler, — вони теж відсутні в `mailer_http_requests_total`, але логуються як `auth.rejected`, `rate_limited`, `auth.misconfigured`.

**Корисні PromQL**

| Питання | Запит |
|---|---|
| Листів за хвилину за статусом | `sum by (status) (rate(mailer_messages_total[1m])) * 60` |
| Частка bounce за годину | `sum(increase(mailer_messages_total{status="failed"}[1h])) / sum(increase(mailer_messages_total[1h]))` |
| p95 затримки «доставки» | `histogram_quantile(0.95, sum by (le) (rate(mailer_simulation_latency_ms_bucket[5m])))` |
| Запитів на секунду за маршрутами | `sum by (route) (rate(mailer_http_requests_total[1m]))` |
| Частка помилок 5xx | `sum(rate(mailer_http_requests_total{status=~"5.."}[5m])) / sum(rate(mailer_http_requests_total[5m]))` |
| p95 тривалості API | `histogram_quantile(0.95, sum by (le) (rate(mailer_http_request_duration_seconds_bucket[5m])))` |
| Перезапуски за 10 хв | `changes(mailer_process_process_start_time_seconds[10m])` |

<a id="logs"></a>
## 4. Логування

Логер — `pino` (`src/lib/logger.ts`): один JSON-рядок на подію, обов'язкове поле `event` зі стабільною назвою. Події proxy (`src/proxy.ts` — у Next.js 16 це замінник `middleware`) пишуться тим самим JSON-рядком через `console`, бо в Edge runtime pino недоступна.

**Приклад рядка**

```json
{"level":30,"time":"2026-12-10T19:13:37.425Z","service":"mailer","version":"1.0.0","event":"message.simulated","messageId":"387c36c1-…","campaignId":"5f99b9a1-…","recipient":"fail.x@bounce.example","status":"failed","latencyMs":32,"providerId":null,"error":"550 Mailbox unavailable (simulated bounce)","msg":"letter simulated as bounced"}
```

| Поле | Значення |
|---|---|
| `level` | число за pino: 10 trace, 20 debug, 30 info, 40 warn, 50 error, 60 fatal (у proxy — словом: `"warn"`, `"error"`) |
| `time` | ISO-8601 UTC |
| `service` | завжди `mailer` |
| `version` | `npm_package_version` — присутнє лише коли процес запущено через npm (`npm start`, `npm run dev`); у standalone-сервера поля немає, версію дивіться в `app.started` |
| `event` | назва події (див. таблицю) |
| `msg` | короткий людячий опис англійською |

**Події**

| Подія | Рівень | Джерело в коді | Коли | Ключові поля |
|---|---|---|---|---|
| `app.started` | info | `src/lib/node-hooks.ts` ← `src/instrumentation.ts` | старт процесу | `version`, `node`, `env` |
| `message.simulated` | info | `src/lib/mailer/service.ts` | кожен отримувач кампанії | `messageId`, `campaignId`, `recipient`, `status`, `latencyMs`, `providerId`, `error` |
| `campaign.simulated` | info | `src/lib/mailer/service.ts` | кампанію записано в журнал | `campaignId`, `recipients`, `sent`, `failed`, `durationMs` |
| `send.rejected` | warn | `src/lib/mailer/service.ts` | валідацію не пройдено | `fields` (список полів), `reasons` (повідомлення) |
| `campaign.failed` | error | `src/lib/mailer/service.ts` | `INSERT` не вдалося, виконано `ROLLBACK` | `campaignId`, `err` |
| `http.request` | debug | `src/lib/http.ts` (`instrument`) | кожен виклик route handler `/api/*` | `requestId`, `method`, `route`, `status`, `durationMs` |
| `http.error` | error | `src/lib/http.ts` | route handler викинув виняток | `requestId`, `method`, `route`, `err` |
| `action.send_failed` | error | `src/app/actions/compose.ts` | не-валідаційна помилка в Server Action | `err` |
| `api.send_failed` | error | `src/app/api/messages/route.ts` | не-валідаційна помилка `POST /api/messages` | `err` |
| `request.unhandled_error` | error | `src/instrumentation.ts` (`onRequestError`) | необроблена помилка сторінки, route handler чи Server Action | `method`, `url`, `routeKind`, `routePath`, `err` |
| `health.db_error` | error | `src/app/api/health/route.ts` | `SELECT 1` не виконався | `err` |
| `auth.rejected` | warn | `src/proxy.ts` | немає дійсних credentials і cookie → `401` | `path`, `ip` |
| `auth.misconfigured` | error | `src/proxy.ts` | Basic Auth задано наполовину або `APP_SECRET` < 16 символів → `500` | `path` |
| `rate_limited` | warn | `src/proxy.ts` | перевищено ліміт → `429` | `path`, `ip`, `retryAfter` |

**Рівень логування.** `LOG_LEVEL` (типово `info`): `trace`, `debug`, `info`, `warn`, `error`, `silent`. Подія `http.request` має рівень `debug`, тому access-лог з'являється лише з `LOG_LEVEL=debug`. Рівень застосовується до обох потоків — stdout і файл.

**Куди пишуться логи**

| Потік | Де | Ротація |
|---|---|---|
| stdout | термінал / `docker logs` / `journalctl` | у compose — драйвер `json-file`: `max-size: 10m`, `max-file: 5` |
| `LOG_FILE` (якщо непорожній) | у контейнері `/app/logs/mailer.log` (том `mailer-logs`), локально — `logs/mailer.log` | `rotating-file-stream`: за розміром 10 МБ і щодобово (`interval: "1d"`), gzip, до 7 архівів |

У каталозі логів: поточний `mailer.log`; архіви з назвою виду `YYYYMMDD-HHMM-<номер>-mailer.log.gz` (наприклад `20261210-2134-1-mailer.log.gz`); службовий індекс `mailer.log.txt` бібліотеки (з'являється після першої ротації). Найдавніші архіви за межами `maxFiles: 7` видаляються автоматично. Порожній `LOG_FILE` вимикає файловий потік — залишається лише stdout.

**Redaction.** Значення за шляхами `req.headers.authorization`, `req.headers.cookie`, `headers.authorization`, `headers.cookie`, `password`, `secret` замінюються на `[redacted]` до запису в обидва потоки.

**Як переглянути**

```bash
# stdout контейнера
docker logs -f mailer                               # або: docker compose logs -f mailer
docker logs --since 15m mailer                      # за періодом

# файл логів у томі
docker exec mailer ls -la /app/logs
docker exec mailer tail -n 100 /app/logs/mailer.log
docker exec mailer sh -c "gunzip -c /app/logs/20261210-2134-1-mailer.log.gz" | tail -n 20

# людячий формат, один рядок на подію (потрібен Node.js на хості; pino-pretty не входить у залежності проєкту)
docker logs mailer 2>&1 | npx pino-pretty -S -i service,version
# лише warn/error
docker logs mailer 2>&1 | npx pino-pretty -L warn -S -i service,version

# фільтрація JSON: лише помилки
docker logs mailer 2>&1 | jq -R 'fromjson? | select((.level | type) == "number" and .level >= 50) | [.time, .event, .msg] | @tsv'

# локально без Docker
npx pino-pretty < logs/mailer.log
```

Локально `npm run dev` пише й у термінал, і у `logs/mailer.log` (типове `LOG_FILE`).

<a id="stack"></a>
## 5. Prometheus + Grafana: покроково

Стек у `monitoring/` — два контейнери: Prometheus (`prom/prometheus:v3.16.0`, порт 9090, retention 15 днів) і Grafana (`grafana/grafana:13.4.0`, порт 3001) із provisioning-джерела даних і дашборда.

1. **Запустіть застосунок** (метрики мають бути доступні):

   ```bash
   docker compose up -d --build
   curl -s http://localhost:3000/api/metrics | grep mailer_messages
   ```

2. **Запустіть стек моніторингу:**

   ```bash
   docker compose -f monitoring/docker-compose.monitoring.yml up -d
   ```

3. **Prometheus → <http://localhost:9090/targets>.** Target `host.docker.internal:3000` у job `mailer` має бути `UP`. Якщо `DOWN` — дивіться [troubleshooting](deployment.md#troubleshooting) (найчастіше Basic Auth або недоступний порт). Prometheus звертається до застосунку через `host.docker.internal` (Docker Desktop; на Linux це `host-gateway`, уже прописаний у `extra_hosts`).

4. **Grafana → <http://localhost:3001>.** Логін `admin` / `admin`. Дашборд **Mailer › mailer-overview** уже завантажений через provisioning із JSON-файлу (оновлюється кожні 30 с; редагування в UI вимкнено — `allowUiUpdates: false`, зміни вносять у файл `mailer-overview.json`).

5. **Змініть пароль адміністратора Grafana** — одразу після першого входу: *Administration → Users → admin → Change password*. Альтернатива — задати пароль до першого старту через змінну середовища:

   ```bash
   GRAFANA_ADMIN_PASSWORD='надійний-пароль' docker compose -f monitoring/docker-compose.monitoring.yml up -d
   ```

   Змінна діє лише коли том `grafana-data` порожній (перший старт). Якщо пароль загублено: `docker exec -it mailer-grafana grafana cli admin reset-admin-password '<новий пароль>'`.

6. **Basic Auth на застосунку.** `/api/metrics` захищений так само, як і решта (відкритий лише `/api/health`). Розкоментуйте блок `basic_auth` в `monitoring/prometheus/prometheus.yml` і підставте значення, потім перезапустіть Prometheus.

7. **Зупинення й дані.** `docker compose -f monitoring/docker-compose.monitoring.yml down` зберігає томи `prometheus-data` і `grafana-data`; `down -v` видаляє їх (історія метрик, користувачі й пароль адміністратора Grafana).

Конфігурація стеку — у файлах provisioning:

| Файл | Що задає |
|---|---|
| `monitoring/prometheus/prometheus.yml` | global `scrape_interval: 15s`; job `mailer`: `metrics_path: /api/metrics`, `scrape_interval: 10s`, target `host.docker.internal:3000`, мітка `service: mailer`; закоментований `basic_auth` |
| `monitoring/grafana/provisioning/datasources/datasource.yml` | джерело `Prometheus` (uid `prometheus`, `http://prometheus:9090`, доступ proxy, типове) |
| `monitoring/grafana/provisioning/dashboards/provider.yml` | провайдер `Mailer`: папка `Mailer`, шлях `/var/lib/grafana/dashboards`, `updateIntervalSeconds: 30`, `allowUiUpdates: false` (редагування в UI вимкнено) |
| `monitoring/grafana/dashboards/mailer-overview.json` | дашборд `Mailer — overview` (uid `mailer-overview`, refresh 10 с, діапазон `now-6h`) |

<a id="alerts"></a>
## 6. Приклад alert rules

Правила алертів не входять у репозиторій — це приклад, який легко підключити. Алерти з'являться на <http://localhost:9090/alerts> (Alertmanager у стеку немає, тож сповіщення — у розділі «Можливі покращення» README).

```yaml
# monitoring/prometheus/rules/mailer-alerts.yml  (створіть файл)
groups:
  - name: mailer
    rules:
      - alert: MailerDown
        expr: up{job="mailer"} == 0
        for: 2m
        labels:
          severity: critical
          service: mailer
        annotations:
          summary: "Mailer недоступний: scrape /api/metrics не вдається 2 хв"
          description: "Перевірте docker compose ps, docker compose logs mailer і GET /api/health. Причина може бути і в базі даних: тоді /api/metrics віддає 500."

      - alert: MailerNoHealth
        expr: probe_http_status_code{job="mailer_health"} != 200
        for: 2m
        labels:
          severity: critical
          service: mailer
        annotations:
          summary: "Mailer /api/health відповідає {{ $value }} замість 200"
          description: "503 = база даних недоступна (у логах health.db_error). 000 = з'єднання не встановлено."

      - alert: MailerHighErrorRate
        expr: |
          sum(rate(mailer_http_requests_total{status=~"5.."}[5m]))
            /
          sum(rate(mailer_http_requests_total[5m])) > 0.05
        for: 5m
        labels:
          severity: warning
          service: mailer
        annotations:
          summary: "Понад 5% запитів до API завершуються 5xx"
          description: "Дивіться в логах http.error, api.send_failed, request.unhandled_error."

      # необов'язково: несподівані перезапуски процесу
      - alert: MailerRestarted
        expr: changes(mailer_process_process_start_time_seconds[10m]) > 0
        labels:
          severity: warning
          service: mailer
        annotations:
          summary: "Процес Mailer перезапускався за останні 10 хв"
```

`MailerHighErrorRate` не спрацьовує при відсутності трафіку: ділення `0/0` дає `NaN`, порівняння з 0.05 — хибне. `mailer_http_requests_total` охоплює лише `/api/*`.

**Підключення правил**

1. Створіть каталог і файл вище: `monitoring/prometheus/rules/mailer-alerts.yml`.
2. У `monitoring/prometheus/prometheus.yml` додайте на верхньому рівні:

   ```yaml
   rule_files:
     - /etc/prometheus/rules/*.yml
   ```

3. У `monitoring/docker-compose.monitoring.yml` додайте до сервісу `prometheus` ще один том:

   ```yaml
     - ./prometheus/rules:/etc/prometheus/rules:ro
   ```

4. Перезапустіть Prometheus і перевірте правила на <http://localhost:9090/rules>:

   ```bash
   docker compose -f monitoring/docker-compose.monitoring.yml up -d prometheus
   # або перезавантажити без перезапуску:
   curl -X POST http://localhost:9090/-/reload
   ```

**Для `MailerNoHealth` потрібен blackbox exporter** (Prometheus сам не вміє робити HTTP-проби):

```yaml
# monitoring/docker-compose.monitoring.yml — додати сервіс
  blackbox:
    image: prom/blackbox-exporter:v0.27.0   # перевірте актуальний тег на Docker Hub
    container_name: mailer-blackbox
    restart: unless-stopped
```

```yaml
# monitoring/prometheus/prometheus.yml — додати job (адреса — та, якою blackbox достукається до застосунку)
  - job_name: mailer_health
    metrics_path: /probe
    params:
      module: [http_2xx]
    static_configs:
      - targets:
          - http://host.docker.internal:3000/api/health
    relabel_configs:
      - source_labels: [__address__]
        target_label: __param_target
      - source_labels: [__param_target]
        target_label: instance
      - target_label: __address__
        replacement: blackbox:9115
```

Без blackbox алерт `MailerNoHealth` не має даних (`probe_http_status_code` відсутня) і ніколи не спрацює — видаліть його або підключіть exporter.

<a id="dashboard"></a>
## 7. Дашборд Grafana `mailer-overview`

Розташування: *Dashboards › Mailer › Mailer — overview*. Оновлення кожні 10 с, типовий діапазон — останні 6 годин.

| № | Панель | Тип | Запит (PromQL) | Що показує |
|---|---|---|---|---|
| 1 | Letters in journal | stat | `sum(mailer_messages_in_db)` | усього записів у журналі; міні-графік area за діапазоном |
| 2 | Delivered vs bounced | stat | `mailer_messages_in_db` (legend `{{status}}`) | скільки в базі `sent` і `failed` |
| 3 | Uptime | stat | `mailer_uptime_seconds` | вік процесу |
| 4 | Last simulated send | stat | `mailer_last_sent_timestamp_seconds * 1000` | час останньої розсилки (після рестарту — 1970, доки не буде нової) |
| 5 | Simulated letters per minute | timeseries | `sum by (status) (increase(mailer_messages_total[1m]))` | інтенсивність розсилок, розділено `sent`/`failed` |
| 6 | Simulated delivery latency (p50 / p95) | timeseries | `histogram_quantile(0.50, sum by (le) (rate(mailer_simulation_latency_ms_bucket[5m])))`, те саме для `0.95` | квантилі затримки «доставки», мс |
| 7 | API requests /s by route | timeseries | `sum by (route) (rate(mailer_http_requests_total[1m]))` | запитів на секунду за маршрутами `/api/*` |
| 8 | Process memory | timeseries | `mailer_process_process_resident_memory_bytes` (RSS), `mailer_process_nodejs_heap_size_used_bytes` (heap used) | споживання пам'яті процесом |

Компонування: верхній ряд — чотири stat-панелі по 6 колонок (висота 6); далі панелі 5 і 6 по 12 колонок (висота 9); нижній ряд — панелі 7 і 8 по 12 колонок (висота 8).

Корисні доповнення (додавайте в `mailer-overview.json` — Grafana підхоплює зміни файла протягом ~30 с): частка 5xx (PromQL із розділу 3), перезапуски (`changes(process_start_time…)`), event loop lag p99 (`mailer_process_nodejs_eventloop_lag_p99_seconds`). Щоб експериментувати в UI, збережіть копію дашборда через *Save as dashboard* — провайдений дашборд захищений від редагування (`allowUiUpdates: false`).

<a id="ops"></a>
## 8. Супровід

**Що дивитися щодня (і що вважати нормою)**

| Показник | Норма | Тривога |
|---|---|---|
| `up{job="mailer"}` | 1 | 0 понад 2 хв → `MailerDown` |
| `GET /api/health` | 200, `status: "ok"` | 503 / інший код → `MailerNoHealth` |
| Частка 5xx у `/api/*` | ≈ 0 | > 5 % 5 хв → `MailerHighErrorRate` |
| `mailer_process_process_resident_memory_bytes` | стабільно (десятки МБ) | постійне зростання без плато — витік пам'яті |
| `mailer_process_nodejs_eventloop_lag_p99_seconds` | мілісекунди | сотні мс — блокуючі операції |
| Частка bounce (`failed / total`) | залежить від демо-даних | стрибок означає масу адрес із `bounce.example`/`fail.*` |
| Події `error` у логах (`campaign.failed`, `http.error`, `request.unhandled_error`, `health.db_error`) | відсутні | будь-яка поява |
| `rate_limited`, `auth.rejected` у логах | поодинокі | потік — зловживання або неправильний `RATE_LIMIT_PER_MINUTE` |
| Вільне місце на томах `/data`, `/app/logs` і в томах Prometheus/Grafana | достатньо | заповнення |

**Утримання даних і ротація**

| Дані | Де | Політика |
|---|---|---|
| Метрики Prometheus | том `prometheus-data` | `--storage.tsdb.retention.time=15d` (задано в compose) — старіші видаляються автоматично |
| Дашборди, користувачі Grafana | том `grafana-data` | копіюється разом із томом; джерело правди для дашборда — JSON у `monitoring/grafana/dashboards/` |
| Логи stdout контейнера | файл драйвера `json-file` на хості | `max-size: 10m`, `max-file: 5` (≈50 МБ на контейнер) |
| Файлові логи застосунку | том `mailer-logs` → `/app/logs` | 10 МБ × 7 архівів gzip (`rotating-file-stream`) + поточний файл |
| Журнал (SQLite) | том `mailer-data` → `/data/mailer.db` | не ротується; резервне копіювання — [deployment.md §4.5](deployment.md#docker). Розмір невеликий: до ~11 КБ на рядок у гіршому випадку (тіло до 5000 символів + його копія в `search_text`), тож тисяча листів — одиниці мегабайт |

**Регламент**

- *Після кожного розгортання:* `node scripts/smoke.mjs`, перегляд `docker compose logs --since 10m mailer` на `error`, панель Uptime/Last simulated send у Grafana.
- *Щотижня (для демо-стенда):* перегляд `/alerts` у Prometheus, наявність `MailerRestarted`, вільне місце на диску, резервна копія тому `mailer-data`.
- *Щомісяця / перед демонстрацією:* оновлення залежностей (`npm outdated`, `npm audit`) через гілку й CI; оновлення тегів образів Prometheus/Grafana/blackbox у `monitoring/` з перевіркою після оновлення; тестове відновлення з резервної копії.
- *Після зміни коду метрик або логів:* синхронно оновити цей документ і дашборд `mailer-overview.json`.
