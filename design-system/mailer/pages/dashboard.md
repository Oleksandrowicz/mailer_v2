# Dashboard Page Overrides

> **PROJECT:** Mailer
> **Page Type:** Dashboard / Data View (bento grid)
> **Routes:** `/` (Огляд, `src/app/page.tsx`) · `/compose` (Розсилка, `src/app/compose/page.tsx`) · `/journal` (Журнал, `src/app/journal/page.tsx`) · `/messages/[id]` (Лист)
>
> Інтерфейс багатосторінковий: спільна навігація в шапці з активним станом (`aria-current="page"`), великий заголовок сторінки (`PageHeader`), bento-сітка на кожній сторінці.
> **Design system:** `design-system/mailer/MASTER.md` (правила цієї сторінки мають пріоритет лише там, де вони явно відрізняються)

> ⚠️ **IMPORTANT:** Rules in this file **override** the Master file (`design-system/mailer/MASTER.md`).
> Only deviations from the Master are documented here. For all other rules, refer to the Master.

---

## Page-Specific Rules / Правила сторінки

### Layout Overrides / Макет

Сторінка — один вертикальний потік: шапка → hero → bento-сітка → футер. Контейнер `max-w-[1200px] px-4 sm:px-6 pb-20`. Фон — `bg-mesh` (fixed, `aria-hidden`).

| Зона | Вміст | Ключові класи |
|---|---|---|
| **Header** (липкий) | бренд-знак 40 px (градієнт `#3b82f6 → #2563eb`, іконка Mail) + «Mailer» 17 px/600 + «модуль розсилки · імітація» 12 px; навігація «Огляд» (/) · «Розсилка» (/compose) · «Журнал» (/journal) з активним станом — від `sm`; перемикач теми 36 px | `sticky top-0 z-40 h-16 border-b border-line bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60` |
| **Hero** | overline 14 px `text-ink-3` «Завдання 18 · Модуль розсилки e-mail (імітація)»; h1 36→48 px «Розсилка e-mail»; абзац 16 px `leading-relaxed text-ink-2 max-w-xl`; праворуч (від `xl`) — три міні-плитки `rounded-tile` «Форма · чипи · валідація», «Журнал · пошук · CSV», «Сервіс · логи · метрики» | `flex flex-col gap-5 pt-10 pb-8 xl:flex-row xl:items-end xl:justify-between` |
| **Grid** | `grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12` | порядок на телефоні: статистика → форма → імітація → журнал |

**Розподіл колонок**

| Блок | `md` (6 колонок) | `xl` (12 колонок) |
|---|---|---|
| 4 плитки статистики | кожна `col-span-3` → сітка 2 × 2 | `4 / 3 / 3 / 2` в один ряд |
| Compose (форма) | `col-span-6` (вся ширина) | `col-span-8` |
| Simulation (довідка) | `col-span-6` | `col-span-4` |
| Journal | `col-span-6` | `col-span-12` |

### Spacing Overrides / Відступи

- Content Density: Standard (6/10) — картки `p-6`, плитки `px-4 py-3`, проміжок сітки 16 px.
- Hero: `pt-10 pb-8`; між картками — лише `gap-4`, без додаткових вертикальних відступів (сітка тримає ритм).
- Journal має `scroll-mt-24` (96 px), щоб якір не ховався під липкою шапкою (`scroll-padding-top: 5.5rem`).

### Typography Overrides / Типографіка

Перевизначень немає — використовується шкала MASTER: hero 36→48 px, числа плиток 32 px, назви карток 17 px, заголовок діалога 18 px, тіло таблиці 14 px, мета 13 px, бейджі 12 px.

### Color Overrides / Кольори

Перевизначень немає. Картки — `bg-surface`, внутрішні плитки — `bg-surface-2` (70 % для полів і коду), hero-плитки — `bg-surface/80 backdrop-blur`; сторінковий фон — `bg-background` + `bg-mesh`.

### Component Overrides / Компоненти

