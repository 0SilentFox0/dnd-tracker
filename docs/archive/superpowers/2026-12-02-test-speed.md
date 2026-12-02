# Прискорення повного прогону тестів

Гілка `perf/test-speed` (worktree `../dnd-tracker-testspeed`). Ціль: `pnpm test:run` за 2–3 хв локально (12 ядер) без втрати покриття.

## Заміри «до» (main fea470e45, 2026-12-02)

| прогін | файли / тести | wall | CPU user+sys | setup | import | tests |
|---|---|---|---|---|---|---|
| повний | 3410 / 25 024 | 740 с* | 4303 с | 5221 с | 1572 с | 468 с |
| вранці (тиха машина) | 3393 / ~24.9k | 482 с | — | 3186 с | 1128 с | 319 с |

\* load average 29–35 (паралельно CS2 ≈400% CPU + `tsc` іншої сесії) — wall викривлений, порівнюємо за CPU.

**Причина.** `isolate: true` у vitest 4 перед кожним файлом скидає всі вихідні модулі, тож `vitest-setup.ts` заново імпортує `lib/utils/rules/systems/registry` (13 модулів систем, d20/wfrp) — ≈0.9 с на файл. Самі тести — ~10 % часу.

## Експерименти

| набір | режим | CPU | wall | падіння |
|---|---|---|---|---|
| 1866 node-файлів без `vi.mock`/stub/DOM | `isolate: true` | 2124 с | 503 с | 0 |
| те саме | `isolate: false` | **197 с** | **43 с** | 0 |
| 269 happy-dom без моків | `isolate: true` | 437 с | 156 с | 0 |
| те саме | `isolate: false` | **83 с** | 64 с | 1 (DOM попереднього файлу) |
| 1544 решта (моки + DOM) | реєстр у setup | 2661 с | 467 с | 0 |
| те саме | без реєстру в setup | 1747 с (−34 %) | 354 с | 143 файли (`SystemNotInstalledError` тощо) |

## Рішення

1. **Три vitest-проєкти** у `vitest.config.mts`, класифікація автоматична — конфіг читає вміст тест-файлів:
   - `unit` — node, без `vi.mock|doMock|hoisted|unmock|resetModules|stubGlobal|stubEnv|useFakeTimers` і без `@vitest-environment`: `isolate: false`.
   - `dom` — `@vitest-environment happy-dom` без того ж списку: `isolate: false`.
   - `isolated` — усе інше (моки/стаби): як зараз, `isolate: true`.
   Новий тест із `vi.mock` сам потрапляє в `isolated` — ручних списків нема.
2. **Скидання стану на старті файлу** (setup, працює й без ізоляції): DOM (`cleanup()` RTL + `document.body`/`head`), `localStorage`/`sessionStorage`. Внутрішньофайлова поведінка не змінюється.
3. **Реєстр систем у setup — лише для `unit`/`dom`** (там він кешований на воркер). `isolated` отримує його явно: тест, якому потрібні системи, імпортує `@/lib/test/install-systems` (один рядок). Перелік файлів — ті, що впали в експерименті (≤143).
4. **Проєкт `ratchets`** (сканери репо: i18n route-scopes, cyrillic-comments, eslint-isolation, ui-layers, import-cycles, system-imports тощо) — окремий `name`, щоб `pnpm test:changed`/`test:related` їх не тягнули (`--project '!ratchets'`), а повний прогін — тягнув.
5. **Найповільніші файли** (топ-5 % = 60 % часу тестів): лише прибрати повторні дорогі обчислення (спільний скан у `beforeAll`/модульний кеш). Масові `it.each` **не** зводимо — кількість перевірок лишається.
6. **CI (опційно, окремим кроком після згоди):** GitHub Actions, `--shard=i/4`.

## Перевірка «без втрати покриття»

