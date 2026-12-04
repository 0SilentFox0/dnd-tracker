# Q8 «якість + reuse до 8» — трекер

Джерело: §5 [звіту міні-аудиту](../research/2026-12-03-mini-reaudit.md), промпт — [2026-12-03-q8-quality-reuse-prompt.md](2026-12-03-q8-quality-reuse-prompt.md).
Числа нижче — grep на main `6e49b3c6e` (2026-12-03), без `__tests__`/`*.test.*`, теки `lib components app systems`.

## Стартові заміри

| Метрика | Зараз | Ціль хвилі |
|---|---|---|
| `as never` | 57 (45 файлів); після L1 + p8b — 29 | ≤45 |
| `as unknown as` | 55 (47 файлів) | ratchet, без цілі |
| `eslint-disable` | 28 (17 `exhaustive-deps`, 4 `set-state-in-effect`, 4 `no-restricted-syntax`, 3 інші) | ≤20 |
| файли >500 рядків | 28 (29 після p8b) | ≤25 |
| хуки >300 | 3 (`useSpellBook` 389, `useBattleMapEditor` 350, `useAttackActions` 346) | 0 |
| `setPointerCapture` (ручний drag) | 11 файлів | ≤3 |
| prisma у `app/(app)/**/page.tsx` | 18 | ratchet + перенести прості |
| pan/zoom-стеки | 5 (за звітом S7) | ≤3 |

## L1 — ratchet-и якості (S) · `refactor/q8-l1-ratchets`, `../dnd-tracker-q8-l1`

- [x] **L1-1 ratchet кастів і suppress-ів.** _(`ecbf73bc1`)_ `ratchets/type-escapes-exempt.json` `{file: {asNever, asUnknownAs, eslintDisable}}` (або три лічильники) + тест у `RATCHET_TESTS`, скрипт `--write`/`--allow-growth` через `scripts/shared/ratchet-growth.ts`; `ratchets:vs-main` бачить новий файл. Приймання: тест падає при рості в будь-якому файлі, `--write` без `--allow-growth` відмовляє при рості суми.
- [x] **L1-2 `file-size-exempt`.** _(`ecbf73bc1`, 28 файлів)_ Ratchet `{file: lines}` для файлів >500 у `lib components app systems` (без тестів і генерованих); новий файл >500 — падіння, ріст наявного — падіння. Приймання: baseline = 28 файлів.
- [x] **L1-3 `page-no-prisma`.** Тест для `app/(app)/**/page.tsx`: без `@/lib/db`/`prisma.`; прості сторінки — у loader-и `lib/server/*`, решта — у `ratchets/page-no-prisma-exempt.json`. Приймання: baseline ≤18, лише зменшується.
- [x] **L1-4 чистка `as never` ≤45.** _(`b947647b9`: 57 → 28)_ Замінити типізованими хелперами/правильними типами, без зміни поведінки.
- [x] **L1-5 чистка `eslint-disable` ≤20.** _(`b947647b9`: 28 → 18; 10 `exhaustive-deps` через `useEffectEvent`; лишились 7 із динамічними deps і 4 `set-state-in-effect` з причинами)_ 17 `exhaustive-deps`: виправити залежності або стабілізувати колбеки (`useEffectEvent`/ref), поведінку не міняти.

## L2 — вершини декомпозиції (M) · `refactor/q8-l2-decomp`

- [x] **L2-1** _(`8be6910d6`)_ `lib/utils/battle/spell/cast/outcome.ts` (752, `resolveSpellAttack` 296) → кроки: функція ≤120, оркестратор ≤80, файл ≤500. Стало: `outcome.ts` 177, `outcome-attack.ts` 464, `outcome-save.ts` 333; найдовша `rollTargetSave` 114, `resolveSpellAttack` 58.
- [x] **L2-2** _(`8be6910d6`)_ `cast/effects.ts` (587) → те саме. Стало: `effects.ts` 221 + `deal-damage.ts` 416; найдовша `applyWithOutcome` 76. Бонус _(`c49139228`)_: `flows/spell-flow.ts` 517→403 (`spell-flow-guards.ts`, `spell-payload.ts`).
- [x] **L2-3** _(`2f4566a17`)_ `useSpellBook` (389), `useAttackActions` (346, разом із клоном `useAttackWizard`), `useBattleMapEditor` (350) → <300. Стало: 208 / 299 / 291 (`spellBookView.ts`, `useSpellAutoPick.ts`, `attack-rolls.ts`, `useMapModes.ts`). `useAttackWizard` (251) — не клон: уже компонує `useAttackActions`, спільна частина вже в одному хуку; дубль кидків усередині `useAttackActions` → `attack-rolls.ts`.

