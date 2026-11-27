# Промпт для нової сесії: закриття епіку UX-аудиту (хвиля 6 + хвости + пуш)

Модель: Opus лише для spec 2.15 і фінального рев'ю; виконання, гейти, живий прогін — Sonnet-субагенти. Розмова українською. Головну теку `/Users/silentfox/Work/dnd-tracker` не чіпати (на `main` там інші сесії; мердж у `main` — у тимчасовому worktree або ff з неї лише якщо вона чиста й на `main`, див. пам'ять `feedback-shared-checkout`).

## 0. Стан (2026-11-28)
- Хвиля 5 влита ff у локальний `main` 7079e0ad5 (не запушено).
- Хвиля 6 — гілка `fix/ux-audit-w6`, worktree `../dnd-tracker-ux6` (від `main` 7079e0ad5): 8.9 дзвоник, 2.16 текстовий слайд, 8.10 нотатка ДМ (міграція `20261228000000_acquaintance_dm_note`). Specs `docs/superpowers/specs/2026-11-28-*`, план `docs/superpowers/plans/2026-11-28-ux-audit-wave6.md`.
- Після мерджу: tsc і cycles зелені; повний набір дав 5 падінь — виправлено (перевірено лише окремими файлами), lint виправлено. Opus-рев'ю: 0C/2I/4M — усе виправлено комітом «fix(w6): review findings» (NotificationsSync тепер один раз у `app/layout.tsx` через `NotificationsSyncGate`, `useMarkRead` інвалідовує `notificationKeys.all`, `setCover` зберігає `kind:'text'`, `TextSlideView` ≤ text-3xl, `listUnread` фільтрує за членством). **Після цього коміту гейти ще не прогнані.**
- Worktree `../dnd-tracker-ux6-g1..g3` і гілки `fix/ux-audit-w6-g1..g3` — видалити.

## 1. Гейти хвилі 6 (у `../dnd-tracker-ux6`)
Перед кожним важким запуском `ps -Ao pid,pcpu,command -r | grep -E "vitest|eslint|tsc"` — ніколи паралельно з іншими.
`pnpm exec prisma generate`; `NODE_OPTIONS=--max-old-space-size=10240 pnpm exec tsc --noEmit -p .`; `pnpm test:run > $CLAUDE_JOB_DIR/tmp/test.log 2>&1` (потім `grep -E "Test Files|Tests |FAIL"`); `pnpm cycles`; `pnpm ratchet:ui-scale`; `pnpm lint:dirs --changed main`. Перевір, що `app/layout.tsx` лишився статичним для лендингу (кореневий layout не читає cookies/headers; `NotificationsSyncGate` пропускає `STATIC_PUBLIC_PATHS`).

## 2. Хвости епіку (план `docs/superpowers/plans/2026-11-27-ux-audit-fixes.md`)
- **4.10 ◐** мобільний бій: мапа fit-to-width на телефоні (`fitAllCamera` + `MIN_TAP_CELL_PX`, `useCameraFollow`), тап-цілі ≥44px уже є. Прочитай `docs/architecture/battle.md` / map-modes. Невеликий фікс у тій самій гілці (Sonnet).
- **2.15** UI імпорту сценарію (зараз не існує). Спершу коротка spec (≤1 стор., reuse: наявний імпорт сторінок сценарію/`scripts`, AI-пропозиції, `docs/architecture/` сценарію) і 1–3 питання власнику через AskUserQuestion (формат: Markdown/текст/docx? куди — нова сторінка чи розділи?). Якщо власник скаже «не зараз» — залиш пунктом у STATUS.
- **П9** (демо англійською) — **не робити**, відкладено до редизайну демо за рішенням власника; лише лишити в STATUS.
- Записи «Що нового» для 4.10/2.15, якщо user-facing (`lib/onboarding/whats-new.ts` + `whatsNew.<id>` uk/en).
Після хвостів — повторити гейти з п.1 (тести: `pnpm test:changed main`, повний набір — один раз у самому кінці).

## 3. Живий прогін
`pnpm build:local` (з `NODE_OPTIONS=--max-old-space-size=10240`) + `RATE_LIMIT_ALLOW_MEMORY=1 pnpm exec next start -p 3100` у фоні. Власник логіниться у вікні Chrome-розширення (порт лише 3100). Для вигляду гравця явно попроси акаунт гравця (пам'ять `reference-test-accounts`) або створи тимчасову кампанію «ТЕСТ ux6», де другий акаунт — гравець. Перевіряє субагент Sonnet (JS/текст, зменшені скріншоти, 390px через same-origin iframe):
- дзвоник у ДМ і гравця: лічильник, «Зараз» (бій/показ), події, «Позначити все», рядок «Що нового» відкриває діалог; лічильник падає після відкриття аркуша; підписка Pusher не перепідписується при навігації (Network: один auth POST на `private-notify-*`).
- текстовий слайд: ДМ додає «Текст», показує — гравець бачить синхронно; обкладинка з текстовим слайдом без подвійного заголовка; мініатюри в колоді/сценарії.
- нотатка ДМ: ДМ бачить у картці; у гравця немає ні в UI, ні в мережевій відповіді `GET /api/campaigns/<id>/acquaintances` (ключа `dmNote` немає).
- 4.10 на 390px; 2.15 — якщо зроблено.
Тестові сутності «ТЕСТ ux6» видалити скриптом по локальній БД і підтвердити запитом (0 рядків).

## 4. Мердж і пуш (власник уже дав доручення запушити в `main` після зелених гейтів і живого прогону)
- Мердж `fix/ux-audit-w6` у `main` (main має 7079e0ad5 + те, що з'явилось від інших сесій; якщо `origin/main` пішов уперед — спершу `git fetch` і мердж `origin/main`, конфлікти: поведінка з хвилі, токени шкали з main). Повний `pnpm test:run` + `tsc` на результаті мерджу.
- `git push origin main`. Міграція `dmNote` застосується на проді під час білда Vercel з `main` — після деплою перевір колонку (`DIRECT_URL`, лише читання) і що деплой Ready.
- Якщо щось червоне або неоднозначне (конфлікти в чужому коді, падіння тестів не з цієї хвилі) — зупинись і спитай власника, не пуш.

## 5. Закриття
- `docs/STATUS.md`: хвиля 6 + хвости, прод-кроки; ✅ у плані аудиту (8.9, 8.10, 2.16 текстовий слайд, 4.10, 2.15 або причина), рядок 6 у таблиці хвиль.
- `git mv` specs/plans епіку в `docs/archive/superpowers/` у коміті закриття (за правилом CLAUDE.md, якщо епік закрито).
- Пам'ять `project-ux-audit-2026-11-27`: епік закрито, коміт, деплой. Прибрати worktree `../dnd-tracker-ux5`, `../dnd-tracker-ux6`, `../dnd-tracker-ux2` (якщо гілка в main) і їхні гілки.
- Контекст ~150k — зупинись і дай промпт на продовження.