- Немає клікабельних карток → `card-hover` не застосовується; hover-підйом залишено для майбутніх інтерактивних плиток.
- Кнопка відправки — `Button size="lg" className="min-w-56"` (44 px, ≥ 224 px); кнопка очищення форми — `ghost size-11` (44 px) лише з іконкою (`aria-label="Очистити форму"`), disabled за порожньої форми.
- «Експорт CSV» — `ButtonLink variant="secondary" size="sm"`; `aria-disabled`, коли журнал порожній.
- Таблиця журналу — `min-w-[720px]` з горизонтальним скролом усередині картки (`overflow-x-auto scrollbar-thin`), `border-separate border-spacing-0`; рядки мають заокруглені кути першої/останньої клітинки (`first:*:rounded-t-[0.875rem] last:*:rounded-b-[0.875rem]`) для hover-фону.

---

## Складові сторінки / Page Layout

### 1. Плитки статистики (`src/components/stats/stats-row.tsx`)

| # | Назва | Значення (32 px) | Додатково |
|---|---|---|---|
| 1 | «Надіслано (імітація)» | усього листів або «—» | підпис «N bounce · M отримувачів»; `Sparkline` за 14 днів (праворуч) |
| 2 | «Доставлено» | відсоток з одним знаком або «—» | підпис «X з Y листів»; `ProgressRing` (успіх) |
| 3 | «За останні 7 днів» | кількість | піґула дельти до попереднього тижня (`success-soft`/`danger-soft`, стрілка вгору/вниз, «+»/«−») + «проти попереднього тижня» |
| 4 | «Отримувачі» | унікальних адрес або «—» | «остання розсилка <відносний час>» або «журнал ще порожній» |

Іконко-чип у кожної плитки — 36 px `bg-surface-2 text-ink-3` із текстовим символом (Σ, %, 7, @), `aria-hidden`.

### 2. Compose — «Нова розсилка» (`src/components/compose/`)