Правила battle з CLAUDE.md (`removeEffects`, `applyDamageConsequences`, `advanceTurn`, `snapshotHash`) не порушувати.

Підсумок L2: файлів >500 29→26 (`file-size` baseline `f68d3d75a`); Opus-ревʼю — 0 змін поведінки, 5 нітів (3 виправлено `75e710269`); /simplify `4c2b46866`. Гейти: tsc, cycles, lint:dirs, `vitest --changed main` (7243/7244; єдиний фейл `MotionBackground.test.tsx` — flaky, поза диффом, окремо 10/10), test:ratchets, ratchets:vs-main — зелені.

## L3 — reuse (M, 1–2 сесії) · `refactor/q8-l3-reuse`

- [x] **L3-1** _(`bf4ed39a3`, `ad2763af9`, `413e36d6e`)_ `usePointerDrag` у `lib/hooks/common` → ≥8 з 11 файлів із ручним `setPointerCapture`. Стало: 8 з 11 (7 на `usePointerDrag` — `AiResizeHandle`, `ArtLightsLayer`, `ZoneVertexHandles`, `useEdgeStroke`, `useCalibrationView`, `useHeroDrag`, `usePinGesture`; `useGraphViewport` → `usePanPinch`); ручних лишилось 3 (`usePanPinch`, `ArtStampsLayer`, `GridHit`).
- [x] **L3-2** _(`bf4ed39a3`, `ad2763af9`)_ pan/zoom 5 → ≤3 навколо одного примітива камери (`viewport-math` vs `battle/camera/camera.ts`, wheel-лістенери). Стало: 2 жестові стеки — `usePanPinch` (під `useMapCamera`, `useViewport`, тепер і `useGraphViewport`) і `usePuzzleDrag` (drag фігури + wheel-поворот, не pan/zoom). Канон математики — `viewport-math.ts` (`camera.ts` бере з нього `clampAxisOffset`); viewBox-математика графа (`utils/scenario/graph/viewport.ts`) — окрема модель. Wheel-лістенери `ArtStampsLayer`/`InitiativeTrack` не чіпали (не zoom камери).
- [x] **L3-3** _(`7cf5b2242`, `3a51286be`)_ спільний шар Create/Edit-форм (Feat/Race, Unit Create/Edit); `WindowDialog` для Counter/ReactionWindowDialog. Стало: `UnitFormPage`/`UnitFormBody` (UnitCreateForm 75→28, UnitEditForm 121→73); `AbilityFormActions` — спільна панель дій у Feat/Race/Unit/Class; `WindowDialog`+`OfferCard` (Counter 141→~125, Reaction 155→~138). Feat/Race Create ↔ Edit не зливали: Create — діалог з назвою, Edit — сторінка з вкладками (злиття змінило б поведінку); хуки `useUnitCreateForm`/`useUnitEditForm` різні (мутація, sync, delete).
- [x] **L3-4** _(`2074ede78`, `ad2763af9`)_ wfrp «зняти N HP» (канон `rules/combat/direct-damage.ts`; `grapple-mutation.ts`, `steps/fumble.ts`, `miscast.ts`). Стало: `loseWounds(participants, before, amount, { rules, rng, round?, location?, applyDamage? })`; `inflictWounds` і три місця на ньому, поля ctx передаються явно (fumble — без `round`, як було); `system-core-imports` −4.
- [x] **L3-5** _(`7cf5b2242`, `3a51286be`)_ `RestBadges` d20 ↔ wfrp → компонент core-kit. Стало: `components/character-profile/rest/RestPills` у `SYSTEM_UI_KIT` (ключі типізовані з `rest.badges`, без імен систем у core); профільний `RestBadges` лишився на `HudPill` (`775d63a76`).

