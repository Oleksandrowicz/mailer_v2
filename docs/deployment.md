# Розгортання Mailer — runbook

> **Мета runbook:** за фіксовану послідовність кроків отримати працюючий екземпляр Mailer, у якого `GET /api/health` відповідає `200`, а `node scripts/smoke.mjs` проходить усі перевірки — і зробити це відтворювано на ноутбуці, у CI та на сервері.

| Сценарій | Коли використовувати | Розділ |
|---|---|---|
| Локальна розробка | розробка, демонстрація «з ноутбука» | [2](#dev) |
| Локальний production (`next start` або standalone) | швидка перевірка production-режиму, demo без Docker | [3](#local-prod) |
| Docker на одному хості | основний спосіб розгортання (ноутбук, VPS) | [4](#docker) |
| CI → GHCR → сервер | команда/навчальний pipeline, відтворювані релізи | [5](#cicd) |
| VPS з HTTPS | публічний доступ за доменом | [6](#vps) |

Усі шляхи в командах — відносні до кореня репозиторію (`mailer/`). Команди для Bash (Linux/macOS/Git Bash).

<a id="prereq"></a>
## 1. Попередні умови

| Інструмент | Версія | Перевірка |
|---|---|---|
| Node.js | ≥ 22.13 (перевірено на 24.18) — `node:sqlite` без прапорця | `node --version` |
| npm | входить до Node.js | `npm --version` |
| Docker Engine + Compose v2 | Docker 24+ або Docker Desktop | `docker version`, `docker compose version` |
| Git | актуальний | `git --version` |
| (необов'язково) `sqlite3` CLI | будь-яка актуальна | `sqlite3 --version` — для гарячего резервного копіювання |
| (необов'язково) `k6` | — | для навантажувального тесту |

Один і той самий артефакт проходить однаковий шлях: `package-lock.json` + `npm ci` → `next build` → standalone-сервер. Образ Docker і CI роблять те саме, тому «у мене працює» і «на сервері працює» — це одна й та сама збірка.

<a id="dev"></a>
## 2. Середовище розробки

```bash
git clone https://github.com/yuriikot2010/mailer.git
cd mailer
npm ci                       # точно ті самі версії, що й у package-lock.json
cp .env.example .env         # типові значення підходять для розробки
npm run dev                  # http://localhost:3000
```

| Що | Де |
|---|---|
| SQLite-журнал | `data/mailer.db` (+ `mailer.db-wal`, `mailer.db-shm` — нормальні файли WAL-режиму) |
| Файл логів | `logs/mailer.log` |
| `.env` | читається `next dev`/`next start` автоматично |

Демо-дані: `npm run seed:db` (120 листів за 14 днів прямо в SQLite-файл) або кнопка «Заповнити прикладом» у формі. `data/` і `logs/` ігноруються git.

Перевірка якості перед комітом:

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

<a id="local-prod"></a>
## 3. Локальний production

### 3.1. `next start`

```bash
npm ci
cp .env.example .env         # за потреби: LOG_FILE, APP_SECRET, BASIC_AUTH_*
npm run build
npm start                    # http://localhost:3000
```

`next start` читає `.env`; `NODE_ENV=production` виставляє сам. Це найпростіший спосіб переконатися, що production-збірка працює, але він тримає повний `node_modules` і не такий мінімальний, як образ.

### 3.2. Standalone-сервер (як в образі)

`next.config.ts` містить `output: "standalone"`, тому після `npm run build` у `.next/standalone/` лежить самодостатній сервер (`server.js` + лише потрібні production-залежності). Статичні файли Next до нього не копіює — це роблять `Dockerfile` і скрипт `scripts/start-standalone.mjs`.

```bash
npm ci
npm run build
npm run start:standalone     # копіює .next/static і public/ у .next/standalone і запускає node server.js
```

Те саме вручну (те, що робить скрипт):

```bash
mkdir -p .next/standalone/.next/static
cp -r .next/static/. .next/standalone/.next/static/
# каталогу public/ у проєкті немає; якщо він з'явиться — скопіюйте й його
PORT=3000 HOSTNAME=127.0.0.1 \
DATABASE_PATH="$PWD/data/mailer.db" LOG_FILE="$PWD/logs/mailer.log" \
node .next/standalone/server.js
```

**Важливо про змінні середовища.** Standalone-сервер **не читає `.env`** — змінні мають прийти з середовища процесу (у скрипта є типові значення лише для `PORT`, `HOSTNAME`, `DATABASE_PATH`, `LOG_FILE`):

```bash
set -a; . ./.env; set +a       # експортувати всі змінні з .env у поточну оболонку
npm run start:standalone
```

### 3.3. Як сервіс (systemd)

Приклад для Linux-сервера без Docker. Файли застосунку — в `/opt/mailer`, дані — в `/var/lib/mailer`, логи — в `/var/log/mailer`.

```ini
# /etc/systemd/system/mailer.service
[Unit]
Description=Mailer — модуль розсилки e-mail (імітація)
After=network.target

[Service]
Type=simple
User=mailer
Group=mailer
WorkingDirectory=/opt/mailer/.next/standalone
Environment=NODE_ENV=production
Environment=HOSTNAME=127.0.0.1
Environment=PORT=3000
Environment=DATABASE_PATH=/var/lib/mailer/mailer.db
Environment=LOG_FILE=/var/log/mailer/mailer.log
EnvironmentFile=-/etc/mailer/mailer.env
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=3

# hardening — аналог прапорців Docker
NoNewPrivileges=true
ProtectSystem=strict
PrivateTmp=true
ReadWritePaths=/var/lib/mailer /var/log/mailer /opt/mailer/.next/standalone/.next/cache

[Install]
WantedBy=multi-user.target
```

```text
# /etc/mailer/mailer.env — решта конфігурації (KEY=value, без лапок і export)
LOG_LEVEL=info
RATE_LIMIT_PER_MINUTE=30
MAX_RECIPIENTS=20
APP_TIMEZONE=Europe/Kyiv
APP_SECRET=<openssl rand -hex 32>
# BASIC_AUTH_USER=
# BASIC_AUTH_PASSWORD=
```

```bash
sudo useradd --system --home-dir /opt/mailer --shell /usr/sbin/nologin mailer
sudo mkdir -p /var/lib/mailer /var/log/mailer /etc/mailer
sudo cp /шлях/до/mailer.service /etc/systemd/system/mailer.service
sudo cp /шлях/до/mailer.env /etc/mailer/mailer.env && sudo chmod 600 /etc/mailer/mailer.env
# розгорнути збірку в /opt/mailer (після npm ci && npm run build і копіювання static — див. 3.2)
sudo mkdir -p /opt/mailer/.next/standalone/.next/cache   # каталог має існувати до старту (ReadWritePaths)
sudo chown -R mailer:mailer /opt/mailer /var/lib/mailer /var/log/mailer
sudo systemctl daemon-reload
sudo systemctl enable --now mailer
systemctl status mailer
journalctl -u mailer -f          # JSON-логи з stdout
curl -s http://127.0.0.1:3000/api/health
```

Шлях до `node` уточніть командою `command -v node`. `ReadWritePaths` робить записуваними лише каталоги даних, логів і кеша — решта файлової системи для процесу доступна лише для читання; усі шляхи з `ReadWritePaths` мають існувати до старту, інакше systemd не запустить сервіс.

<a id="docker"></a>
## 4. Docker на одному хості

### 4.1. Образ

`Dockerfile` — три стадії: `deps` (`npm ci`), `builder` (`next build`), `runner` (`node:24-alpine` з користувачем `mailer`, uid 1001). У фінальний образ потрапляють лише `.next/standalone`, `.next/static` і метадані; `.env`, `data/`, `logs/`, `tests/`, `scripts/`, `monitoring/`, `docs/` виключені `.dockerignore`. HEALTHCHECK опитує `/api/health` кожні 30 с.

```bash
docker build -t mailer:1.0.0 .
```

### 4.2. Запуск вручну

```bash
docker run -d --name mailer -p 3000:3000 \
  --read-only --tmpfs /tmp --tmpfs /app/.next/cache \
  --security-opt no-new-privileges --cap-drop ALL \
  -v mailer-data:/data -v mailer-logs:/app/logs \
  mailer:1.0.0

docker inspect --format '{{.State.Health.Status}}' mailer   # starting → healthy
curl -s http://localhost:3000/api/health
docker logs mailer
```

| Прапорець | Навіщо |
|---|---|
| `--read-only` | коренева файлова система — лише для читання; пишуть лише тома й tmpfs |
| `--tmpfs /tmp`, `--tmpfs /app/.next/cache` | тимчасові файли й кеш Next у пам'яті |
| `--security-opt no-new-privileges` | процес не може підвищити привілеї (setuid тощо) |
| `--cap-drop ALL` | порожній набір Linux-capabilities |
| `-v mailer-data:/data`, `-v mailer-logs:/app/logs` | SQLite-журнал і файл логів поза контейнером |

Конфігурація — через `-e`: `APP_SECRET`, `BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD`, `LOG_LEVEL`, `RATE_LIMIT_PER_MINUTE`, `MAX_RECIPIENTS`, `APP_TIMEZONE`.

### 4.3. Docker Compose (рекомендовано)

`docker-compose.yml` уже містить усі прапорці hardening, томи й ротацію stdout-логів драйвера `json-file` (10 МБ × 5 файлів).

```bash
cp .env.example .env
# у .env обов'язково задайте APP_SECRET (compose зупиниться з помилкою, якщо він порожній):
#   APP_SECRET=<openssl rand -hex 32>
# за бажанням: BASIC_AUTH_USER / BASIC_AUTH_PASSWORD (обидва разом)
docker compose config                  # показати фінальну конфігурацію з підставленими змінними
docker compose up -d --build
docker compose ps                      # чекати (healthy)
node scripts/smoke.mjs                 # 13 перевірок проти http://localhost:3000
docker compose logs -f mailer
```

Зупинення: `docker compose stop` (контейнер і томи лишаються), `docker compose down` (контейнер і мережа видаляються, **томи лишаються**), `docker compose down -v` (томи також видаляються — журнал і логи втрачаються).

### 4.4. Де живуть дані

| Що | Локально (`npm run dev/start`) | `docker compose` | `docker run` |
|---|---|---|---|
| SQLite | `data/mailer.db` | іменований том `<проєкт>_mailer-data` → `/data/mailer.db` | том `mailer-data` |
| Файл логів | `logs/mailer.log` | іменований том `<проєкт>_mailer-logs` → `/app/logs/mailer.log` | том `mailer-logs` |
| stdout | термінал | `docker compose logs` (ротація json-file 10 МБ × 5) | `docker logs` |

Ім'я проєкту compose за замовчуванням — назва каталогу (`mailer`), тому томи зазвичай називаються `mailer_mailer-data` і `mailer_mailer-logs`. Перевірити: `docker volume ls`. Подивитися вміст: `docker exec mailer ls -la /data /app/logs`.

### 4.5. Резервне копіювання й відновлення

**А. Холодна копія тому (найпростіша, гарантовано консистентна)**

```bash
docker compose stop mailer
mkdir -p backup
docker run --rm -v mailer_mailer-data:/data -v "$PWD/backup":/backup alpine:3.21 \
  tar czf /backup/mailer-data-$(date +%F).tgz -C /data .
docker compose start mailer
```

Після зупинки жоден процес не пише, тому архів усіх файлів каталогу консистентний. Файли `mailer.db-wal`/`mailer.db-shm` можуть залишатися — це нормально: SQLite відновить журнал під час наступного відкриття бази. Разом з базою варто зберегти й том логів (`-v mailer_mailer-logs:/logs`).

**Б. Гаряча копія через online-backup API SQLite (без простою)**

```bash
docker run --rm -v mailer_mailer-data:/data -v "$PWD/backup":/backup alpine:3.21 sh -c \
  "apk add --no-cache sqlite >/dev/null && sqlite3 /data/mailer.db '.backup /backup/mailer-$(date +%F-%H%M).db'"
```

Команда `.backup` робить консістентний знімок навіть коли застосунок пише в базу (потрібен доступ до мережі для `apk add`; якщо том змонтований на хост як bind mount, те саме робить локальний `sqlite3 ./data/mailer.db ".backup backup/mailer.db"`).

**В. Відновлення**

```bash
docker compose stop mailer
docker run --rm -v mailer_mailer-data:/data -v "$PWD/backup":/backup alpine:3.21 sh -c "
  rm -f /data/mailer.db /data/mailer.db-wal /data/mailer.db-shm &&
  cp /backup/mailer-2026-12-10-2130.db /data/mailer.db &&
  chown -R 1001:1001 /data"
# варіант А: замість cp розпакувати архів: tar xzf /backup/mailer-data-2026-12-10.tgz -C /data
docker compose start mailer
curl -s http://localhost:3000/api/stats        # total має збігатися з резервною копією
```

`chown 1001:1001` обов'язковий: контейнер працює від користувача `mailer` (uid 1001) і інакше не зможе відкрити базу.

### 4.6. Оновлення

Спершу — резервна копія (4.5). Схема БД мігрує автоматично при старті (`src/lib/db.ts`), поточні міграції — лише адитивні.

**З вихідного коду (локальна збірка)**

```bash
git pull
docker compose up -d --build             # новий образ, контейнер перестворюється, томи зберігаються
docker compose ps                        # (healthy)
node scripts/smoke.mjs
docker compose logs --since 5m mailer
```

**З образу CI (GHCR)**

```yaml
# docker-compose.yml
services:
  mailer:
    image: ghcr.io/yuriikot2010/mailer:latest   # замість локальної збірки
    # build: ...                                # закоментуйте блок build
```

```bash
docker login ghcr.io                     # якщо пакет приватний
docker compose pull && docker compose up -d
node scripts/smoke.mjs
```

### 4.7. Відкат

1. Зупинити поточну версію: `docker compose stop mailer`.
2. Повернути попередній образ:
   - із GHCR — `image: ghcr.io/yuriikot2010/mailer:<тег версії>` (CI публікує `:<ім'я гілки або тегу>` і `:latest`; для відкату потрібен тег виду `v1.0.0` — його створює git-тег `v*`);
   - локально — `git checkout <попередній коміт або тег> && docker build -t mailer:1.0.0 .`.
3. `docker compose up -d` (без `--build`) → `node scripts/smoke.mjs`.
4. Якщо новіша версія встигла змінити схему несумісно (зараз таких міграцій немає) — відновити базу з копії за 4.5-В.

<a id="cicd"></a>
## 5. CI/CD: шлях зміни від коміту до сервера

```mermaid
flowchart LR
  A["push у main / тег v* / pull request"] --> Q["job quality<br/>npm ci → lint → typecheck → vitest<br/>next build → start:standalone → smoke"]
  Q -->|"needs: quality"| D["job docker<br/>docker build → docker run --read-only --cap-drop ALL<br/>→ smoke → health status + logs"]
  D -->|"лише push (main або v* тег)"| P["GHCR<br/>ghcr.io/yuriikot2010/mailer:ref_name · :latest"]
  P --> S["Сервер<br/>docker compose pull → up -d → smoke"]
```

| Крок | Що перевіряється | Артефакт |
|---|---|---|
| `quality`: `npm ci` | залежності відтворюються за lockfile | — |
| `quality`: lint, typecheck | стиль і типи (TypeScript `strict`) | — |
| `quality`: `npm test` | 79 тестів | — |
| `quality`: `npm run build` | production-збірка збирається | `.next/standalone` |
| `quality`: `start:standalone` + smoke | застосунок реально відповідає (13 перевірок) | — |
| `docker`: build + hardened `docker run` + smoke | образ працює з `--read-only`, `cap_drop ALL`, `no-new-privileges` | `mailer:<sha>` |
| `docker`: health status + logs | `docker inspect` і `docker logs` у логах CI | — |
| `docker`: push | публікація `:<ref_name>` і `:latest` у GHCR (кеш шарів у GHA) | образ у GHCR |

Правила конвеєра:

- `docker` запускається лише після успіху `quality` (`needs: quality`).
- Публікація в GHCR — лише для `push` (гілка `main` або тег `v*`); pull request і `workflow_dispatch` проходять усі перевірки, але нічого не публікують.
- Образ, який пройшов smoke у hardened-контейнері, — це той самий образ, що потрапляє в GHCR (збірка в `build-push-action` з того ж контексту й lockfile).

Розгортання на сервері — розділ [4.6](#docker).

<a id="vps"></a>
## 6. VPS з HTTPS (необов'язково)

Мета: публічна адреса `https://mailer.example.com`, TLS, доступ до порту 3000 — лише локально.

### 6.1. Застосунок

У `docker-compose.yml` прив'яжіть порт лише до loopback, щоб до застосунку не можна було звернутися напряму, минаючи проксі:

```yaml
services:
  mailer:
    ports:
      - "127.0.0.1:3000:3000"
```

У `.env` задайте `APP_SECRET` і, за потреби, `BASIC_AUTH_USER`/`BASIC_AUTH_PASSWORD` (у production cookie має прапорець `Secure`, тому Basic Auth коректно працює лише через HTTPS — або з `localhost`).

### 6.2. Caddy як зворотний проксі

Встановіть Caddy за [офіційною інструкцією](https://caddyserver.com/docs/install) (apt-репозиторій Caddy для Debian/Ubuntu) і опублікуйте DNS A/AAAA-запис для домену.

```text
# /etc/caddy/Caddyfile
mailer.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
curl -sI https://mailer.example.com/api/health
```

Caddy сам отримує й продовжує сертифікат (Let's Encrypt), потребує відкритих портів 80 і 443. Для зворотного проксі він додає заголовки `X-Forwarded-For` і `X-Forwarded-Host`; Mailer використовує їх так:

- **`X-Forwarded-For`** — перше значення вважається IP клієнта (ключ rate limit і поле `ip` у логах `auth.rejected`/`rate_limited`). Тому довіра до цього заголовка визначається проксі: Caddy за замовчуванням не довіряє `X-Forwarded-*` від недовірених клієнтів і перезаписує їх. Якщо перед Caddy стоїть ще один проксі чи CDN, налаштуйте в Caddy `trusted_proxies`, інакше всі запити приходять з IP цього проксі й ділять один ліміт. А якщо застосунок відкритий напряму (порт 3000 доступний з Інтернету), клієнт може підробити заголовок сам — тому тримайте порт закритим.
- **`X-Forwarded-Host`** — очікуване значення `Origin` у CSRF-перевірці `POST /api/messages` (curl-приклади тоді слід запускати з `-H "Origin: https://mailer.example.com"`).

### 6.3. HSTS

У production Edge proxy (`src/proxy.ts`) додає `Strict-Transport-Security: max-age=63072000; includeSubDomains`. Це діє лише тоді, коли сторінка віддається через HTTPS, але після першого такого відвідування браузер закріплює домен (і всі його піддомени) на два роки. Тому:

- не використовуйте для демо домен, чиї піддомени не готові до HTTPS;
- спочатку переконайтеся, що HTTPS працює, і лише потім «світіть» адресу іншим — скасувати HSTS у браузерах відвідувачів практично неможливо.

Разом з HSTS CSP у production містить `upgrade-insecure-requests` — усі внутрішні ресурси мають завантажуватися через HTTPS. Звертайтеся до публічного екземпляра тільки через домен за HTTPS (або через `localhost`/SSH-тунел), а не через `http://<IP>:3000`.

### 6.4. Фаєрвол

```bash
sudo ufw default deny incoming
sudo ufw allow 22/tcp          # SSH
sudo ufw allow 80,443/tcp      # HTTP (ACME challenge) і HTTPS
sudo ufw enable
sudo ufw status
```

Порт 3000 не відкриваємо: він доступний лише локально для Caddy.

### 6.5. Моніторинг на сервері

Стек з `monitoring/` за замовчуванням збирає метрики з `host.docker.internal:3000`. Коли порт 3000 прив'язаний до `127.0.0.1`, контейнер Prometheus не достукається до нього через gateway хоста. Рішення — під'єднати Prometheus до мережі compose-проєкту застосунку:

```yaml
# monitoring/docker-compose.monitoring.yml (додати)
services:
  prometheus:
    networks: [default, mailer]
networks:
  mailer:
    external: true
    name: mailer_default      # <проєкт>_default
```

і в `monitoring/prometheus/prometheus.yml` замінити target на `mailer:3000`. Самі порти 9090/3001 теж варто закрити фаєрволом або доступити через SSH-тунел (`ssh -L 3001:localhost:3001 server`).

<a id="troubleshooting"></a>
## 7. Troubleshooting

| Симптом | Імовірна причина | Що робити |
|---|---|---|
| `401 unauthorized` на кожен запит | увімкнено Basic Auth, а браузер не надсилає сесійний cookie: у production cookie має `Secure` і не зберігається поверх plain HTTP (окрім `localhost`) | відкривайте застосунок через HTTPS; для перевірки з терміналу — `curl -u user:pass …`; або тимчасово вимкнути `BASIC_AUTH_*` |
| `500 {"error":"misconfigured"}` | задано лише одне з `BASIC_AUTH_USER`/`BASIC_AUTH_PASSWORD`, або `APP_SECRET` коротший за 16 символів | задати обидва значення і `APP_SECRET` ≥ 16 символів (`openssl rand -hex 32`); у логах — `auth.misconfigured` |
| `429 rate_limited` | більше `RATE_LIMIT_PER_MINUTE` мутувальних запитів (`POST`/`PUT`/`PATCH`/`DELETE`) з однієї IP за хвилину; за NAT ліміт ділять кілька користувачів | чекати `Retry-After`; збільшити змінну; скриптам — розподілити запити у часі |
| `503` на `/api/health` | SQLite недоступна: том не змонтовано, немає прав запису, диск повний | `docker compose logs mailer` → подія `health.db_error`; перевірити томи, вільне місце, права (uid 1001) |
| Контейнер не стартує: `EACCES`/`EROFS` | `read_only` без томів для `/data` і `/app/logs`; том чи bind mount належить іншому uid | перевірити `volumes` у compose; для bind mount — `chown -R 1001:1001 ./data ./logs` |
| `EADDRINUSE` або «port is already allocated» | порт 3000 зайнятий іншим процесом/контейнером | змінити `PORT`/мапінг (`-p 3001:3000`), зупинити зайвий процес |
| Сторінка без стилів і скриптів у standalone | не скопійовано `.next/static` у `.next/standalone` | запускати через `npm run start:standalone` або виконати копіювання вручну (3.2) |
| Змінні з `.env` не діють | standalone-сервер і скрипти `.env` не читають | передати змінні через середовище: `set -a; . ./.env; set +a`, `EnvironmentFile=` у systemd, `environment:` у compose |
| Compose зупиняється з помилкою про `APP_SECRET` | у `docker-compose.yml` змінна обов'язкова (`${APP_SECRET:?…}`) | створити `.env` з `APP_SECRET` |
| `npm run seed:db` не видно в Docker-журналі | скрипт пише у локальний `data/mailer.db`, а не в том контейнера | для запущеного екземпляра — `node scripts/seed.mjs --base http://localhost:3000` (через API) |
| Prometheus target `DOWN` | на застосунку Basic Auth (401), або порт 3000 недоступний з контейнера | розкоментувати `basic_auth` у `prometheus.yml`; перевірити мапінг портів / мережу (6.5) |
| Після `docker compose up -d --build` стара версія | образ перезібрано, але контейнер не перестворено | `docker compose up -d --force-recreate`; переконатися, що `image:` не вказує на застарілий тег |

<a id="checklist"></a>
## 8. Чекліст після розгортання

- [ ] `curl -s http://localhost:3000/api/health` → `200`, `status: "ok"`, `db: "ok"`.
- [ ] `node scripts/smoke.mjs [baseUrl]` → `All checks passed`.
- [ ] Відкрито `/`: форма, плитки, журнал рендеряться; тема перемикається.
- [ ] `docker inspect --format '{{.State.Health.Status}}' mailer` → `healthy` (для Docker).
- [ ] Логи читабельні: `docker compose logs --tail 50 mailer` (або `journalctl -u mailer`), є `app.started`.
- [ ] Змінні задані: `APP_SECRET` (і `BASIC_AUTH_*`, якщо потрібно), `LOG_LEVEL`, `RATE_LIMIT_PER_MINUTE`, `MAX_RECIPIENTS`, `APP_TIMEZONE`.
- [ ] Резервна копія тому `mailer-data` виконана й відновлення перевірено (4.5).
- [ ] Для публічного доступу: HTTPS, порт 3000 доступний лише локально, фаєрвол закритий (розділ 6).