- кількість файлів і тестів = до (3410 / 25 024 passed, 6 skipped);
- `unit`/`dom` проходять із `--sequence.shuffle` (3 seeds) — нема залежності від порядку;
- навмисна поломка: по одному зламаному модулю для кожного проєкту (чиста утиліта, компонент, route-хендлер з моком) — відповідні тести падають;
- повний прогін на тихій машині — wall «після».

## Результат «після» (2026-12-02, та сама навантажена машина, load 20–35)

| прогін | файли / тести | wall | CPU user+sys |
|---|---|---|---|
| до | 3410 / 25 024 | 740 с | 4303 с |
| після | 3410 / 25 024 | **163 с** | **1402 с** |

Проєкти: `unit` 1833 файли (~17 с окремо), `dom` 268 (~8 с), `isolated` 1277 (~125 с, критичний шлях), `ratchets` 43. Реєстр систем явно імпортують 127 файлів `isolated`.

Перевірки: `unit`/`dom` зелені на 3 порядках (`--sequence.shuffle`, seeds 1–2 + без shuffle). Навмисні поломки (`vitest related`, стара конфігурація проти нової, однакові набори падінь): `clamp` 37/37, `responsive-dialog` 2/2, `applyDamageToTarget` 2/2, `loadOwned` 23/24 — зайве падіння у новій = `maze-pipeline` «справжня перетасовка» (seed з `Math.random`, 0/30 в обох конфігураціях при повторі — рідкісний флейк тесту, не конфіг). Мутація `NumberInput` (`Math.trunc`) не покрита ні старим, ні новим прогоном.

Знайдено попутно: `scenario.test.ts` «відновлював» `process.env.X = undefined` (рядок `"undefined"`) — у спільному воркері ламав `next.config` у наступному файлі; виправлено. vaul вставляє `<style>` у `head` один раз на модуль — скидання між файлами чистить лише `body` і атрибути `html`/`body`.

Не зроблено: п. 5 (повільні файли) — хвіст не обмежує wall (найдовший файл ~8 с при 160 с); CI — окремо за згодою. Wall на тихій машині не переміряно.

## Прогноз (до виконання)

CPU ≈ 200 (`unit`) + 90 (`dom`) + ~1300 (`isolated` без реєстру) ≈ 1600 с проти 4300 → wall ≈ 2–2.5 хв на 12 ядрах.

## Ітерація 2 (`perf/test-speed-2`, 2026-12-02)

Тиха машина не знайшлась (CS2 + інші сесії, load 10–28 упродовж усіх прогонів), тому заміри — **парні**: стара (main 8f99a9025) і нова конфігурація по черзі на тому самому навантаженні.

| прогін | load (1 хв) | wall | CPU user+sys |
|---|---|---|---|
| main #1 | 10.7 | 168.6 с | 1475 с |
| нова #1 | 19.8 | 139.1 с | 1208 с |
| main #2 | 20.8 | 186.7 с | 1625 с |
| нова #2 | 28.1 | 141.8 с | 1209 с |

Усі чотири: 25 024 passed, 6 skipped. Разом ≈ −22 % wall і CPU.

Що змінено:
1. **`isolated` 1277 → 1082 файли** (195 переїхали в `unit`/`dom`):
   - next-intl мок перемикається на файл: `enableRealIntl()` (`lib/i18n/test/next-intl-mock.ts`) замість `vi.unmock('next-intl')` у 265 файлах; скидання в `afterAll` setup. Семантика та сама: без виклику — ключі і прохідний провайдер, з викликом — справжня бібліотека.
   - `afterAll` setup: `useRealTimers`, `unstubAllGlobals`, `unstubAllEnvs`, `restoreAllMocks` → `useFakeTimers`/`stubGlobal`/`stubEnv` більше не вимагають ізоляції. `beforeAll` повертає `matchMedia` happy-dom (його перезаписує `mockMatchMedia`).
   - прибрано дублікати: `vi.mock('server-only')` (258, вже alias у конфігу), `vi.mock('@/components/hud/fonts')` (85, next/font застаблено в setup), мертвий `vi.mock('next-intl', uk-intl)` у 5 wizard-тестах (його завжди перекривав `unmock`).
   - перенесені файли, що патчили прототипи/`navigator` без відновлення, тепер відновлюють (`animations-run`, `useSoundRecorder`, `locale-providers`, `InitiativeTrack-line`).
