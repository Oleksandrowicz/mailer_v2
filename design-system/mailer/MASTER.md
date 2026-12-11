# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/mailer/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Mailer — модуль розсилки e-mail (імітація)
**Category:** SaaS dashboard / bento grid (e-mail module, навчальний проєкт технологічної практики)
**Stack:** Next.js 16 (App Router, React Server Components + Client Components) · Tailwind CSS 4 · lucide-react · next-themes
**Source of truth for tokens:** `src/app/globals.css` (цей документ її описує, а не замінює)
**Design Dials:** Variance 6/10 (Balanced / Modern) | Motion 3/10 (Subtle) | Density 6/10 (Standard)

> Файл створено інструментом ui-ux-pro-max і переписано під **фактично реалізований** дизайн (перевірено за кодом `src/app/globals.css` та `src/components/**`). Типографічні пари «Varela Round / Nunito Sans», стиль «Flat Design» і дефолтні тіні інструменту в проєкті **не** використовуються.

---

## Global Rules / Глобальні правила

### Style / Стиль

- **Name:** Bento Box Grid — Apple-style soft UI, minimal SaaS dashboard.
- **Keywords:** bento grid · нейтральні поверхні · один акцентний синій · hairline-межі · великі радіуси · шаруваті м'які тіні · Inter · світла й темна теми.
- **Принципи:**
  1. Кожен блок — картка на сітці з рівними проміжками (16 px); всередині картки — менші плитки (tiles) того самого радіуса 18 px.
  2. Поверхні нейтральні, інформаційна ієрархія — за розміром і насиченістю тексту (`ink` → `ink-2` → `ink-3`), а не за кольором.
  3. Один акцент — `primary` (#2563eb) — для головної дії, фокусу й графіків; семантичні кольори (`success`, `danger`, `warning`) лише для статусу, і завжди з текстом/іконкою.
  4. Межі — тонкі напівпрозорі лінії (`line`, 8 %), глибину дають м'які двошарові тіні, а не рамки.
  5. Круглі форми: кнопки, бейджі та сегментовані контроли — піґулки (`rounded-full`); контейнери — 24/18/14 px.
  6. Dark mode — це ті самі токени з іншими значеннями (`.dark` на `<html>`), без окремих стилів для компонентів.

### Color Palette / Палітра

Усі кольори — CSS-змінні в `globals.css`, доступні як Tailwind-утиліти (`bg-surface`, `text-ink-3`, `border-line`, `shadow-soft` тощо). В компонентах сирі hex-значення заборонені (винятки перелічено нижче).

| Token | Tailwind | Light | Dark | Призначення |
|------|----------|-------|------|-------------|
| `--background` | `bg-background`, `text-background` | `#f5f5f7` | `#0b0b0e` | фон сторінки; інверсний текст активної сторінки пагінації |
| `--surface` | `bg-surface` | `#ffffff` | `#15151a` | картки, діалог |
| `--surface-2` | `bg-surface-2` | `#f5f5f7` | `#1e1e24` | внутрішні плитки, поля вводу (70 % непрозорості), secondary-кнопки |
| `--surface-3` | `bg-surface-3` | `#e8e8ed` | `#2a2a32` | hover вторинних контролів, трек `ProgressRing` |
| `--ink` | `text-ink` | `#1d1d1f` | `#f5f5f7` | основний текст |
| `--ink-2` | `text-ink-2` | `#48484a` | `#d1d1d6` | вторинний текст, підписи полів |
| `--ink-3` | `text-ink-3` | `#6e6e73` | `#a1a1a6` | метадані, placeholder, hint, «overline»-підписи |
| `--line` | `border-line` | `rgba(0,0,0,0.08)` | `rgba(255,255,255,0.08)` | hairline-межі карток і розділювачів |
| `--line-2` | `border-line-2`, `decoration-line-2` | `rgba(0,0,0,0.14)` | `rgba(255,255,255,0.16)` | акцентніші лінії (scrollbar) |
| `--primary` | `bg-primary`, `text-primary` | `#2563eb` | `#2563eb` | акцент: головна кнопка, фокус, спарклайн, іконкові плитки |
| `--primary-2` | `hover:bg-primary-2` | `#1d4ed8` | `#1a47c2` | hover головної кнопки |
| `--primary-soft` | `bg-primary-soft` | `#e8effd` | `rgba(59,130,246,0.16)` | фон іконкових плиток (`icon-tile`) і чипів отримувачів |
| `--on-primary` | `text-on-primary` | `#ffffff` | `#ffffff` | текст на `primary` |
| `--link` | `text-link` | `#1d4ed8` | `#8ab8ff` | посилання в тексті |
| `--success` / `--success-soft` | `text-success`, `bg-success-soft` | `#166534` / `#dcfce7` | `#4ade80` / `rgba(74,222,128,0.14)` | статус «Надіслано», позитивні дельти, іконки правил |
| `--danger` / `--danger-soft` | `text-danger`, `bg-danger-soft` | `#b91c1c` / `#fee2e2` | `#f87171` / `rgba(248,113,113,0.14)` | статус «Bounce», помилки валідації, negative delta, danger-кнопка |
| `--warning` / `--warning-soft` | `text-warning`, `bg-warning-soft` | `#92400e` / `#fef3c7` | `#fbbf24` / `rgba(251,191,36,0.14)` | лічильник біля ліміту (> 90 %) |
| `--focus` | (через `--shadow-ring`) | `#2563eb` | `#60a5fa` | кільце фокусу |

**Color Notes:** «Inbox blue» — єдиний брендовий акцент #2563EB; статуси — приглушені green/red з м'якими фонами. Контраст тексту ≥ 4.5:1 в обох темах (розраховано): мінімум у світлій — `ink-3` на `background` 4.66:1, у темній — `ink-3` на `surface-2` 6.45:1; бейджі статусів ≥ 4.83:1; білий текст на `primary` — 5.17:1.

**Дозволені винятки з сирими hex (поза токенами):** градієнт бренд-знака в шапці (`from-[#3b82f6] to-[#2563eb]`) і в `src/app/icon.svg`; другий радіальний градієнт фонової сітки `bg-mesh` (`#a855f7`, 11 %). Це декоративні елементи — при розширенні системи їх варто винести в токени.

### Typography / Типографіка

- **Font Family (sans):** `"Inter Variable", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif` — змінна `--font-sans`.
- **Font Family (mono):** `ui-monospace, "SF Mono", "Cascadia Code", "JetBrains Mono", Menlo, Consolas, monospace` — змінна `--font-mono`; для e-mail, UUID, `Message-ID`, прикладу `curl`.
- **Завантаження:** Inter Variable постачається локально з пакета `@fontsource-variable/inter` (імпорт у `src/app/layout.tsx`) — без зовнішніх запитів, CSP `font-src 'self'`.
- **Mood:** нейтральна, щільна, «системна» — текстові пари не привертають уваги, читабельні в 12–48 px.
- **Налаштування:** `font-feature-settings: "cv11", "ss03"`; `-webkit-font-smoothing: antialiased`; `text-rendering: optimizeLegibility`; заголовки — `letter-spacing: -0.02em` і `text-wrap: balance`; абзаци — `text-wrap: pretty`; числа — `tabular-nums`.

**Scale / Шкала (мінімум — 12 px)**

| Роль | Розмір | Клас(и) | Де застосовано |
|------|--------|---------|----------------|
| Hero-заголовок | 36 px → 48 px (від `sm`) | `text-4xl sm:text-5xl font-semibold tracking-tight` | «Розсилка e-mail» на `/` |
| Заголовок сторінки | 24 px | `text-2xl font-semibold tracking-tight` | `/messages/[id]`, error, not-found |
| Число в плитці статистики | 32 px | `text-[32px] leading-none font-semibold tracking-tight tabular-nums` | `StatCard` |
| Акцентна метрика | 20 px | `text-xl font-semibold tabular-nums` | «Середня затримка» |
| Назва картки | 17 px | `text-[17px] font-semibold leading-tight` | `CardHeader`, бренд у шапці |
| Заголовок діалога / empty state | 18 px | `text-lg font-semibold leading-tight` | `Dialog`, `EmptyState` |
| Основний текст | 16 px | `text-base` (базовий розмір `body`) | hero-абзац, текст діалога |
| Введення й текст листа | 15 px | `text-[15px]` | `Input`, `Textarea`, поле чипів, `<pre>` листа, Button `lg` |
| Контроли, підписи полів, описи | 14 px | `text-sm` | Button `md`, `Label`, опис картки, nav, тіло таблиці, пошук |
| Мета, hint, лічильники | 13 px | `text-[13px]` | `Counter`, `FieldError`, `Hint`, footer, текст чипа, Button `sm` |
| Бейджі, заголовки таблиці, overline | 12 px | `text-xs` | `StatusBadge`, `Pill`, `thead`, підписи uppercase («API модуля», «Текст листа») |

- **Weights:** 400 (текст), 500 (label, nav, бейджі, другорядний текст), 600 (заголовки, числа, ключовий текст). Вагу 700 не використовувати.
- **Line-height:** `leading-none` для великих чисел, `leading-tight` для заголовків, `leading-snug` для підписів 13 px, `leading-relaxed` (1.625) для абзаців і полів введення.
- **Fallbacks:** системні `-apple-system / SF Pro Text` (macOS, iOS), `Segoe UI` (Windows), `Roboto`/`Noto Sans` (Android/Linux) — метрики сумісні з Inter, тому заміна шрифта не ламає верстку.

### Spacing Variables / Відступи

Проєкт не оголошує власні `--space-*` змінних — використовується шкала Tailwind (кратна 4 px). Нижче — узгоджені ролі; для нових елементів брати їх, а не довільні значення.

| Token (роль) | Значення | Utility | Usage |
|-------|-------|----------|-------|
| `--space-xs` | `4px` / `0.25rem` | `p-1`, `gap-1`, `pr-1` (2 px — `gap-0.5`, `mt-0.5`) | внутрішній відступ піґул-контролів, крок між крапкою й підписом |
| `--space-sm` | `8px` / `0.5rem` | `gap-2`, `p-2` | іконка ↔ текст у кнопках, падінг поля чипів |
| `--space-sm+` | `12px` | `gap-3`, `px-3`, `py-3` | іконкова плитка ↔ заголовок, вертикальний падінг клітинок і плиток (`px-4 py-3`) |
| `--space-md` | `16px` / `1rem` | `gap-4`, `p-4`, `px-4` | проміжок сітки карток, падінг банерів, горизонтальний падінг полів |
| `--space-md+` | `20px` | `gap-5` | між полями форми |
| `--space-lg` | `24px` / `1.5rem` | `p-6`, `gap-6` | падінг карток, між блоками форми |
| `--space-xl` | `32px` | `gap-8`, `pt-10`, `size-8` | верхній відступ hero-секції |
| `--space-2xl` | `48px` | `size-12` | велика іконко-плитка на сторінці листа (розмір, не відступ) |
| `--space-3xl` | `56–96px` | `py-14`, `pb-20`, `py-24` | вертикальні відступи empty state (56), низу сторінки (80), сторінок помилки (96) |

**Контейнер і сітка**

| Параметр | Значення |
|---|---|
| Container | `mx-auto w-full max-w-[1200px] px-4 sm:px-6` (16 px на телефоні, 24 px від 640 px) |
| Grid | `grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12` |
| Breakpoints | Tailwind 4 default: `sm` 40rem (640 px), `md` 48rem (768 px) → 6 колонок, `lg` 64rem (1024 px), `xl` 80rem (1280 px) → 12 колонок |
| Gap | 16 px (`gap-4`) між картками; всередині карток `gap-3`–`gap-6` |
| Header | `h-16` (64 px), sticky, `scroll-padding-top: 5.5rem` для якорів |

### Radius / Радіуси

| Token | Значення | Utility | Застосування |
|---|---|---|---|
| `--radius-card` | `1.5rem` (24 px) | `rounded-card` | картки (`card`), діалог |
| `--radius-tile` | `1.125rem` (18 px) | `rounded-tile` | внутрішні плитки, `icon-tile`, банери, блоки коду, скелетони |
| `--radius-control` | `0.875rem` (14 px) | `rounded-control` | `Input`, `Textarea`, поле чипів |
| (pill) | `9999px` | `rounded-full` | кнопки, бейджі, піґули, nav, сегментований контроль, пагінація |
| one-off | 14 / 20 / 28 px | `rounded-[0.875rem]`, `rounded-[1.25rem]`, `rounded-[1.75rem]` | бренд-знак у шапці; іконка 404; іконка empty state (80 px) |

Правило: контейнер 24 px → плитка 18 px → контроль 14 px; усе інтерактивне «лінійне» — піґулка.

### Shadow Depths / Тіні

| Level | Light | Dark | Usage |
|---|---|---|---|
| `--shadow-soft` | `0 1px 2px rgba(16,24,40,.04), 0 12px 32px -16px rgba(16,24,40,.14)` | `0 1px 2px rgba(0,0,0,.5), 0 16px 32px -16px rgba(0,0,0,.7)` | картки (`card`), активний сегмент, nav-hover |
| `--shadow-soft-lg` | `0 2px 6px rgba(16,24,40,.06), 0 24px 56px -24px rgba(16,24,40,.28)` | `0 2px 6px rgba(0,0,0,.5), 0 32px 64px -24px rgba(0,0,0,.8)` | діалог, hover-підйом картки (`card-hover`) |
| primary button | `0 1px 2px rgba(16,24,40,.12), inset 0 1px 0 rgba(255,255,255,.18)` | — | головна кнопка (легкий «скляний» верхній блик) |
| `--shadow-ring` | `0 0 0 1.5px var(--primary), 0 0 0 5px color-mix(in oklab, var(--primary) 18%, transparent)` | те саме з `--focus` (22 %) | фокус-кільце (`focus-visible:shadow-ring`) |
| `--shadow-ring-danger` | `0 0 0 1.5px var(--danger), 0 0 0 5px color-mix(in oklab, var(--danger) 16%, transparent)` | (18 %) | невалідне поле, фокус зведення помилок |
| dialog backdrop | `rgba(10,10,14,.45)` + `backdrop-filter: blur(6px)` | — | `dialog::backdrop` |

Тіні завжди двошарові (контактна + м'яка розсіяна): у світлій темі — нейтральний `rgba(16,24,40,…)`, у темній — глибокі чорні `rgba(0,0,0,…)`; у жодній — одношарові «матеріальні» тіні типу `0 4px 6px rgba(0,0,0,.1)`.

### Effects / Ефекти

| Ефект | Значення | Де |
|---|---|---|
| Hover lift картки | `hover:-translate-y-0.5` (−2 px) + `shadow-soft-lg`, `duration-200 ease-out-quart` | utility `card-hover` / `<Card hover>` — визначено для інтерактивних плиток; на дашборді зараз жодна картка не клікабельна, тож не застосовується |
| Easing | `--ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1)` | кнопки, контроли, переходи |
| Button press | `active:scale-[0.98]` | усі кнопки |
| Row hover | `hover:bg-surface-2/70`, `duration-150 ease-out-quart` | рядки журналу; шеврон `opacity-0 → 100` |
| Progress ring | `transition-[stroke-dasharray] duration-700 ease-out-quart` | `ProgressRing` |
| Pending | `animate-spin` (LoaderCircle), контролі `disabled` (opacity 60 %) | форма під час Server Action |
| Skeleton | `animate-pulse rounded-tile bg-surface-2` | `JournalSkeleton` (`aria-busy="true"`) |
| Background | `bg-mesh`: два radial-градієнти (primary 14 % зверху зліва, `#a855f7` 11 % зверху справа), fixed, `aria-hidden` | сторінки `/`, `/messages/*`, 404 |
| Header | `bg-background/70 backdrop-blur-xl` (60 % за наявності `backdrop-filter`) | липка шапка |
| Reduced motion | `@media (prefers-reduced-motion: reduce)` → `animation/transition-duration: 0.01ms`, `scroll-behavior: auto` | глобально |

---

## Component Specs / Компоненти

Усі примітиви — в `src/components/ui/*`, складові — у `src/components/{compose,journal,stats}/*`.

### Card (`components/ui/card.tsx`)

```tsx
<Card className="…" hover={false}>           // <section class="card …">
<CardHeader icon={<Icon/>} title="…" description="…" actions={…} />
```
- `card` utility: `rounded-card border border-line bg-surface shadow-soft`; типовий падінг — `p-6`.
- `CardHeader`: `icon-tile` 40 px (`rounded-tile bg-primary-soft text-primary`, іконка 20 px) + назва 17 px/600 + опис 14 px `text-ink-3`; `actions` — праворуч (кнопка `secondary`/`sm`).

### Button / ButtonLink (`components/ui/button.tsx`)

- Форма: піґулка, `font-medium`, `gap-2`, `active:scale-[0.98]`, `focus-visible:shadow-ring`, `disabled:opacity-50`.
- Variants: `primary` (`bg-primary text-on-primary` → hover `bg-primary-2`), `secondary` (`border-line bg-surface-2 text-ink` → hover `bg-surface-3`), `ghost` (`text-ink-2` → hover `bg-surface-2 text-ink`), `danger` (`bg-danger-soft text-danger` → hover `bg-danger text-white`).
- Sizes: `sm` h-8 (32 px) / 13 px; `md` h-10 (40 px) / 14 px; `lg` h-11 (44 px) / 15 px. `Button` за замовчуванням `type="button"`; `ButtonLink` — `next/link` з `scroll={false}`.

### Input / Textarea / Label / FieldError / Hint / Counter (`components/ui/input.tsx`)

- Soft-filled: `rounded-control border border-transparent bg-surface-2/70 text-[15px]`; focus: `border-primary bg-surface shadow-ring`; invalid: `aria-[invalid=true]:border-danger shadow-ring-danger`; disabled `opacity-60`.
- `Input` h-11 (44 px) `px-4`; `Textarea` `min-h-40 field-sizing-content resize-y px-4 py-3 leading-relaxed`.
- `Label` 14 px/500 `text-ink-2`; `FieldError` 13 px/500 `text-danger` з іконкою CircleX, `role="alert"`, підключається через `aria-describedby`; `Hint` 13 px `text-ink-3`.
- `Counter`: `N / max`, `tabular-nums text-xs`; > 90 % — `text-warning`, перевищення — `text-danger`.

### RecipientField — чипи отримувачів (`components/compose/recipient-field.tsx`)

- Контейнер як у Input, `min-h-14` (56 px), `p-2`, `focus-within`-стан як у Input.
- Чип: піґулка h-8 (32 px), `bg-primary-soft pl-3 pr-1`, 13 px/500; кнопка вилучення 24 px (`size-6`) з `aria-label="Вилучити <адреса>"`.
- Розділювачі: Enter, кома, крапка з комою, пробіл; вставка списку розбивається; Backspace на порожньому полі видаляє останній чип; на `blur` — коміт чернетки.

### StatusBadge / Pill / Dot (`components/ui/badge.tsx`)

- Піґулка `rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap`.
- `StatusBadge`: `sent` → `bg-success-soft text-success` + CircleCheck + «Надіслано»; `failed` → `bg-danger-soft text-danger` + CircleX + «Bounce». Статус ніколи не передається лише кольором — завжди іконка + текст.
- `Pill` (tones: neutral/primary/warning), `Dot` 8 px (`aria-hidden`).

### Dialog (`components/ui/dialog.tsx`)

- Нативний `<dialog>` + `showModal()`: фокус переноситься всередину, Tab утримується в діалозі, Esc і клік по фону закривають, фокус повертається до елемента, що відкрив.
- `max-w-2xl` (672 px), `w-[calc(100%-2rem)]`, `max-h-[85dvh]`, `rounded-card bg-surface shadow-soft-lg`, `aria-labelledby`.
- Header: `icon-tile` + заголовок 18 px/600 + підзаголовок 14 px + кнопка закриття 36 px (`aria-label="Закрити"`); тіло `min-h-0 overflow-y-auto px-6 py-5`; необов'язковий footer із кнопками праворуч.

### Segmented control (`components/journal/journal-filters.tsx`; та ж схема для nav у шапці)

- `role="group"` + `aria-label`; контейнер-піґулка `border border-line bg-surface-2/70 p-1`; елементи h-9 (36 px), `rounded-full px-4 text-sm font-medium`; активний — `bg-surface text-ink shadow-soft` + `aria-current="true"`; неактивний `text-ink-2` → hover `bg-surface/60`.

### Sparkline / ProgressRing (`components/charts.tsx`)

- `Sparkline`: SVG `viewBox 0 0 160 40`, `h-10 w-40`, лінія 2 px `var(--primary)` із градієнтним заповненням (32 % → 0), `vector-effect: non-scaling-stroke`, `aria-hidden="true"` (декоративний).
- `ProgressRing`: 64 px, stroke 7, трек `var(--surface-3)`, значення `var(--success)`, підпис у центрі 14 px/600 `tabular-nums`.

### EmptyState / Skeleton (`components/ui/empty-state.tsx`)

- `EmptyState`: іконко-плитка 80 px `rounded-[1.75rem] bg-primary-soft text-primary` (іконка 36 px), заголовок 18 px/600, опис 14 px `max-w-sm text-ink-3`, одна CTA; вертикальний падінг `py-14`.
- `Skeleton`: `animate-pulse rounded-tile bg-surface-2`, `aria-hidden`.

### Pagination (`components/journal/pagination.tsx`)

- «Сторінка X з Y» 13 px; піґули h-9 / min-w-9 (36 px), активна `bg-ink text-background` + `aria-current="page"`; стрілки — `aria-label`.

### Stat tiles (`components/stats/stats-row.tsx`)

- `Card p-6`: рядок «label 14 px `text-ink-2` + іконко-чип 36 px `bg-surface-2 text-ink-3`»; значення 32 px/600 `tabular-nums` («—», якщо журнал порожній); підпис 13 px `text-ink-3`; праворуч — `Sparkline` або `ProgressRing`.

### MessageView (`components/journal/message-view.tsx`)

- `<dl grid-cols-2 sm:grid-cols-3 gap-3>`: плитки `rounded-tile bg-surface-2 px-4 py-3`, `dt` 12 px/500 `text-ink-3`, `dd` 14 px/500; поля: Кому (mono 13 px), Статус, Час (пояс), Затримка доставки, Message-ID (імітація), Кампанія.
- Причина відмовки: `rounded-tile border border-danger/30 bg-danger-soft/70 px-4 py-3 text-sm text-danger`.
- Текст листа: overline 12 px uppercase + `<pre class="… font-sans text-[15px] leading-relaxed whitespace-pre-wrap">` у плитці `bg-surface-2`, `max-h-80 overflow-y-auto`.

---

## Style Guidelines

**Style:** Bento Box Grid (Apple-style soft UI, minimal SaaS)

**Do:**
- Тримати сітку: картки лише в комірках `grid-cols-1 md:grid-cols-6 xl:grid-cols-12`, рівні проміжки 16 px.
- Використовувати токени: колір → `text-*`/`bg-*`/`border-*`, тіні → `shadow-soft`/`shadow-soft-lg`/`shadow-ring`, радіуси → `rounded-card`/`rounded-tile`/`rounded-control`/`rounded-full`.
- Ієрархію всередині картки будувати за схемою `CardHeader` (іконка → назва 17 px → опис 14 px) і плитками 18 px.
- Числа — `tabular-nums`; ідентифікатори, e-mail, код — `font-mono`.
- Статус — бейджем з іконкою й словом, не кольором.

**Pattern для сторінок застосунку:** липка шапка → hero-рядок → bento-сітка (статистика → основна дія → довідка → журнал) → футер із службовими посиланнями. Сторінки помилок — центрована картка `max-w-lg p-8` з іконкою, заголовком 24 px і однією кнопкою.

---

## Motion / Рух

- **Рівень:** Subtle (3/10). Єдині рухи — станні переходи: hover/focus/pending. Анімацій появи (scroll reveal, parallax, stagger) немає і не потрібно.
- **Тривалість і easing:** 200 мс `ease-out-quart` для кнопок, контролів, hover карток; 150 мс для рядків таблиці; 700 мс для кільця прогресу; `animate-spin`/`animate-pulse` для pending/скелетона.
- **Reduced motion:** `prefers-reduced-motion: reduce` вимикає плавний скрол і зводить тривалість transition/animation до 0.01 мс; перемикання теми — `disableTransitionOnChange` у next-themes.

---

## Accessibility / Доступність (як реалізовано)

- [x] `lang="uk"`, `themeColor` для світлої/темної теми, `<title>` і `robots: noindex`.
- [x] Контраст тексту ≥ 4.5:1 в обох темах (розраховано за WCAG): мінімум у світлій темі — 4.66:1 (`ink-3` на `background`), у темній — 5.53:1 (`ink-3` на `surface-3`); бейджі статусів ≥ 4.83:1. Нюанс: декоративні іконки в `icon-tile` (`text-primary` на `primary-soft`) мають 4.48:1 у світлій і ≈2.9:1 у темній темі — вони `aria-hidden` і завжди продубльовані текстовим заголовком; кандидат на покращення (світліший `primary` для іконкових плиток у темній темі).
- [x] Фокус: глобальний `:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px }`; інтерактивні компоненти — `focus-visible:outline-none focus-visible:shadow-ring` (кільце 1.5 px + ореол 5 px); невалідні — `shadow-ring-danger`.
- [x] Форми: `<label for>`; `aria-describedby` з'єднує поле з hint і інлайн-помилкою (`role="alert"`); `aria-invalid`; зведення помилок `role="alert"`, `tabIndex=-1`, отримує фокус і містить посилання на поля; форма `noValidate` — джерело істини сервер.
- [x] Діалог: нативний `<dialog>` + `showModal()` (фокус, Tab-trap, Esc, повернення фокусу), `aria-labelledby`.
- [x] Іконки: декоративні SVG `aria-hidden="true"`; кнопки без видимого тексту мають `aria-label` («Закрити», «Очистити форму», «Вилучити …», «Очистити пошук», перемикач теми).
- [x] Live regions: `aria-live="polite"` для індикатора стану; `role="status"` для банера успіху.
- [x] Таблиця: `sr-only` caption, `scope="col"`, `<time dateTime>`; дія «відкрити лист» доступна з клавіатури через `<button>` у клітинці теми.
- [x] Touch targets: 44 px — основні елементи введення/відправки (`Input` h-11, кнопка відправки `lg`, кнопка очищення форми `size-11`); 36–40 px — вторинні контроли; 24–32 px — компактні (видалення чипа, `sm`-кнопки, очищення пошуку) — кандидат на збільшення.
- [x] Типографіка: мінімум 12 px, `text-wrap: balance/pretty`, `tabular-nums`.
- [x] Мобільний: підписи навігації приховані `< sm` (лишається іконкова навігація); таблиця прокручується всередині картки, без горизонтального скролу сторінки.

---

## Anti-Patterns (Do NOT Use) / Чого уникати

- ❌ **Emoji як іконки** — лише `lucide-react`.
- ❌ **Жорсткі одношарові тіні** (`0 4px 6px rgba(0,0,0,.1)`, кольорові світіння, `box-shadow` зі `spread`) — тільки двошарові `--shadow-soft*`.
- ❌ **Сирі hex у компонентах** — лише токени (винятки — бренд-знак і `bg-mesh`, див. «Color Palette»).
- ❌ **Статус лише кольором** — завжди іконка + текст.
- ❌ Нові акцентні кольори (фіолетовий, помаранчевий тощо) поза `bg-mesh`; градієнти на кнопках і картках.
- ❌ Текст менше 12 px; вага 700; `uppercase` без `tracking-wide` для довгих рядків.
- ❌ Hover, що зміщує макет (scale/translate на контейнерах, зміна розміру), — дозволений лише `active:scale-[0.98]` кнопок і `card-hover` −2 px.
- ❌ Scroll-reveal, parallax, автозапуск анімацій; будь-який рух без `prefers-reduced-motion` fallback.
- ❌ `outline: none` без заміни (`shadow-ring`), `dangerouslySetInnerHTML`.
- ❌ Радіуси поза системою (окрім one-off 14/20/28 px), рамки товщі за 1 px, непрозорі «сірі» фони полів замість `bg-surface-2/70`.
- ❌ `cursor-pointer` на неклікабельних картках.

---

## Pre-Delivery Checklist / Чекліст перед здачею

- [ ] Усі кольори — токени; нові значення додано в обидві гілки `:root` / `.dark` і перевірено на контраст ≥ 4.5:1 (текст).
- [ ] Розміри тексту — зі шкали (12/13/14/15/16/17/18/20/24/32/36–48 px), числа `tabular-nums`.
- [ ] Радіуси: 24 / 18 / 14 px або піґулка; тіні — `shadow-soft` / `shadow-soft-lg`.
- [ ] Іконки — `lucide-react`, `aria-hidden`, кнопки без тексту мають `aria-label`.
- [ ] `cursor-pointer` на усьому клікабельному; hover-стан з переходом 150–200 мс `ease-out-quart`.
- [ ] Видимий фокус (`shadow-ring`), `aria-describedby` для полів із помилками/hint.
- [ ] `prefers-reduced-motion` не зламано; layout не стрибає при hover.
- [ ] Перевірено 375 / 768 / 1280 px: одна колонка → 6 → 12; нічого не обрізано, немає горизонтального скролу сторінки.
- [ ] Світла й темна тема: елементи з `bg-surface-2/70` та напівпрозорі межі виглядають коректно на `bg-mesh`.
- [ ] Нічого не приховано під липкою шапкою (якорі з `scroll-mt-*`, `scroll-padding-top: 5.5rem`).