- **Header:** іконка Send в `icon-tile`; назва + піґула-лічильник («немає отримувачів» / «N отримувач | отримувачі | отримувачів»); action — `secondary sm` «Заповнити прикладом» (заповнює 3 адреси, одна — `fail.test@bounce.example`).
- **Підзаголовок:** 14 px `text-ink-3` «Лист зберігається в журналі зі статусом «надіслано» — на пошту він не йде.»
- **Поля:** «Кому» (чипи + «до N адрес» праворуч) → «Тема» (`Input`, `maxLength` 200, лічильник) → «Текст листа» (`Textarea rows=7`, `maxLength` 5000, лічильник). Порядок не змінювати.
- **Footer:** примітка 13 px «Імітація: реальні листи не надсилаються…»; праворуч — кнопка очищення (ghost, 44 px) і «Надіслати (імітація)» (primary lg).
- **Стани:**
  - *pending* — усі контролі `disabled`, на кнопці спінер і «Імітуємо відправку…»;
  - *error* — банер `rounded-tile border-danger/30 bg-danger-soft/70 p-4` (`role="alert"`, отримує фокус, `focus-visible:shadow-ring-danger`) із заголовком-причиною й списком посилань на поля; під полями — `FieldError`; значення зберігаються;
  - *success* — банер `border-success/25 bg-success-soft/60 p-4` (`role="status"`): «Розсилку імітовано: N лист | листи | листів», «X доставлено · Y bounce · кампанія <перші 8 символів campaignId>», піґули за кожним отримувачем (іконка, адреса, затримка в мс; `title` — причина відмовки), посилання «Переглянути в журналі ↓» (#journal); форма очищається.

### 3. Simulation — «Як працює імітація» (`src/components/simulation-card.tsx`)

- Header: іконка Sparkles, підзаголовок «Simulated SMTP · без мережевих запитів».
- Список із трьох правил (ShieldCheck `text-success`, текст 14 px `text-ink-2`).
- Дві плитки `rounded-tile bg-surface-2 px-4 py-3`: «Середня затримка» (значення 20 px/600 + «мс») і «Остання розсилка» (відносний час або «—»).
- Внизу (прижато до краю картки): overline «API модуля» + блок коду `rounded-tile border-line bg-surface-2/70 p-4 font-mono text-[12px]` із прикладом `curl` (підсвітка токенів `text-link` / `text-success` / `text-ink-3`).

### 4. Journal — «Журнал листів» (`src/components/journal/`)

- **Header:** іконка Inbox; «Журнал листів»; «N запис | записи | записів · M сторінка/сторінок»; action «Експорт CSV» (з поточними `q`/`status`).
- **Фільтри:** поле пошуку `type="search"` h-10 (іконка ліворуч; спінер під час переходу або кнопка очищення 28 px праворуч; debounce 350 мс, Enter — негайно) + сегментований контроль «Усі / Надіслані / Bounce» (`role="group"`, `aria-current`). Обидва лише змінюють URL (`router.replace`, `scroll: false`) — рендерить сервер.
- **Таблиця:** колонки «Статус» (StatusBadge), «Отримувач» (обрізається, `title`), «Тема» (кнопка з `aria-label="Переглянути лист: …"`), «Час» (відносний, `<time>` із точною міткою), «Затримка» (схована `< sm`), шеврон (з'являється на hover). Клік на рядок відкриває діалог.
- **Діалог:** заголовок — тема листа; підзаголовок — «отримувач · відносний час»; тіло — `MessageView` (метадані, причина відмовки, текст); footer — «Сторінка листа» (`secondary md`, веде на `/messages/[id]`) і «Закрити» (`primary md`).
- **Пагінація:** «Сторінка X з Y» + до 5 номерів, prev/next; посилання — звичайні URL (працюють без JavaScript).
- **Стани:**
  - *loading* — `JournalSkeleton` у `Suspense` (`aria-busy="true"`), поки читається query-string;
  - *порожній журнал без фільтрів* — `EmptyState`: Inbox, «Журнал ще порожній», CTA «Створити розсилку» → `#compose`;
  - *порожній результат фільтра* — `EmptyState`: SearchX, «Нічого не знайдено», CTA «Скинути фільтри» → `/`.

---

## Interaction Rules / Правили взаємодії compose ↔ journal

1. **Відправка.** Форма викликає Server Action `sendCompose` (`src/app/actions/compose.ts`) → `sendMessages()` → `revalidatePath("/", "page")`. Після успіху журнал і плитки перендерюються на сервері з новими даними; нова кампанія зверху журналу (сортування `created_at DESC, rowid DESC`).
2. **Помилка валідації.** Запису в БД немає, логується `send.rejected`; форма зберігає значення; фокус переходить у зведення помилок.
3. **Rate limit / мережа.** Якщо Server Action відхилено (наприклад, `429` від Edge proxy), форма показує загальний стан помилки «Сервер тимчасово недоступний або перевищено ліміт запитів…» без втрати введених даних.
4. **Пошук і фільтр** впливають лише на картку журналу (і посилання експорту), не на статистику й форму.
5. **Експорт** бере поточні `q`/`status`, але не `page` (до 10 000 рядків).
6. **Діалог** — швидкий перегляд; постійна сторінка `/messages/[id]` — для посилань (справжній 404 для невідомих id).
7. Поле «Кому» у формі та пошук у журналі не синхронізовані — це різні сутності (нова розсилка vs історія).

---

## Page-Specific Components / Сторінкові компоненти

- `StatCard`, `StatsRow` — тільки ця сторінка.
- `SimulationCard` — тільки ця сторінка (використовує `SIMULATION_RULES` із `src/lib/simulation.ts`).
- `JournalCard` обгортається в `Suspense` через `searchParams`; `ComposeCard` — серверна обгортка, що передає `MAX_RECIPIENTS` у клієнтський `ComposeForm`.

---

## Recommendations / Рекомендації

- Тримати порядок блоків (статистика → форма → довідка → журнал): він відповідає сценарію «побачити → зробити → перевірити».
- Нові плитки додавати лише в межах 12-колонкової сітки з шириною, кратною 1 колонці `xl` (або 3 на `md`), gap 16 px.
- Не збільшувати висоту hero: на `xl` він має вміщатися разом із першим рядом плиток у перший екран (~900 px).
- Якщо з'явиться клікабельна плитка — використати `<Card hover>` і реальний `<a>`/`<button>` усередині, а не `onClick` на картці.
- Для щільних таблиць-звітів у майбутньому — `Density 7/10` (`p-4`, клітинки `py-2.5`), не змінюючи інші картки.