## Закриття хвилі

- [x] _(`bfa402f6c`)_ Ratchet-и в `RATCHET_TESTS`; `as never` ≤45; `eslint-disable` ≤20; 0 хуків >300; файлів >500 ≤25; pan/zoom ≤3; ручний pointer-drag ≤3. Стало: 29 / 18 / 0 / 25 (останній — видалено мертвий `systemUiUses` у `lib/i18n/test/route-namespaces.ts`) / 2 / 3.
- [x] Повний `pnpm test:run` один раз після злиття всіх смуг: 25738 passed, 5 failed у 4 файлах поза хвилею (таймаути 5 с під навантаженням + каскад; окремо 21/21).
- [x] _(`b6dc4be26`)_ Opus-перерахування оцінок якості й reuse у §6 звіту: якість 8.1, reuse 8.0, загальна ≈8.1.

## Оцінка вартості

| Смуга | Виконавці (Sonnet) | Ревʼю | Відносно |
|---|---|---|---|
| L1 | 2 відправлення (L1-1..3 ratchet-и; L1-4..5 чистка) | 1 Opus + 1 Sonnet re-review | S: ≈ 1 сесія, ~10–15% тижневого ліміту |
| L2 | 2 відправлення | 1 Opus + re-review | M: ≈ 1 сесія, ~15–20% |
| L3 | 3 відправлення | 1 Opus + re-review | M: 1–2 сесії, ~20–25% |
| Закриття | повний test:run + 1 Opus-перерахунок | — | ~3–5% |

Разом хвиля ≈ 50–65% тижневого ліміту; перевіряй `/usage` між смугами.

## Журнал

- **2026-12-03 L1** (`refactor/q8-l1-ratchets`, `../dnd-tracker-q8-l1`): 5/5. Opus-ревʼю 0C/0I/5M → виправлено 3 (file-size вимагає знизити запис, назва тесту, `listIntents` знову типізований `IntentStatus`), 2 без дії (зайвий `orderBy` у `character/new` нешкідливий; docs — у цьому коміті). `system-surface` +3 (назви модульних моделей переїхали зі сторінок у loader-и) — трейлер `Ratchet-growth`. /simplify пропущено (механічна смуга). Гейти: tsc, cycles (0 SCC), `lint:dirs --changed main`, `vitest --changed main` 24605 passed, `test:ratchets` 839 passed. Після злиття main (p8b) baseline перезаписано: файлів >500 — 29 (+`spell-flow.ts`), `as never` 29 (+1 у `registry/effects/index.ts`). Змерджено в локальний main (не запушено).
- **2026-12-04 L3** (`refactor/q8-l3-reuse`, `../dnd-tracker-q8-l3`): 5/5. 3 Sonnet-відправлення паралельно; гейти зловили 2 tsc-помилки, 3 моки тестів і 2 ratchet-и (`props-budget` `WindowDialog` 8 пропсів → `closeAll`-обʼєкт; `system-literals/surface/vocab` — імена систем у `RestPills`) — виправлено. Opus-ревʼю 0C/2I/5M: виправлено 2I (графу повернуто пан після pinch — опція `resumePanAfterPinch`; fumble більше не передає `round` у наслідки шкоди) і 3M (`useLayoutEffect` у `usePointerDrag`, другий палець не перехоплює чужу сесію, мертвий `exceedsDragThreshold`) → `ad2763af9`; scoped re-review Sonnet: guard сесії міг зависнути без up → нова сесія витісняє стару без capture (`413e36d6e`). Свідомо прийнято: поріг пану графа тепер евклідів (як в інших споживачів `usePanPinch`, було |dx|+|dy|); `onCancel` пін-жесту без живої сесії не викликається (Escape уже скасував). /simplify (1 агент) `775d63a76`. Файлів >500 — 26 (торкнуті файли всі <500, бонус недоступний). Гейти: tsc 0, cycles 0 SCC, `lint:dirs --changed main`, `vitest --changed main` 8840/8840, `test:ratchets` 839, `ratchets:vs-main` — зелені; `MotionBackground` окремо 10/10. Змерджено `01006fe0d`, main запушено (`84176436e`).