2. **`isolated` на `pool: 'threads'`**: окремо 792 с user / 137 с sys проти 964 / 217 на forks (усі 1082 файли зелені); для `unit`/`dom` threads не дає виграшу — лишились на forks.
3. **Флейк `maze-pipeline` «справжня перетасовка»** — `memoryBattle` передає `rng: mulberry32(1)` у deps. Причина: на ~1.6 % сидів `scatter` ставив гобліна назад на (4,0) (16/1000 сидів).

Профіль `isolated` (`testModule.diagnostic().importDurations`): self-time імпортів розмазаний по графу застосунку (`lib/utils` 222 с, `lib/hooks` 89 с, `systems/wfrp` 82 с з 782 с); одиночні лідери — RTL 31 с, jest-dom 20 с, lucide-react 20 с (CJS-бандл на кожен файл). Решта `isolated` — справжні `vi.mock` (`@/lib/db` 353, `api-auth` 131, …); переведення їх на DI — окремий великий рефактор, не робили.

Перевірки: `unit`+`dom` зелені з `--sequence.shuffle.files` (seeds 11, 29) і без; навмисна поломка (uk/en `common.save`, `errorResponse` 404→410, інверсія `prefersReducedMotion`) — **125 падінь у старій і 125 у новій, набори ідентичні**.

CI: чернетка `docs/superpowers/plans/2026-12-02-ci-test-workflow.draft.yml` (в ітерації 3 перенесено в `.github/workflows/test.yml`) (4 шарди `unit/dom/isolated` + `ratchets` + `tsc` з 8 ГБ heap), шард 1/4 локально = 842 файли за 43 с. Не закомічено до згоди.

**Після мерджу з main a8464953a:** `isolated` на `threads` стабільно валив головний процес vitest (SIGSEGV/SIGABRT, 3/3 прогони; на forks той самий набір — 6974 passed). Тому `pool: 'threads'` прибрано, `isolated` лишився на forks; виграш від перенесення 195 файлів зберігся. Хвіст: повернути threads після оновлення Node (зараз 22.0.0) і знайти тригер.

## Ітерація 3 (`perf/test-speed-3`, 2026-12-02)

### Крок 1: `pool: 'threads'` для `isolated` — не повертаємо

Прогони `vitest run --project isolated --pool=threads` (load 15–90, інші сесії/CS2):

| Node | результат |
|---|---|
| 22.0.0 | SIGABRT 1/1 (ітерація 2: 3/3) |
| 22.23.5 | 2 дійшли до кінця (1 і 6 падінь — таймаути під load 70–90), 1 SIGABRT |
| 24.15.0 | 1 SIGABRT, 1 зелений, 1 таймаут (`tracks-api` «не ДМ — 403») |

Тобто оновлення Node не лікує; на forks той самий набір стабільно зелений. Що з'ясовано про тригер:
- нативні addon-и в `isolated` вантажать лише рушій Prisma (`libquery_engine`, 85 файлів) і `sharp` (30 файлів) — знайдено перехопленням `process.dlopen`; але ні ці набори окремо, ні їх об'єднання (108 файлів) на threads не падають (0/16 прогонів);
- бісекція: перша половина списку `isolated` 0/2 абортів, друга (541 файл) 1/2 — краш залежить від обсягу/накопичення, а не від одного файлу;
- перед абортом процес друкує лише `undefined`, без «FATAL ERROR»/«Check failed»; core-дамп недоступний без sudo (`/cores` — root).

Рішення: `isolated` лишається на forks. Побічно закрито дірку в моках: тести `assistant-cleanup` через незамоканий `rollupAndPrune` ходили у справжній Prisma.
