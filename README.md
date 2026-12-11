[![CI](https://github.com/yuriikot2010/mailer/actions/workflows/ci.yml/badge.svg)](https://github.com/yuriikot2010/mailer/actions/workflows/ci.yml)
![Node.js 24](https://img.shields.io/badge/Node.js-24-5fa04e?logo=nodedotjs&logoColor=white)
![Next.js 16.5](https://img.shields.io/badge/Next.js-16.5-000000?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-multi--stage-2496ed?logo=docker&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-4ade80)

# Mailer — модуль розсилки e-mail (імітація)

> **Завдання №18** з методички технологічної практики: «Модуль розсилки e-mail (імітація): Форма; Лог збереження „відправлених“ листів. Результат: Mailer-модуль».

**Mailer** — навчальний, але повноцінний за інженерними практиками вебзастосунок: форма розсилки з чипами отримувачів, журнал «відправлених» листів із пошуком і CSV-експортом, структурне логування (pino), метрики Prometheus, health check, Basic Auth, rate limit і відтворюване Docker-розгортання з CI. Реальна пошта не надсилається, жодного мережевого запиту не виконується: результат доставки **імітується** детермінованими правилами й записується в SQLite, тому модуль можна безпечно демонструвати де завгодно.

| | |
|---|---|
| **Репозиторій** | <https://github.com/yuriikot2010/mailer> (форк [Oleksandrowicz/mailer](https://github.com/Oleksandrowicz/mailer)) |
| **Стек** | Next.js 16.5 (App Router) · TypeScript · Tailwind CSS 4 · React 19.3 · Node 24 (`node:sqlite`) |
| **Екран** | три сторінки — **Огляд** `/`, **Розсилка** `/compose`, **Журнал** `/journal` — плюс постійна сторінка листа `/messages/[id]` і JSON API `/api/*` |
| **Запуск** | `npm ci` → `cp .env.example .env` → `npm run dev` → <http://localhost:3000> |
| **Документація** | [Розгортання](docs/deployment.md) · [Моніторинг і логи](docs/monitoring.md) · [Дизайн-система](design-system/mailer/MASTER.md) |

## Зміст

1. [Що це](#about)
2. [Можливості](#features)
3. [Скріншоти](#screenshots)
4. [Технологічний стек](#stack)
5. [Архітектура](#architecture)
6. [Структура проєкту](#structure)
7. [Швидкий старт](#quickstart)
8. [Продакшн без Docker](#prod-no-docker)
9. [Docker](#docker)
10. [Змінні середовища](#env)
11. [API](#api)
12. [Як працює імітація](#simulation)
13. [Логування](#logging)
14. [Моніторинг](#monitoring)
15. [Безпека](#security)
16. [Тестування](#testing)
17. [CI/CD і процес розгортання](#cicd)
18. [Відповідність вимогам практики](#practice)
19. [Можливі покращення](#roadmap)
20. [Ліцензія та подяки](#license)

<a id="about"></a>
## Що це

Це форк Python/Flask-застосунку [Oleksandrowicz/mailer](https://github.com/Oleksandrowicz/mailer) — класичного серверного застосунку з Jinja-шаблонами (форма на головній сторінці для одного отримувача, список `/messages`, сторінка листа `/messages/<id>`, `/health`), стандартною бібліотекою `sqlite3`, `logging` із ротацією та pytest-тестами. Функціональне завдання — форма розсилки та журнал «відправлених» листів — збережено, але реалізацію переписано з нуля на **Next.js + TypeScript**.

**Що змінилося порівняно з оригіналом**

| | Оригінал (Flask) | Цей форк (Next.js) |
|---|---|---|
| Мова і фреймворк | Python, Flask 3.1, Jinja2 | TypeScript (`strict`), Next.js 16.5 (App Router), React 19.3 |
| Інтерфейс | Три HTML-сторінки, flash-повідомлення | Багатосторінковий адаптивний застосунок (Огляд · Розсилка · Журнал · Лист) у bento-стилі, темна/світла тема, діалог із листом, скелетон завантаження |
| Форма | Один отримувач | Кілька отримувачів (чипи, ≤ `MAX_RECIPIENTS`), лічильники, інлайн-помилки, зведення помилок |
| «Відправка» | Завжди статус `sent` | Імітація: `sent` (випадкова затримка, `Message-ID`) або `failed`/bounce за правилами |
| БД | `sqlite3`, таблиця `messages` | Вбудований `node:sqlite` (без нативних модулів), індекси, міграції, транзакції |
| Пошук, фільтр, експорт | Лише пагінація | Пошук без врахування регістру (кирилиця також), фільтр за статусом, CSV-експорт із захистом від formula-injection |
| Валідація | Regex у `app.py` | Спільний модуль валідації форми + `zod` для конфігурації й query-параметрів |
| Логування | `logging`, ротація 1 МБ × 3 | `pino` (JSON), ротація 10 МБ × 7 (gzip), redaction секретів, стабільне поле `event` |
| Моніторинг | `/health` | `/api/health`, `/api/metrics` (Prometheus), стек Prometheus + Grafana з дашбордом |
| Безпека | `SECRET_KEY` | Security headers, Basic Auth + підписаний cookie, rate limit, CSRF-захист API, hardening контейнера |
| Тести і CI | pytest (1 файл) | Vitest: 80 тестів у 9 файлах + smoke-тест; GitHub Actions → GHCR |

**Чому перехід на Next.js + TypeScript**

- **Типобезпечність від конфігурації до інтерфейсу.** Усі змінні середовища проходять zod-схему (`src/lib/env.ts`): некоректне значення дає читабельну помилку, а не «тихий» збій у рантаймі. Доменна модель (`Message`, `Stats`, `ComposeState`) описана типами, а `npm run typecheck` — частина CI.
- **Сучасний UI без окремого фронтенду.** React Server Components рендерять сторінки зі свіжими даними SQLite на кожен запит; клієнтський JavaScript потрібен лише формі, фільтрам, діалогу й індикатору стану. Tailwind CSS 4 і дизайн-токени (`src/app/globals.css`) дають однаковий вигляд у світлій і темній темі.
- **Вбудована безпека серверних дій.** Форма надсилається через Server Action (`"use server"`), який викликається лише POST-запитом; Next.js за замовчуванням звіряє `Origin` із `Host`. І форма, і JSON API звертаються до **однієї** функції `sendMessages()`, тож бізнес-правила не розходяться між точками входу.
- **standalone-образ без нативних залежностей.** `node:sqlite` входить у Node 24, тому не треба компілювати `better-sqlite3`/`node-gyp` в Alpine. `output: "standalone"` збирає мінімальний самодостатній сервер — образ виходить маленьким і відтворюваним.
- **Спостережуваність «з коробки».** Логування, метрики й health check — частина самого процесу, а не сторонні проксі: це простіше демонструвати й підтримувати.

<a id="features"></a>
## Можливості

**Форма розсилки**

- Чипи отримувачів: адреси додаються через Enter, кому, крапку з комою, пробіл або вставку списку; некоректні адреси залишаються в полі з поясненням; дублікати (без врахування регістру) відкидаються.
- Лічильники `N / 200` для теми й `N / 5000` для тексту (наближення до ліміту — жовтий, перевищення — червоний).
- Валідація на сервері: інлайн-помилки під полями (`aria-describedby`) і таке, що отримує фокус, зведення помилок із посиланнями на поля. Після помилки введені значення зберігаються.
- Стан «Імітуємо відправку…» під час запиту; після успіху — банер із результатом за кожним отримувачем (статус і затримка) та посиланням на журнал; форма очищається, журнал і статистика оновлюються.
- Кнопка **«Заповнити прикладом»** — миттєво заповнює демо-листа з одною адресою, що імітує bounce.

**Журнал листів**

- Таблиця: статус (бейдж «Надіслано»/«Bounce» з іконкою), отримувач, тема, час (відносний; точна мітка — в атрибуті `title`), затримка.
- Пошук за адресою, темою чи текстом (затримка 350 мс, без врахування регістру — для кирилиці також).
- Сегментований фільтр «Усі / Надіслані / Bounce»; пагінація (10 записів на сторінку, до 5 номерів сторінок).
- Клік на рядок (або на тему з клавіатури) відкриває нативний `<dialog>` із повним листом: кому, статус, час, затримка, `Message-ID`, кампанія, причина відмовки, текст.
- Посилання «Сторінка листа» → `/messages/[id]` — постійна сторінка; неіснуючий `id` дає **справжній HTTP 404**.
- «Експорт CSV» із поточними фільтрами: UTF-8 із BOM (для Excel), quoting за RFC 4180, нейтралізація формул (`=`, `+`, `-`, `@`), до 10 000 рядків.
- Стани: скелетон під час завантаження; «Журнал ще порожній» → «Створити розсилку»; «Нічого не знайдено» → «Скинути фільтри».

**Дашборд**

- Чотири плитки: «Надіслано (імітація)» зі спарклайном за 14 днів, «Доставлено» з кільцем відсотка, «За останні 7 днів» із дельтою до попереднього тижня, «Отримувачі» (унікальні) з часом останньої розсилки.
- Картка «Як працює імітація»: правила, середня затримка, час останньої розсилки, приклад `curl`.
- Липка напівпрозора шапка з навігацією (активна вкладка) і перемикачем теми (типово — системна).
- Адаптивність: 1 колонка на телефоні, 6 — від 768 px, 12 — від 1280 px; таблиця журналу прокручується горизонтально; `prefers-reduced-motion` поважається.

**Операції**

- Структурні JSON-логи (pino) у stdout і в ротований файл; `/api/health`; `/api/metrics` у форматі Prometheus.
- Security headers, необов'язкова HTTP Basic-автентифікація з підписаним сесійним cookie, обмеження частоти мутувальних запитів.
- Multi-stage `Dockerfile` (non-root, read-only-friendly, HEALTHCHECK), `docker-compose.yml` із hardening, опційний стек Prometheus + Grafana.
- CI: lint → typecheck → тести → build → smoke на standalone-сервері → збірка образу → smoke у hardened-контейнері → публікація в GHCR.

<a id="screenshots"></a>
## Скріншоти

| Огляд (`/`) — світла тема | Огляд — темна тема |
|---|---|
| ![Огляд, світла тема](docs/screenshots/dashboard-light.png) | ![Огляд, темна тема](docs/screenshots/dashboard-dark.png) |

| Розсилка (`/compose`) | Журнал (`/journal`) |
|---|---|
| ![Сторінка розсилки](docs/screenshots/compose-light.png) | ![Сторінка журналу](docs/screenshots/journal-light.png) |

| Діалог із листом | Огляд на телефоні |
|---|---|
| ![Діалог із листом](docs/screenshots/message-dialog.png) | <img src="docs/screenshots/dashboard-mobile.png" alt="Огляд на телефоні: одна колонка, іконки навігації" width="260"> |

*Три сторінки зі спільною навігацією: **Огляд** (плитки показників, останні розсилки), **Розсилка** (форма з чипами отримувачів і правила імітації), **Журнал** (пошук, фільтр за статусом і кампанією, CSV, пагінація). Клік на рядок журналу відкриває діалог із метаданими «доставки», причиною відмовки для bounce і текстом листа; посилання «Сторінка листа» веде на `/messages/[id]`. На телефоні сітка складається в одну колонку, навігація стає іконковою, таблиця журналу прокручується всередині картки.*

<a id="stack"></a>
## Технологічний стек

| Шар | Технологія | Призначення в проєкті |
|---|---|---|
| Runtime | **Node.js 24** (`engines: >=22.13`), вбудований модуль `node:sqlite` | Сервер і SQLite без нативних додатків |
| Фреймворк | **Next.js 16.5.1** (App Router, React Server Components, Server Actions, Proxy/Edge runtime, Instrumentation), **React 19.3.1** | SSR-дашборд, точки входу, хук старту й помилок |
| Мова | **TypeScript 5.9** (`strict`) | Увесь код — від схеми БД до UI |
| UI | **Tailwind CSS 4.3.3** (через `@tailwindcss/turbopack`), **lucide-react** 1.89, **next-themes** 0.4, **Inter Variable** (`@fontsource-variable/inter` 5.3) | Стилі й токени, SVG-іконки, темна тема, типографіка |
| Валідація | **zod 4.6** + власний модуль `src/lib/validation.ts` | zod — конфігурація й query-параметри; форма — спільні правила для UI й API |
| Логування | **pino 10.4**, **rotating-file-stream** 4.0 | JSON-логи в stdout + ротований файл |
| Метрики | **prom-client 15.1** | Лічильники, gauge, гістограми, process-метрики |
| Тести | **Vitest 5.1** | 80 тестів (валідація, імітація, репозиторій, сервіс, безпека, rate limit, CSV/query, API) |
| Контейнери | **Docker** (multi-stage), **Docker Compose v2** | Локальний і серверний запуск із hardening |
| Моніторинг | **Prometheus 3.16**, **Grafana 13.4** | Збір `/api/metrics`, дашборд `mailer-overview` |
| CI/CD | **GitHub Actions**, **GitHub Container Registry** | Перевірки якості, збірка й публікація образу |

<a id="architecture"></a>
## Архітектура

```mermaid
flowchart TD
  BR["Браузер — UI (src/components)"] -->|"POST форми (Server Action)"| PX
  EXT["curl · scripts/seed.mjs · scripts/smoke.mjs"] -->|"HTTP + JSON"| PX
  PX["src/proxy.ts (Edge proxy — Next.js 16)<br/>security headers · Basic Auth · rate limit"]
  PX --> SA["Server Action<br/>src/app/actions/compose.ts"]
  PX --> API["JSON API<br/>src/app/api/*/route.ts"]
  SA --> SVC["Сервісний шар: sendMessages()<br/>src/lib/mailer/service.ts"]
  API -->|"POST /api/messages"| SVC
  SVC --> VAL["Валідація<br/>src/lib/validation.ts · email.ts · limits.ts"]
  SVC --> SIM["Імітація доставки<br/>src/lib/simulation.ts"]
  SVC -->|"INSERT у транзакції"| REPO["Репозиторій і статистика<br/>src/lib/messages.ts"]
  API -->|"GET /api/messages · /api/stats · export.csv"| REPO
  REPO --> DB[("SQLite (node:sqlite)<br/>src/lib/db.ts")]
  API -->|"GET /api/health"| DB
  SVC --> OBS["Логування й метрики<br/>src/lib/logger.ts · src/lib/metrics.ts"]
  API -->|"GET /api/metrics"| OBS
  OBS --> OUT["stdout + LOG_FILE"]
  ENV["src/lib/env.ts — zod-схема process.env"] -.-> PX
  ENV -.-> SVC
```

| Шар | Файли | Відповідальність |
|---|---|---|
| **Точки входу** | `src/app/actions/compose.ts`, `src/app/api/*/route.ts`, сторінки `src/app/page.tsx` (Огляд), `src/app/compose/page.tsx`, `src/app/journal/page.tsx`, `src/app/messages/[id]/page.tsx` | Тонкі обгортки: розбирають `FormData`, JSON чи query, викликають сервіс, маплять результат у стан форми чи JSON. Бізнес-правил тут немає. |
| **Сервісний шар (use-case)** | `src/lib/mailer/service.ts` | `sendMessages()`: валідація → імітація доставки для кожного отримувача → атомарний запис кампанії → логування й метрики. Єдина функція, яку використовують і форма, і API. |
| **Домен** | `src/lib/simulation.ts`, `src/lib/validation.ts`, `src/lib/email.ts`, `src/lib/limits.ts` | Чисті функції без I/O: правила bounce, генератор `Message-ID` і затримки (з ін'єкцією `rng` для тестів), правила форми, перевірка e-mail. |
| **Доступ до даних** | `src/lib/db.ts`, `src/lib/messages.ts` | З'єднання `node:sqlite` (WAL, `busy_timeout`), схема та міграції, підготовані запити, пагінація, пошук, фільтр, агрегати для плиток. |
| **Інфраструктура** | `src/lib/logger.ts`, `metrics.ts`, `rate-limit.ts`, `security.ts`, `http.ts`, `csv.ts`, `query.ts`, `format.ts`, `text.ts`, `env.ts`, `version.ts`, `node-hooks.ts` | pino + ротація, prom-client, ковзне вікно rate limit, WebCrypto-хелпери для Basic Auth і HMAC-cookie, JSON-відповіді, CSRF-захист, ліміт тіла, інструментація, CSV, query-string, форматування українською, конфігурація. |
| **Перехоплення запитів** | `src/proxy.ts`, `src/instrumentation.ts` | Edge proxy (у Next.js 16 — замінник `middleware.ts`): security headers, Basic Auth, rate limit до маршруту; лог старту процесу й необроблених помилок. |
| **UI** | `src/components/**` | Server Components (дашборд, плитки, журнал, картка імітації) і Client Components (форма, фільтри, таблиця з діалогом, тема); примітиви — у `components/ui`. |

**Чому імітація живе в сервісному шарі.** `simulateDelivery()` — чиста функція: не виконує мережевих запитів і таймерів, лише повертає результат (`status`, `providerId`, `latencyMs`, `error`) для адреси. `sendMessages()` викликає її **після** валідації і **до** запису в БД, групує всі результати в одну кампанію (`campaign_id`) і записує їх однією транзакцією. Завдяки цьому:

- форма й API мають ідентичну поведінку — правила не можуть «розійтися»;
- імітацію можна один-в-один замінити реальним SMTP-провайдером (той самий контракт результату), не чіпаючи UI, API чи схему журналу;
- усе тестується без мережі: `rng` ін'єктується, а SQLite у тестах — тимчасовий файл.

**Модель даних.** Одна таблиця `messages`: `id` (UUID), `campaign_id`, `recipient`, `recipient_domain`, `subject`, `body`, `status` (`sent` або `failed`, з `CHECK`-обмеженням), `error`, `provider_id`, `latency_ms`, `created_at` (ISO-8601 UTC), `search_text` (recipient + subject + body у нижньому регістрі — для Unicode-пошуку). Індекси за `created_at`, `campaign_id`, `recipient`. Міграція `001_search_text` додає колонку до баз, створених до її появи, і заповнює наявні рядки; міграції застосовуються автоматично під час першого відкриття БД.

<a id="structure"></a>
## Структура проєкту

```text
mailer/
├── .github/workflows/ci.yml          # CI: quality (lint → typecheck → test → build → smoke) і docker (образ → smoke → GHCR)
├── .devcontainer/devcontainer.json   # VS Code Dev Container / GitHub Codespaces (Node 24, Docker-in-Docker, порти 3000/9090/3001)
├── monitoring/                       # опційний стек моніторингу
│   ├── docker-compose.monitoring.yml # Prometheus :9090, Grafana :3001
│   ├── prometheus/prometheus.yml     # scrape host.docker.internal:3000/api/metrics кожні 10 с
│   └── grafana/                      # provisioning: джерело Prometheus, дашборд mailer-overview
├── scripts/
│   ├── smoke.mjs                     # smoke-тест запущеного екземпляра (13 перевірок; використовується в CI)
│   ├── seed.mjs                      # демо-кампанії через API запущеного екземпляра
│   ├── seed-db.mjs                   # демо-історія напряму в SQLite (розподілена за 14 днів — для спарклайна)
│   ├── screenshot.mjs                # скріншоти для docs/screenshots/ через headless Chrome/Edge (CDP, без залежностей)
│   └── start-standalone.mjs          # локальний запуск standalone-сервера так само, як в образі
├── src/
│   ├── app/                          # App Router
│   │   ├── layout.tsx                # <html lang="uk">, шрифти, ThemeProvider, метадані
│   │   │   ├── page.tsx                  # Огляд "/": плитки показників, останні розсилки
│   │   ├── compose/page.tsx         # Розсилка "/compose": форма + правила імітації
│   │   ├── journal/page.tsx         # Журнал "/journal": пошук, фільтри (статус, кампанія), CSV, пагінація
│   │   ├── error.tsx · not-found.tsx # сторінки помилки та 404
│   │   ├── globals.css               # дизайн-токени (світла/темна тема), утиліти
│   │   ├── icon.svg                  # favicon застосунку
│   │   ├── actions/compose.ts        # Server Action форми ("use server")
│   │   ├── api/                      # health · metrics · stats · messages · messages/[id] · messages/export.csv
│   │   └── messages/[id]/page.tsx    # постійна сторінка листа (справжній HTTP 404 для невідомих id)
│   ├── components/                   # UI (див. «Архітектура»)
│   │   ├── compose/                  # форма, чипи отримувачів, стан форми
│   │   ├── journal/                  # картка журналу, фільтри, таблиця, діалог, пагінація, скелетон
│   │   ├── stats/ · ui/              # плитки статистики та примітиви (Card, Button, Input, Badge, Dialog, …)
│   │   └── site-header.tsx · theme-toggle.tsx · simulation-card.tsx · …
│   ├── lib/                          # бізнес-логіка й інфраструктура (див. «Архітектура»)
│   │   └── mailer/service.ts         # use-case «надіслати кампанію»
│   ├── proxy.ts                     # Edge proxy (Next.js 16): security headers, Basic Auth, rate limit
│   └── instrumentation.ts            # лог старту й необроблених помилок запитів
├── tests/                            # Vitest: 9 файлів, 80 тестів (+ setup.ts, helpers.ts)
├── Dockerfile                        # multi-stage: deps → builder → runner (node:24-alpine, non-root, HEALTHCHECK)
├── docker-compose.yml                # production-like запуск із hardening і томами
├── .env.example · .gitignore · .dockerignore
├── next.config.ts · package.json · package-lock.json · tsconfig.json · vitest.config.ts · eslint.config.mjs
├── docs/
│   ├── deployment.md                 # runbook розгортання
│   ├── monitoring.md                 # health, метрики, логи, Prometheus/Grafana, супровід
│   └── screenshots/                  # скріншоти для README
└── design-system/mailer/             # дизайн-система (MASTER.md, pages/dashboard.md)
```

Артефакти, які **не** потрапляють у git (`.gitignore`) і в образ (`.dockerignore`): `.env`, `data/` (SQLite-файл і `-wal`/`-shm`), `logs/`, `.next/`, `node_modules/`.

<a id="quickstart"></a>
## Швидкий старт

**Попередні умови**

| Інструмент | Версія | Навіщо |
|---|---|---|
| Node.js | ≥ 22.13 (перевірено на 24.18; у CI — Node 24) | `node:sqlite` без експериментального прапорця доступний з 22.13 |
| npm | входить до Node.js | `npm ci` за lockfile |
| Docker Engine + Compose v2 | Docker 24+ або Docker Desktop | запуск у контейнері (розділ «Docker») |
| Git | будь-яка актуальна | клонування репозиторію |

**Локальна розробка**

```bash
git clone https://github.com/yuriikot2010/mailer.git
cd mailer
npm ci
cp .env.example .env      # для розробки вистачає значень за замовчуванням
npm run dev
```

Відкрийте <http://localhost:3000>. `next dev` сам читає `.env`; журнал з'явиться у `data/mailer.db`, логи — у `logs/mailer.log`.

**Демо за 30 секунд**

1. Натисніть **«Заповнити прикладом»** — форма заповниться трьома адресами (одна з них, `fail.test@bounce.example`, імітує відмовку), потім **«Надіслати (імітація)»**.
2. Щоб одразу бачити заповнену статистику й спарклайн, додайте демо-історію: `npm run seed:db` (типово 120 листів за 14 днів у `data/mailer.db`; параметри `--count`, `--days`, `--db`) і оновіть сторінку.
3. Для **запущеного** екземпляра (зокрема в Docker) використовуйте `npm run seed` — він створює кампанії через API (`node scripts/seed.mjs --base http://localhost:3000 --campaigns 8`).

**Корисні команди**

| Команда | Що робить |
|---|---|
| `npm run lint` | ESLint (eslint-config-next: core-web-vitals + TypeScript) |
| `npm run typecheck` | `next typegen && tsc --noEmit` |
| `npm test` / `npm run test:watch` | Vitest: 80 тестів / перезапуск при змінах |
| `npm run build` | production-збірка (`output: "standalone"`) |
| `npm run smoke` або `node scripts/smoke.mjs <baseUrl>` | smoke-тест проти запущеного екземпляра (типово `http://localhost:3000`) |
| `npm run seed:db` / `npm run seed` | демо-дані: у SQLite-файл / через API |
| `node scripts/screenshot.mjs` | оновити скріншоти в `docs/screenshots/` (потрібні запущений екземпляр і Chrome/Edge; `CHROME_PATH`, `--base`, `--out`) |

### GitHub Codespaces

Застосунок — це Node-сервер із SQLite, тому **GitHub Pages не підійде**, а от Codespaces — так: це повноцінна Linux-машина з Node 24 і Docker.

1. У репозиторії натисніть **Code → Codespaces → Create codespace on main** (або `gh codespace create -r yuriikot2010/mailer`).
2. `.devcontainer/devcontainer.json` сам поставить Node 24, Docker-in-Docker та GitHub CLI і виконає `npm ci`.
3. Запустіть `npm run dev` у терміналі Codespaces — порт **3000** forwardиться автоматично й відкривається у браузері (домен виду `https://<name>-3000.app.github.dev`; він дозволений через `allowedDevOrigins` у `next.config.ts`).
4. За бажанням: `docker compose up -d --build` усередині Codespaces (Docker-in-Docker) і стек моніторингу на портах 9090/3001 — вони також forwardені.

<details>
<summary>Чому не GitHub Pages</summary>

GitHub Pages віддає лише статичні файли. Тут же форма, журнал, логування й метрики працюють на сервері (Server Actions, Route Handlers, SQLite). Статичний експорт без сервера втратив би саме те, що є предметом завдання — збереження «відправлених» листів.
</details>

<a id="prod-no-docker"></a>
## Продакшн без Docker

```bash
npm ci
cp .env.example .env          # за потреби задайте LOG_FILE, APP_SECRET, BASIC_AUTH_*
npm run build
npm start                     # next start на http://localhost:3000; читає .env
```

Альтернатива — **standalone-сервер**, точно такий, як у Docker-образі:

```bash
npm run build
npm run start:standalone      # копіює .next/static і public/ у .next/standalone і запускає node server.js
```

> [!IMPORTANT]
> Standalone-сервер **не читає `.env`**: змінні беруться лише з середовища процесу. У `npm run start:standalone` типові значення такі: `PORT=3000`, `HOSTNAME=127.0.0.1`, `DATABASE_PATH=<проєкт>/data/mailer.db`, `LOG_FILE=<проєкт>/logs/mailer.log`. Решту передайте явно, наприклад: `set -a; . ./.env; set +a; npm run start:standalone`.
>
> `NODE_ENV` standalone-сервер ставить у `production` сам, тому security headers, HSTS і `Secure`-cookie діють так само, як в образі.

Налаштування як сервісу (systemd) — у [docs/deployment.md](docs/deployment.md).

<a id="docker"></a>
## Docker

**Збірка й запуск через Docker Compose (рекомендовано)**

```bash
cp .env.example .env
# APP_SECRET обов'язковий для compose (порожній не підійде): openssl rand -hex 32
docker compose up -d --build
docker compose ps                # чекайте статус (healthy) — зазвичай 15–45 с після старту
node scripts/smoke.mjs           # end-to-end перевірка запущеного контейнера
docker compose logs -f mailer    # JSON-логи
docker compose down              # зупинити (томи data/logs збережуться); down -v — видалити й дані
```

**Вручну, без compose**

```bash
docker build -t mailer:1.0.0 .
docker run -d --name mailer -p 3000:3000 \
  --read-only --tmpfs /tmp --tmpfs /app/.next/cache \
  --security-opt no-new-privileges --cap-drop ALL \
  -v mailer-data:/data -v mailer-logs:/app/logs \
  mailer:1.0.0
```

Без compose `APP_SECRET` не обов'язковий, доки не задано `BASIC_AUTH_USER`/`BASIC_AUTH_PASSWORD` (тоді додайте `-e APP_SECRET=…`).

**Що робить образ**

| Рішення | Деталі |
|---|---|
| Multi-stage build | стадії `deps` (`npm ci`) → `builder` (`next build`) → `runner` (`node:24-alpine`) |
| Мінімальний runtime | копіюються лише `.next/standalone` і `.next/static`; без dev-залежностей, тестів, `.env` і локальних даних |
| Non-root | користувач `mailer` (uid/gid 1001) |
| Read-only-friendly | тома `/data` (SQLite) і `/app/logs` — єдині записувані шляхи; `/tmp` і `/app/.next/cache` — tmpfs |
| HEALTHCHECK | `wget -qO- http://127.0.0.1:3000/api/health` кожні 30 с (timeout 5 с, start-period 15 с, 3 спроби) |
| Типові змінні образу | `NODE_ENV=production`, `PORT=3000`, `HOSTNAME=0.0.0.0`, `DATABASE_PATH=/data/mailer.db`, `LOG_FILE=/app/logs/mailer.log`, `LOG_LEVEL=info` |

Резервне копіювання, оновлення й відкат — у [docs/deployment.md](docs/deployment.md).

<a id="env"></a>
## Змінні середовища

| Змінна | Типово | Опис |
|---|---|---|
| `NODE_ENV` | `development` | Режим: `development` / `test` / `production`. У `production` додаються HSTS і `upgrade-insecure-requests`, cookie стає `Secure`, із CSP прибирається `'unsafe-eval'`. |
| `DATABASE_PATH` | `data/mailer.db` | Шлях до SQLite-файлу журналу; каталог створюється автоматично. У контейнері — `/data/mailer.db`. |
| `LOG_FILE` | `logs/mailer.log` | Файл логів із ротацією (10 МБ × 7 файлів, gzip). **Порожній рядок = лише stdout.** У контейнері — `/app/logs/mailer.log`. |
| `LOG_LEVEL` | `info` | `trace` / `debug` / `info` / `warn` / `error` / `silent`. `debug` додає подію `http.request` для кожного запиту до API. |
| `RATE_LIMIT_PER_MINUTE` | `30` | Ліміт мутувальних запитів (`POST`, `PUT`, `PATCH`, `DELETE`) з однієї IP-адреси за хвилину (1…10 000). |
| `MAX_RECIPIENTS` | `20` | Максимум отримувачів в одній розсилці (1…500). |
| `APP_TIMEZONE` | `Europe/Kyiv` | Часовий пояс IANA для відображення часу в інтерфейсі. |
| `APP_SECRET` | *(порожньо)* | Секрет для підпису cookie автентифікації; ≥ 16 символів, якщо увімкнено Basic Auth. У compose — обов'язковий. Генерація: `openssl rand -hex 32`. |
| `BASIC_AUTH_USER` | *(порожньо)* | Логін HTTP Basic-автентифікації всього застосунку. Порожньо = вимкнено. `/api/health` завжди відкритий. |
| `BASIC_AUTH_PASSWORD` | *(порожньо)* | Пароль; має бути заданий разом із логіном. |

Додаткові змінні часу виконання (не входять до `.env.example`): `PORT` (типово 3000), `HOSTNAME` (в образі `0.0.0.0`, у `start:standalone` — `127.0.0.1`), `BASE_URL` (типова адреса для `scripts/smoke.mjs` і `scripts/seed.mjs`), `BASIC_AUTH=user:pass` (для цих скриптів), `NEXT_TELEMETRY_DISABLED=1` (в образі), `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` (стек моніторингу).

**Як змінні читаються**

- У Node-рантаймі — через `getEnv()` (`src/lib/env.ts`): zod-схема з типовими значеннями й діапазонами; результат кешується після першого виклику. Некоректне значення (наприклад, `RATE_LIMIT_PER_MINUTE=abc`) дає помилку «Некоректні змінні середовища — …» під час першого ж виклику `getEnv()` (зокрема на старті, коли ініціалізується логер), а запити — HTTP 500.
- У proxy (`src/proxy.ts`, Edge runtime) — безпосередньо з `process.env`, без zod: `BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD`, `APP_SECRET`, `RATE_LIMIT_PER_MINUTE`, `NODE_ENV`.
- У standalone-сервера й скриптів — лише із середовища процесу (`.env` не читається).

<a id="api"></a>
## API

Базова адреса — `http://localhost:3000`. Усі JSON-відповіді віддаються з `Cache-Control: no-store`.

| Метод і шлях | Призначення | Успішна відповідь |
|---|---|---|
| `GET /api/health` | liveness + readiness в одному запиті | `200` — `{ status, db, uptimeSeconds, time, version, node }` |
| `GET /api/metrics` | метрики у форматі Prometheus | `200` — `text/plain; version=0.0.4; charset=utf-8` |
| `GET /api/stats` | агрегати для плиток дашборда | `200` — `{ total, sent, failed, deliveredRate, last7Days, previous7Days, uniqueRecipients, avgLatencyMs, perDay[14], latest }` |
| `GET /api/messages` | журнал із пошуком, фільтром і пагінацією | `200` — `{ items, total, page, pageSize, pages }` |
| `POST /api/messages` | створити розсилку (імітацію) | `201` — `{ campaignId, messages, total, sent, failed, durationMs }` |
| `GET /api/messages/:id` | один лист із повним текстом | `200` — `{ message }`; `404` — `{ error: "not_found", message }` |
| `GET /api/messages/export.csv` | CSV-експорт журналу | `200` — `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="mailer-journal-YYYY-MM-DD.csv"`, заголовок `X-Export-Rows` |

Параметри списку та експорту: `q` (пошук, ≤ 200 символів), `status` = `sent` або `failed`, `page` ≥ 1, `pageSize` 1…100 (типово 10; експорт ігнорує пагінацію й віддає до 10 000 рядків). Некоректні значення параметрів **не** ламають запит — вони замінюються типовими. Кожен елемент `items`/`messages` — об'єкт `message`: `id`, `campaignId`, `recipient`, `recipientDomain`, `subject`, `body`, `status`, `error`, `providerId`, `latencyMs`, `createdAt`.

**`POST /api/messages`**

- Тіло: `{ "to": string або string[], "subject": string, "body": string }`.
- Заголовки: `Content-Type: application/json` (обов'язково, інакше `415`). Браузери додають `Origin` — він має збігатися з `X-Forwarded-Host`/`Host`, інакше `403`. Запити без `Origin` (curl, CI, скрипти) дозволені: в них немає сторонніх cookie, якими можна зловжити.
- Результат: один `campaignId` (UUID) на запит, один рядок журналу на кожного отримувача, атомарний запис у транзакції.
- Обмеження валідації: тема ≤ 200 символів, текст ≤ 5000, отримувачів ≤ `MAX_RECIPIENTS` (типово 20), адреса ≤ 254 символи, сире поле отримувачів ≤ 4000 символів; керуючі символи вирізаються, переходи рядків у темі схлопуються в пробіл.

```bash
# 1. Створити розсилку: два отримувачі, один імітує bounce
curl -s -X POST http://localhost:3000/api/messages \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3000" \
  -d '{"to":["anna@example.com","fail.demo@bounce.example"],"subject":"Привіт","body":"Текст листа"}'
# → 201 {"campaignId":"…","messages":[…],"total":2,"sent":1,"failed":1,"durationMs":1.84}

# 2. Список із пошуком і фільтром
curl -s "http://localhost:3000/api/messages?q=привіт&status=sent&page=1&pageSize=10"

# 3. Експорт у файл (ім'я бере з Content-Disposition)
curl -s -OJ "http://localhost:3000/api/messages/export.csv?status=failed"
```

| Код | `error` | Коли |
|---|---|---|
| `400` | `validation_failed` (+ `fields`) | невалідні отримувачі, тема чи текст |
| `400` | `invalid_json` | тіло не є коректним JSON |
| `401` | `unauthorized` | увімкнено Basic Auth, а дійсних credentials/cookie немає |
| `403` | `forbidden` | `Origin` не збігається з хостом запиту |
| `413` | `payload_too_large` | `Content-Length` або фактичне тіло перевищує 64 КБ |
| `415` | `unsupported_media_type` | `Content-Type` не `application/json` |
| `429` | `rate_limited` (+ заголовок `Retry-After`) | перевищено ліміт мутувальних запитів з IP |
| `500` | `internal_error` | неочікувана помилка (у логах `api.send_failed`) |
| `500` | `misconfigured` | Basic Auth увімкнено наполовину або `APP_SECRET` коротший за 16 символів |

<a id="simulation"></a>
## Як працює імітація

Правила визначені в `src/lib/simulation.ts` і не виконують жодного мережевого запиту.

| Адреса отримувача | Результат |
|---|---|
| Домен входить до `BOUNCE_DOMAINS`: `bounce.example`, `example.invalid` | `failed` — «550 Mailbox unavailable (simulated bounce)» |
| Локальна частина починається на `fail.` або `bounce+` (наприклад, `fail.john@any-domain.com`) | `failed` — та сама причина |
| Будь-яка інша валідна адреса | `sent` |

- **`sent`**: `provider_id` = `<uuid4@mailer-sim.local>` (вигаданий `Message-ID`), `latency_ms` = випадкове ціле число 35…219.
- **`failed`**: `provider_id` = `null`, `error` = `550 Mailbox unavailable (simulated bounce)`, `latency_ms` = 5…39.
- Затримка лише **фіксється** (у журналі та гістограмі `mailer_simulation_latency_ms`) — запит не «спить», API відповідає відразу.
- **Кампанія.** Одна відправка форми або один `POST` = один `campaign_id` (UUID), який об'єднує всі її рядки; усі рядки мають однаковий `created_at`.
- **Транзакція.** `BEGIN` → `INSERT` для кожного отримувача → `COMMIT`. Якщо хоч один запис не вдається — `ROLLBACK`, подія `campaign.failed`, помилку проброшено далі (Server Action повертає загальне повідомлення про помилку, API — `500`).
- Спробувати bounce в UI: кнопка «Заповнити прикладом» або будь-яка адреса виду `fail.…@…`.
- Перевірка e-mail — прагматичний regex (стандартний патерн zod), а не повна граматика RFC 5322: IDN-домени (кириличні) не підтримуються.

<a id="logging"></a>
## Логування

Логер — `pino` (`src/lib/logger.ts`): один JSON-рядок на подію зі стабільним полем `event`, тому події легко фільтрувати в будь-якому переглядачі без парсингу вільного тексту.

**Приклад рядка**

```json
{"level":30,"time":"2026-12-10T19:13:37.425Z","service":"mailer","version":"1.0.0","event":"message.simulated","messageId":"387c36c1-…","campaignId":"5f99b9a1-…","recipient":"fail.x@bounce.example","status":"failed","latencyMs":32,"providerId":null,"error":"550 Mailbox unavailable (simulated bounce)","msg":"letter simulated as bounced"}
```

Поля: `level` (число: 30 = info, 40 = warn, 50 = error, 20 = debug), `time` (ISO-8601), `service: "mailer"`, `version` (лише коли процес запущено через npm — береться з `npm_package_version`), `event`, атрибути події, `msg` (людячий опис англійською).

**Події**

| Подія | Рівень | Де логується | Коли | Ключові поля |
|---|---|---|---|---|
| `app.started` | info | `src/lib/node-hooks.ts` ← `src/instrumentation.ts` | старт процесу | `version`, `node`, `env` |
| `message.simulated` | info | `src/lib/mailer/service.ts` | кожен отримувач кампанії | `messageId`, `campaignId`, `recipient`, `status`, `latencyMs`, `providerId`, `error` |
| `campaign.simulated` | info | `src/lib/mailer/service.ts` | кампанію записано в журнал | `campaignId`, `recipients`, `sent`, `failed`, `durationMs` |
| `send.rejected` | warn | `src/lib/mailer/service.ts` | валідацію не пройдено | `fields`, `reasons` |
| `campaign.failed` | error | `src/lib/mailer/service.ts` | `INSERT` не вдалося, виконано `ROLLBACK` | `campaignId`, `err` |
| `http.request` | debug | `src/lib/http.ts` (`instrument`) | кожен виклик route handler `/api/*` | `requestId`, `method`, `route`, `status`, `durationMs` |
| `http.error` | error | `src/lib/http.ts` | route handler викинув виняток | `requestId`, `method`, `route`, `err` |
| `action.send_failed` | error | `src/app/actions/compose.ts` | не-валідаційна помилка в Server Action | `err` |
| `api.send_failed` | error | `src/app/api/messages/route.ts` | не-валідаційна помилка `POST /api/messages` | `err` |
| `request.unhandled_error` | error | `src/instrumentation.ts` (`onRequestError`) | необроблена помилка сторінки, route handler чи Server Action | `method`, `url`, `routeKind`, `routePath`, `err` |
| `health.db_error` | error | `src/app/api/health/route.ts` | `SELECT 1` не виконався | `err` |
| `auth.rejected` | warn | `src/proxy.ts` (через `console`) | немає дійсних credentials і cookie → `401` | `path`, `ip` |
| `auth.misconfigured` | error | `src/proxy.ts` | Basic Auth задано наполовину або `APP_SECRET` < 16 символів → `500` | `path` |
| `rate_limited` | warn | `src/proxy.ts` | перевищено ліміт → `429` | `path`, `ip`, `retryAfter` |

Події proxy пишуться як JSON через `console` (у Edge runtime бібліотека pino недоступна) і містять `level` словом (`"warn"`, `"error"`); до файлу `LOG_FILE` вони не потрапляють, лише в stdout.

**Куди пишуться логи**

- **stdout** — завжди; у Docker це `docker logs` / `docker compose logs` (драйвер `json-file` з ротацією 10 МБ × 5 файлів налаштований у `docker-compose.yml`).
- **`LOG_FILE`** (якщо непорожній) — `rotating-file-stream`: ротація за розміром 10 МБ і щодобово, стиснення gzip, зберігається до 7 файлів. У каталозі лежать поточний `mailer.log`, архіви виду `YYYYMMDD-HHMM-N-mailer.log.gz` і службовий індекс `mailer.log.txt` (з'являється після першої ротації). У контейнері це том `mailer-logs` (`/app/logs`).

**Redaction.** Автоматично замінюються на `[redacted]`: `req.headers.authorization`, `req.headers.cookie`, `headers.authorization`, `headers.cookie`, `password`, `secret`.

**Як переглянути**

```bash
docker logs -f mailer                                  # або docker compose logs -f mailer
docker logs mailer 2>&1 | npx pino-pretty               # людячий формат (потребує Node.js на хості)
docker exec mailer ls -la /app/logs                    # файл логів у томі
```

Деталі ротації, утримання й приклади фільтрів — в [docs/monitoring.md](docs/monitoring.md).

<a id="monitoring"></a>
## Моніторинг

- **Health.** `GET /api/health` повертає `200`, якщо процес і SQLite працюють, і `503` (`status: "degraded"`), якщо БД недоступна. Його використовують HEALTHCHECK контейнера, CI та індикатор у шапці (опитування кожні 30 с).
- **Метрики.** `GET /api/metrics` — формат Prometheus (тип вмісту `text/plain; version=0.0.4`):

| Метрика | Тип | Мітки | Що показує |
|---|---|---|---|
| `mailer_messages_total` | counter | `status` | скільки листів імітовано з моменту старту процесу |
| `mailer_messages_in_db` | gauge | `status` | скільки записів зараз у журналі SQLite |
| `mailer_last_sent_timestamp_seconds` | gauge | — | Unix-час останньої імітації (0 — ще не було) |
| `mailer_uptime_seconds` | gauge | — | час роботи процесу |
| `mailer_simulation_latency_ms` | histogram | — | затримка «доставки» (бакети 10…400 мс) |
| `mailer_http_requests_total` | counter | `method`, `route`, `status` | запити до route handlers `/api/*` |
| `mailer_http_request_duration_seconds` | histogram | `method`, `route` | тривалість route handlers |
| `mailer_process_*` | — | — | стандартні process-метрики prom-client (CPU, RSS, heap, event loop lag, GC); набір залежить від платформи |

**Prometheus + Grafana за три команди**

```bash
docker compose up -d --build                                        # спершу застосунок
docker compose -f monitoring/docker-compose.monitoring.yml up -d    # потім моніторинг
# Prometheus: http://localhost:9090/targets   — target "mailer" має бути UP
# Grafana:    http://localhost:3001            — admin / admin, змініть пароль одразу
```

Пароль Grafana задається змінною `GRAFANA_ADMIN_PASSWORD` (діє лише при першому старті з порожнім томом). Якщо на застосунку увімкнено Basic Auth, розкоментуйте блок `basic_auth` у `monitoring/prometheus/prometheus.yml`. Повний опис, приклади PromQL і alert rules — в [docs/monitoring.md](docs/monitoring.md).

<a id="security"></a>
## Безпека

1. **Security headers** (`src/proxy.ts`, `next.config.ts`): `Content-Security-Policy`, `X-Frame-Options: DENY` (+ `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `X-Robots-Tag: noindex, nofollow`, `Strict-Transport-Security` у production; заголовок `X-Powered-By` вимкнено.
2. **Необов'язкова HTTP Basic-автентифікація всього застосунку** (`src/proxy.ts`, `src/lib/security.ts`): перший запит з `Authorization: Basic …` перевіряється із порівнянням за сталий час; далі видається **підписаний HMAC-SHA-256 cookie** `mailer_session` (12 годин, `httpOnly`, `sameSite=lax`, `Secure` у production). `/api/health` лишається відкритим для проб. Неповне налаштування → `500 misconfigured` і подія `auth.misconfigured`.
3. **Rate limit** (`src/proxy.ts`, `src/lib/rate-limit.ts`): ковзне вікно 60 с для `POST`/`PUT`/`PATCH`/`DELETE`, окремо для кожної IP-адреси й методу; типово 30/хв. Заголовки `X-RateLimit-Limit`, `X-RateLimit-Remaining`; при перевищенні — `429` і `Retry-After`. Сховище в пам'яті процесу (скидається при перезапуску).
4. **CSRF-захист JSON API** (`src/lib/http.ts`): обов'язковий `Content-Type: application/json` (інакше `415`) — звичайна HTML-форма з чужого сайту не здатна надіслати такий запит; перевірка `Origin` проти `X-Forwarded-Host`/`Host` (інакше `403`). Для Server Actions ту саму перевірку `Origin`/`Host` робить Next.js.
5. **Валідація і санітизація вводу** (`src/lib/validation.ts`, `email.ts`, `limits.ts`, `query.ts`, `env.ts`): ліміти довжини, кількість отримувачів, формат e-mail, вирізання керуючих символів, схлопування переходів рядків у темі (захист від header injection); zod — для конфігурації та query-параметрів.
6. **Ліміт тіла запиту** (`src/lib/http.ts`): 64 КБ → `413`; некоректний JSON → `400`.
7. **SQL-ін'єкції** (`src/lib/messages.ts`, `db.ts`): лише підготовані запити з параметрами; пошук — `instr(search_text, ?)` по попередньо нижньому регістру колонці, без `LIKE`-масок і без конкатенації SQL.
8. **XSS**: React екранує текст, `dangerouslySetInnerHTML` не використовується; тіло листа виводиться як текст у `<pre>`; CSP без `'unsafe-eval'` у production; `connect-src 'self'`, `object-src 'none'`.
9. **CSV-ін'єкції** (`src/lib/csv.ts`): клітинки, що починаються на `=`, `+`, `-`, `@`, таб чи CR, отримують префікс-апостроф.
10. **Захист секретів**: усе через змінні середовища; `.env` ігнорується git і не потрапляє в образ; redaction у логах; у CI передається тестове значення `APP_SECRET=ci-only-secret-…` (не credential), а справжні секрети в репозиторії відсутні.
11. **Hardening контейнера** (`Dockerfile`, `docker-compose.yml`): non-root `mailer` (1001), `read_only: true` + tmpfs, `cap_drop: ALL`, `no-new-privileges`, мінімальний образ без toolchain, HEALTHCHECK.
12. **Кешування й індексація**: `Cache-Control: no-store` для всіх JSON/CSV, `dynamic = "force-dynamic"`, `robots: noindex`.

**Аналіз потенційних вразливостей**

| Загроза | Захист | Де реалізовано |
|---|---|---|
| CSRF (створення розсилки з чужого сайту) | JSON-only + перевірка `Origin`; `SameSite=Lax` cookie; вбудована перевірка Server Actions | `src/lib/http.ts`, `src/proxy.ts` |
| Brute force / спам розсилками | rate limit за IP для мутувальних методів | `src/proxy.ts`, `src/lib/rate-limit.ts` |
| Несанкціонований доступ | Basic Auth + підписаний cookie з терміном дії | `src/proxy.ts`, `src/lib/security.ts` |
| Підробка cookie / timing-атака на пароль | HMAC-SHA-256 із `APP_SECRET`, перевірка підпису за сталий час, `httpOnly`/`Secure` | `src/lib/security.ts` |
| Витік credentials у логи | redaction `authorization`, `cookie`, `password`, `secret` | `src/lib/logger.ts` |
| Header injection через тему листа | схлопування переходів рядків, вирізання керуючих символів | `src/lib/validation.ts` |
| XSS через вміст листа | екранування React, відсутність сирого HTML, CSP | `src/components/**`, `src/proxy.ts` |
| SQL-ін'єкція | підготовані запити, `instr()` замість `LIKE` з масками | `src/lib/messages.ts`, `src/lib/db.ts` |
| CSV/formula-ін'єкція | нейтралізація формул | `src/lib/csv.ts` |
| Clickjacking | `X-Frame-Options: DENY` + `frame-ancestors 'none'` | `src/proxy.ts` |
| MIME-sniffing | `X-Content-Type-Options: nosniff` | `src/proxy.ts` |
| DoS через велике тіло / великий експорт | ліміт 64 КБ; експорт до 10 000 рядків | `src/lib/http.ts`, `src/lib/messages.ts` |
| Підвищення привілеїв у контейнері | non-root, read-only FS, `cap_drop: ALL`, `no-new-privileges` | `Dockerfile`, `docker-compose.yml` |
| MITM / downgrade | HSTS (production), `upgrade-insecure-requests`, `Secure`-cookie | `src/proxy.ts` |
| Витік секретів у git чи образ | `.gitignore`, `.dockerignore`, конфігурація лише через середовище | `.gitignore`, `.dockerignore`, `src/lib/env.ts` |
| Перебір id листів | UUID v4 непередбачувані; у журналі немає даних користувачів — лише демо-листи | `src/lib/mailer/service.ts` |

**Відомий компроміс.** CSP містить `'unsafe-inline'` у `script-src` і `style-src`. Він потрібен, бо Next.js вбудовує інлайн-скрипти з RSC-payload і bootstrap-даними, а React/next-themes задають інлайн-стилі (атрибут `style`). Це послаблює захист від XSS порівняно зі strict-CSP, але основний вектор — відображення введеного тексту — закритий екрануванням React, а `'unsafe-eval'` у production вимкнено. **Майбутнє покращення** — nonce-based CSP: генерувати nonce в proxy, передавати його через заголовок запиту `x-nonce` (Next.js сам додасть його до своїх скриптів) і замінити `'unsafe-inline'` на `'nonce-…' 'strict-dynamic'`.

<a id="testing"></a>
## Тестування

**Vitest — 80 тестів у 9 файлах** (`npm test`; тести з базою даних отримують тимчасовий SQLite-файл, усі — чисте середовище)

| Файл | Тестів | Що покриває |
|---|---|---|
| `tests/validation.test.ts` | 24 | розбиття й дедуплікація отримувачів, перевірка e-mail, санітизація, `validateCompose` (усі правила, `MAX_RECIPIENTS`), `ValidationError` |
| `tests/simulation.test.ts` | 13 | `isBounceAddress` (домени й префікси), `simulateDelivery` (формат `Message-ID`, межі затримки 35…220 / 5…40, причина 550) |
| `tests/messages.test.ts` | 9 | репозиторій: схема, запис/читання, стабільна пагінація з обмеженнями, фільтр і пошук (кирилиця, `%` не є маскою), експорт із лімітом, групування кампанії, статистика; міграція `001_search_text` із заповненням |
| `tests/service.test.ts` | 5 | `sendMessages`: рядок на отримувача в одній кампанії, нормалізація й дедуплікація, санітизація, `ValidationError` без записів, відкат усієї кампанії при помилці |
| `tests/security.test.ts` | 5 | парсинг і перевірка Basic Auth, порівняння за сталий час, круговий обіг підписаного cookie, відхилення прострочених/підроблених значень |
| `tests/rate-limit.test.ts` | 3 | ліміт у вікні, ковзання вікна, незалежні ключі |
| `tests/csv-query.test.ts` | 5 | quoting за RFC 4180 і CRLF, нейтралізація формул, колонки CSV, толерантний парсинг query, побудова query-string |
| `tests/api.test.ts` | 10 | route handlers: `POST` → 201/400/415/403/413, список із фільтрами, деталі й 404, health, stats, метрики, CSV із BOM |
| `tests/proxy.test.ts` | 5 | `src/proxy.ts`: security headers на pass-through, заголовки `X-RateLimit-*` на мутувальних запитах, справжній `429` без маркера pass-through, незалежність IP і GET-запитів; Basic Auth — `401` із challenge, сесійний cookie, відкритий `/api/health`, `500 misconfigured` за неповного налаштування |

**Smoke-тест** — `node scripts/smoke.mjs [baseUrl]` проти запущеного екземпляра (без фреймворку, 17 перевірок): health, рендер трьох сторінок з security headers, створення кампанії з bounce, заголовки rate limit, пошук, деталі, сторінка листа, CSV, метрики, негативні шляхи (400, 403, 404). Кожен запуск додає до журналу два рядки з темою `Smoke <мітка часу>`. За увімкненого Basic Auth: `BASIC_AUTH=user:pass node scripts/smoke.mjs`.

**Що перевіряє CI** — див. [наступний розділ](#cicd).

**Навантажувальне тестування (рецепт, не входить до репозиторію).** Готових результатів навантаження в репозиторії немає — перед захистом виконайте тест і зафіксуйте цифри. Орієнтир для `k6`:

```js
// load-test.js
import http from "k6/http";
import { check } from "k6";

export const options = { vus: 20, duration: "30s" };
const base = __ENV.BASE_URL ?? "http://localhost:3000";

export default function () {
  for (const path of ["/api/health", "/api/messages?pageSize=10", "/api/stats"]) {
    const res = http.get(base + path, { headers: { Origin: base } });
    check(res, { [`${path} → 200`]: (r) => r.status === 200 });
  }
}
```

```bash
k6 run -e BASE_URL=http://localhost:3000 load-test.js
```

GET-ендпоінти не підпадають під rate limit (він лише для мутувальних методів). Навантаження `POST /api/messages` швидко дасть `429` — це очікувана робота захисту; для такого тесту тимчасово збільште `RATE_LIMIT_PER_MINUTE` і стежте за `mailer_http_request_duration_seconds` та `mailer_process_*` у Grafana.

<a id="cicd"></a>
## CI/CD і процес розгортання

Воркфлоу [`.github/workflows/ci.yml`](.github/workflows/ci.yml) запускається на push у `main`, push тегів `v*`, pull request і вручну.

**Job `quality`** (ubuntu-latest, Node 24)

1. `npm ci` — точне відтворення залежностей за `package-lock.json`.
2. `npm run lint` → `npm run typecheck` → `npm test` (80 тестів).
3. `npm run build`.
4. `npm run start:standalone` у фоні → очікування `/api/health` (до 30 с) → `node scripts/smoke.mjs`.

**Job `docker`** (потребує успіху `quality`)

1. `docker build -t mailer:<sha>`.
2. `docker run` із прапорцями hardening: `--read-only --tmpfs /tmp --tmpfs /app/.next/cache --security-opt no-new-privileges --cap-drop ALL` і тестовим `APP_SECRET`.
3. Smoke-тест проти контейнера; друк статусу здоров'я й логів (`if: always()`).
4. Лише для push (гілка `main` чи тег `v*`): login у GHCR через `GITHUB_TOKEN` і публікація `ghcr.io/yuriikot2010/mailer:<ref_name>` та `:latest` (кеш шарів — у GitHub Actions Cache).

**Що робить розгортання відтворюваним**

| Механізм | Де |
|---|---|
| Lockfile і `npm ci` (однакові залежності локально, у CI та в образі) | `package-lock.json`, `Dockerfile`, `ci.yml` |
| Multi-stage build із зафіксованим major-тегом базового образу (`node:24-alpine`) і `output: "standalone"` | `Dockerfile`, `next.config.ts` |
| Один і той самий артефакт перевіряється двічі: smoke на standalone-сервері й smoke у hardened-контейнері | `.github/workflows/ci.yml` |
| HEALTHCHECK у образі + `restart: unless-stopped` у compose | `Dockerfile`, `docker-compose.yml` |
| Конфігурація лише через змінні середовища — один образ підходить для laptop, CI й сервера | `.env.example`, `docker-compose.yml`, `src/lib/env.ts` |
| Публікація образу в GHCR: на сервер достатньо `docker compose pull` | `.github/workflows/ci.yml` |

Сценарій розгортання на сервері, резервне копіювання, оновлення й відкат — в [docs/deployment.md](docs/deployment.md).

<a id="practice"></a>
## Відповідність вимогам практики

**Етапи §3.1 «Індивідуальні завдання»**

| Етап | Де реалізовано | Артефакти |
|---|---|---|
| Аналіз програмної системи | Аналіз оригінального Flask-застосунку, вибір стека та шаруватої архітектури, модель даних `messages` | README: «Що це», «Архітектура»; `src/lib/db.ts` |
| Налаштування середовища виконання | Node 24, змінні середовища з zod-валідацією, `.env.example`, ізоляція секретів і локальних даних від git та образу | `.env.example`, `src/lib/env.ts`, `package.json` (`engines`), `.gitignore`, `.dockerignore` |
| Реалізація процесу розгортання (відтворюваність, pipeline) | Lockfile + `npm ci`, multi-stage `Dockerfile`, `output: "standalone"`, compose із hardening, CI → GHCR | `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`, `docs/deployment.md` |
| Моніторинг та логування | pino JSON + ротація; `/api/health`; `/api/metrics` (Prometheus); стек Prometheus + Grafana з provisioning | `src/lib/logger.ts`, `src/lib/metrics.ts`, `src/app/api/health/route.ts`, `src/app/api/metrics/route.ts`, `monitoring/`, `docs/monitoring.md` |
| Безпека | Security headers, Basic Auth + HMAC-cookie, rate limit, CSRF-захист, валідація вводу, redaction, hardening контейнера | `src/proxy.ts`, `src/lib/security.ts`, `src/lib/http.ts`, `src/lib/validation.ts`, `src/lib/logger.ts`, `docker-compose.yml` |
| Тестування в умовах експлуатації | 80 тестів Vitest; smoke-тест проти запущеного екземпляра (standalone і контейнер) у CI; health check; рецепт навантажувального тесту | `tests/`, `scripts/smoke.mjs`, `.github/workflows/ci.yml`, README: «Тестування» |
| Документування | README, runbook розгортання, моніторинг і супровід, дизайн-система | `README.md`, `docs/deployment.md`, `docs/monitoring.md`, `design-system/mailer/` |

**Мінімальні вимоги та рівень «поглиблений»**

| Вимога | Рівень | Доказ |
|---|---|---|
| Контейнеризація (Docker) або обґрунтована альтернатива | поглиблений | multi-stage `Dockerfile` (non-root, HEALTHCHECK), `docker-compose.yml` з `read_only`, `cap_drop: ALL`, `no-new-privileges` |
| Відтворюваний процес розгортання | поглиблений (часткова автоматизація) | CI: lint → typecheck → test → build → smoke → образ → GHCR; `package-lock.json` + `npm ci`; `docs/deployment.md` |
| Логування роботи системи | поглиблений | pino JSON, 14 подій, ротація 10 МБ × 7, redaction, `docs/monitoring.md` |
| Щонайменше один механізм безпеки | поглиблений | Basic Auth + підписаний cookie, rate limit, security headers, CSRF-захист, hardening контейнера (12 механізмів, див. «Безпека») |
| Базовий моніторинг ресурсів і доступності | поглиблений | `/api/health`, `/api/metrics` (process CPU/memory/event loop), Grafana-дашборд `mailer-overview` |
| Змінні середовища та базові практики безпеки | поглиблений | `.env.example`, zod-валідація, секрети поза git і образом |
| Документація, достатня для відтворення | виконано | цей README + `docs/` |
| Очікувані результати: програмний код; конфігураційні файли середовища; інструкція запуску та розгортання; опис архітектури рішення; демонстрація результатів | виконано | репозиторій; `.env.example`, `docker-compose.yml`, `monitoring/`; README + `docs/deployment.md`; README: «Архітектура»; скріншоти в `docs/screenshots/` і можливість запустити демо локально |

**Що варто зробити перед захистом:** виконати й зафіксувати результати навантажувального тесту (рецепт вище), за бажанням підключити alert rules з [docs/monitoring.md](docs/monitoring.md); якщо UI зміниться — оновити скріншоти в `docs/screenshots/`.

<a id="roadmap"></a>
## Можливі покращення

- **Nonce-based CSP** замість `'unsafe-inline'` (див. «Безпека»).
- **Закріплення базового образу за digest** і дії GitHub Actions за SHA замість major-тегів; `npm audit`/CodeQL/Dependabot у CI.
- **Alertmanager і blackbox exporter** у стеку моніторингу — сповіщення (Telegram, e-mail) замість перегляду `/alerts`.
- **Зовнішнє сховище rate limit** (Redis) для кількох реплік і збереження лімітів між перезапусками; обмеження на користувача, а не лише на IP.
- **Справжній SMTP-провайдер** за тим самим контрактом `simulateDelivery()` (адаптер + вибір через змінну середовища).
- **Ролева модель** замість єдиного Basic Auth; OAuth/OIDC для навчального стенда.
- **Результати навантажувальних тестів** у репозиторії (скрипт `k6` + звіт); інтеграційний тест auth/rate limit через справжній `next start` (unit-тести `src/proxy.ts` уже є в `tests/proxy.test.ts`).
- **Graceful shutdown**: обробка `SIGTERM`/`SIGINT` у застосунку (закриття SQLite-з'єднання перед виходом); зараз `scripts/start-standalone.mjs` лише передає сигнали дочірньому процесу.
- **Дрібні правки UX/a11y:** більші touch-цілі для компактних контролів (24–32 px), згадка префікса `bounce+` в UI-правилах, підтримка IDN-доменів у перевірці e-mail, `version` у базових полях лога з `APP_VERSION`, коли процес запущено не через npm.
- **OpenTelemetry** (трейси) і єдиний ідентифікатор запиту в access-логах proxy та route handlers.

<a id="license"></a>
## Ліцензія та подяки

- Проєкт розповсюджується за ліцензією **MIT** — повний текст у файлі [LICENSE](LICENSE).
- Вихідний Flask-застосунок і сама ідея завдання — **[Oleksandrowicz/mailer](https://github.com/Oleksandrowicz/mailer)**; дякуємо авторові за відправну точку.
- Використані відкриті бібліотеки: [Next.js](https://nextjs.org/), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/), [zod](https://zod.dev/), [pino](https://getpino.io/), [prom-client](https://github.com/siimon/prom-client), [Vitest](https://vitest.dev/), [lucide](https://lucide.dev/), [next-themes](https://github.com/pacocoursey/next-themes), [Inter](https://rsms.me/inter/), [rotating-file-stream](https://github.com/iccicci/rotating-file-stream), [Prometheus](https://prometheus.io/), [Grafana](https://grafana.com/).
