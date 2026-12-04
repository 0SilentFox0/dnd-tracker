# Міні-аудит 2026-12-03: «було → стало» після епіку аудиту 2026-11-28

## 1. Обсяг і метод

- База: аудит `2026-11-28-code-audit.md` (main `8e5a03984`), зрізи `2026-11-28-audit-slices/*.md`. Зараз: main `2a74f548e` (епік Q0–Q7 + хвости T1–T9 задеплоєно, `505899552`).
- Ті самі виміри (якість, декомпозиція, дублювання/reuse, межа core↔systems) і ті самі зрізи, згруповані в 5 read-only агентів Sonnet: F1, S7, F2+S1, S2+S3, S4+S5+S6. Звіти зрізів: `2026-12-03-reaudit-slices/`.
- Запускалось: `system-ratchet.ts` у режимі звіту, `pnpm cycles` (0 SCC), grep/wc, власний сканер клонів (той самий метод: вікно 12 рядків), підрахунок функцій. Не запускались тести, `tsc`, eslint і браузер.
- Застереження щодо порівнянності: частина зрізів рахувала функції >120 через TS-AST, а база — через regex-евристику. Інші набори тек теж дають розбіжність, тому числа функцій порівнюються лише за порядком величини. Розміри файлів, касти й ratchet-и порівнюються точно.

## 2. «Було → стало»

### Виміри (оцінка оркестратора; фінальна — §5)

| Вимір | 11-18 | 11-28 | 12-03 | Чому |
|---|---|---|---|---|
| Якість коду | 8.0 | 7.3 | **7.9** | Файли >500: 46 → 29, >700: 7 → 5, найбільший 1435 → 807; 0 циклів, 0 `as any`/`@ts-ignore`. Мінус: `as never` 52 → 57, `eslint-disable` 23 → 28 (у battle UI 4 → 14), ratchet-у на касти нема; `as unknown as` 59 → 55 |
| Декомпозиція | ≈8.5 | 7.0 | **8.3** | Усі god-вузли бази розкладені (див. §3); `lib/hooks/battle` 115 плоских → 10 підтек; `useBattleScene` 66 → 2 споживачі. Мінус: вершини переїхали в сусідів — `cast/outcome.ts` 753, `cast/effects.ts` 588, `resolveSpellAttack` 296, `resolveOutcome` 282, `BattleMap` 322, `useSpellBook` 311; 3 хуки >300 |
| Дублювання / reuse | 7.0 | 7.3 | **7.6** | 4 з 7 клонових пар бази зникли; `useFogCanvas`, `useUndoStack`, `useDebouncedCommit`, `FormDialog` (28 файлів), `useEscape` (22), `createStorageValue`; inline clamp 114 → 86 (ratchet 124 → 43 файли). Мінус: 5 pan/zoom-стеків, 2 камерні моделі, `setPointerCapture` у 11 файлах без `usePointerDrag`; «зняти N HP» у wfrp ×4; FeatForm/RaceEditForm, Unit Create/Edit, Counter/ReactionWindowDialog; `RestBadges` d20 ↔ wfrp |
| Core↔systems | 6.5 | 7.0 | **8.0** | Ключі чужих i18n-namespace-ів у ядрі 21 → 0 (новий сканер), словник wfrp і 49 кодів помилок пішли з ядра, моделі систем — у `prisma/schema/systems/*.prisma`, `d20-rider`/`weapon-mastery` → `systems/d20`, `'5e'` у ядрі 0, модулі → d20 лише через `systems/d20/rules/public.ts`, maze поза реєстром 0; surface 967 → 940; ріст ratchet-ів ловлять `--allow-growth` + `pnpm ratchets:vs-main`. Мінус: `CONTENT_KINDS` статичний; ядро знає morale (39 файлів); 378 імпортів ядра поза kit у 177 файлах systems; дубль форми ext skilltrees у `systems/d20/server/balance.ts`; `pLair` у `dm-tools/catalog.ts:25,84` |

**Загальна за чотирма вимірами: 7.2 → ≈7.95.** Ціль ≥8 досягнута у двох вимірах (декомпозиція, межа), у двох — ні: якість 7.9, reuse 7.6.

### Області

| Область | 11-28 | 12-03 | Головне |
|---|---|---|---|
| Бойовий рушій і сервер | 7.7 | **8.5** | `castSpell` 608 → ~80, counter-window/`run-battle-mutation`/`from-character`/`spell-targeting` розбиті на теки, `map-scene` 790 → 66; обходи `removeEffects` прибрано; інваріанти CLAUDE.md тримаються. Лишилось: 22 читання годинника, 136 функцій з ≥5 позиційними параметрами, `createSpellMutation` 188 → 204 |
| Battle UI + хуки | 7.9 | **8.4** | `MyTurnControls` 418 → 132, `ConditionsDialog` 326 → 118, `GridCalibration` 275 → 145; maze прибрано з participant-компонентів. Лишилось: `eslint-disable` 4 → 14, барель `index.ts` 145 → 195, FX — 53 функції >150 |
| World / мапи / редактор | 6.0 | **≈8.0** | `WorldMapView` 800 → 140, `useMapArtEditor` 735 → 101, `page-client` 959 → 89, `WorldFog` 558 → 171; файли >500 7 → 1 (`grid/layout.ts` 602) |
| wfrp | 6.7 | **≈7.9** | `resolveAttackCore` 629 → 17, downtime розбито з тестом, `server/index.ts` 406 → 74, файли >500 3 → 0, `createWfrpDraft` під тестом. Система росте (39.5k → 44.1k рядків), аддонів 0; `slots.ts` 420 → 460 |
| d20 + модулі | 7.0 | **≈8.4** | Функції >120 у `systems/` 26 → 2; публічна поверхня d20 з ESLint-правилом. Лишилось: `unitstacks` порожній, два механізми стану модуля, 40 приватних core-компонентів у UI модулів |
| Server / API / хуки даних | 8.6 | **≈9.0** | prisma у handler-файлах `app/api` 11 → 0 (ratchet на весь `app/api`), `ai-handlers` розбито, server-файли >500 поза battles 8 → 2. Нове: прямий prisma у 18 `page.tsx` (`app/(app)/campaigns/**`) без ratchet-у; `keys.ts` нема в 5 доменах хуків |
| Решта UI | 7.7 | **≈8.5** | `ProfileEditor` 517 → 220, `GoalList` 291 → 193, сирий `<label>` 93 → 1. Лишилось: `ScenarioGraph`, `RecipeGallery` по 267 рядків; `useCompendiumImport` ↔ `useContentImport` без спільного `useImportFlow` |

## 3. Знахідки бази: статус

| # (11-28) | Знахідка | Статус |
|---|---|---|
| 1 | Ядро пише ключі i18n систем | закрито (сканер `scanOwnedNamespaceUses`) |
| 2 | Словник wfrp у ядрі | закрито (vocab-сканер: 110 влучань у 43 файлах — ratchet-базис, `careers`-route і import-aliases лишились) |
| 3 | Таблиці систем у `core.prisma` | частково (схеми винесено; `CONTENT_KINDS` статичний) |
| 4 | Surface-ratchet не знижується, ріст мовчки | закрито механізм; surface 967 → 940, але `system-surface-exempt` 16846 → 17337 Б, `messages` 158 → 162 |
| 5 | d20 дублює форму ext skilltrees | лишилось |
| 6 | Нема публічної поверхні ядра | частково (kit `lib/utils/battle/kit`, `lib/server/systems/kit` + ratchet `system-core-imports`; 376 різних шляхів, було 399) |
| 7 | d20-механіки в ядрі | частково (6 → 4 теки: proficiency, saves, concentration, death-saves; morale в ядрі) |
| 8 | Maze поза реєстром | закрито |
| 9–13, 15, 16 | God-функції/файли | закрито; вершини частково переїхали в сусідів (§2) |
| 14 | wfrp downtime/MomentumPanel/cast-test | закрито (`useMomentumPanel` 225) |
| 17 | Обходи `removeEffects` | закрито (`fallen.ts` — на розсуд) |
| 18 | Паралельні fog/undo/камера | частково (fog, undo — спільні; камера ×2, wheel-стеки) |
| 19 | Дублі common-примітивів | закрито в основному (2 ручні Escape за ratchet-ом, локальні `clamp01`/`signed` — won't fix) |
| 20 | prisma у handler-файлах `app/api` | закрито; нове — 18 `page.tsx` |
| 21 | Плоска `lib/hooks/battle`, `BattleSceneContext` | закрито |
| 22 | Тренд кастів | лишилось/погіршилось (`as never` +5, `eslint-disable` +5) |

## 4. Що тримає оцінку нижче 8

1. **Касти й `eslint-disable` без ratchet-у** — єдиний метрик-тренд, що йде вгору (якість).
2. **Вершини god-функцій переїхали**: `cast/outcome.ts` 753, `cast/effects.ts` 588, `grid/layout.ts` 602, `api-errors.ts` 625; функції 250–360 рядків (`BattleMap`, `useSpellBook`, `useAttackActions`, `resolveSpellAttack`, великі UI-форми); 356 функцій >120 за евристикою.
3. **Reuse-паралелі**: pan/zoom ×5 і 2 камерні моделі, `usePointerDrag` відсутній, форми Create/Edit-пар, діалоги Counter/Reaction, «зняти N HP» у wfrp, `RestBadges`, import-хуки.
4. **Межа (на 8.0, але з хвостом)**: `CONTENT_KINDS`, morale у ядрі, 378 імпортів поза kit, дубль форми skilltrees, два механізми стану модуля, `unitstacks`-пустушка, surface-файл росте в байтах.
5. **Шари**: prisma у 18 `page.tsx` без ratchet-у.

## 5. Фінальна оцінка й наступний крок

Рецензент перевірив у коді (grep/wc, main `2a74f548e`): `as never` 57, `as unknown as` 55, `eslint-disable` 28 (17 з них `react-hooks/exhaustive-deps`), `setPointerCapture` в 11 файлах, prisma у 18 `page.tsx`, файлів >500 — 30 (у S7 29, різниця в межах методу). У `ratchets/` нема жодного ratchet-у на касти, suppress-и, розмір файлів чи prisma в `page.tsx`. Числа зрізів підтверджуються.

### Фінальні оцінки

| Вимір | Оркестратор | Фінал | ≥8? | Обґрунтування |
|---|---|---|---|---|
| Якість коду | 7.9 | **7.7** | ні | Розміри файлів суттєво покращились, але єдиний тренд, що росте (`as never`, `eslint-disable`), нічим не обмежений, а функцій >120 рядків лишається 356 |
| Декомпозиція | 8.3 | **8.2** | так | Усі god-вузли бази розкладені. Вершини переїхали в `cast/outcome.ts` 753 / `effects.ts` 588, лишилось 3 хуки >300 |
| Дублювання / reuse | 7.6 | **7.5** | ні | Канон fog/undo/storage/Escape/FormDialog закрив пари бази. Але 5 pan/zoom-стеків, pointer-drag ×11 і дзеркальні Create/Edit та Counter/Reaction лишились; середнє зрізів F1/S4/S3/S7 = 7.0–7.5 |
| Core↔systems | 8.0 | **8.0** | так (впритул) | 0 чужих i18n-ключів, словник під сканером, kit + ratchet-и на ріст. Запасу нема: morale в ядрі, 378 імпортів поза kit, `CONTENT_KINDS` статичний |
| **Загальна** | ≈7.95 | **≈7.85** | ні | 7.2 → 7.85 за 5 днів. Ціль ≥8 досягнута у 2 з 4 вимірів |

Розбіжності з §2:
- **Якість.** S7 ставить 7.0 (глобальні метрики), зрізи областей — 7.5–9.0 (кожен міряє свою зону, де покращення локальні). Оркестратор взяв середнє областей. Ця оцінка зважує сильніше репо-широкий тренд без ratchet-у: 7.7, а не 7.9.
- **Reuse.** 7.6 трохи щедро, бо нові клони з S7 (N2/N3) не враховані в балах областей.
- **Декомпозиція.** −0.1: F1 дає 7.5 у зоні межі, wfrp лишається моноліт 44k рядків.

### Наступний крок (рекомендовано): хвиля Q8 «якість + reuse до 8»

3 смуги з непересічними файлами, кожна у свіжій сесії. Виконавці — Sonnet, у кінці один Opus-рев'ю, один повний прогін тестів на хвилю.

1. **L1 — ratchet-и якості (S, 1 сесія).** Новий shrink-only ratchet `{file: count}` на `as never` / `as unknown as` / `eslint-disable`, плюс `file-size-exempt` (>500) і `page-no-prisma` для `app/(app)/**/page.tsx`. Чистка до ≤45 `as never` і ≤20 `eslint-disable`: переглянути 17 `exhaustive-deps`, `as never` замінити типізованими хелперами.
2. **L2 — вершини декомпозиції (M, 1 сесія).** Розбити `lib/utils/battle/spell/cast/outcome.ts` (`resolveSpellAttack` 296) і `cast/effects.ts` на кроки. `useSpellBook`, `useAttackActions` (разом із клоном `useAttackWizard`) і `useBattleMapEditor` довести до <300 рядків.
3. **L3 — reuse (M, 1–2 сесії).** Додати `usePointerDrag` у `lib/hooks` і перевести на нього ≥8 з 11 файлів. Звести pan/zoom до одного примітива камери (5 → ≤3). Спільний шар для Create/Edit-форм (Feat/Race, Unit) і `WindowDialog` для Counter/Reaction. Хелпер «зняти N HP» у wfrp, `RestBadges` — у kit.

Критерій закриття: ratchet-и в `RATCHET_TESTS`, `as never` ≤45, `eslint-disable` ≤20, 0 хуків >300, файлів >500 ≤25, pan/zoom ≤3, pointer-drag ≤3 ручних. Очікуваний результат: якість ≈8.1, reuse ≈8.0, загальна ≈8.1. Обсяг: 3–4 сесії, ~1 Opus-рев'ю.

### Свідомо відкладено

- **Межа понад 8.0.** Динамічний `CONTENT_KINDS`, винесення morale з ядра, 378 імпортів поза kit — великий епік. Імпорти поза kit скорочувати попутно через наявний ratchet `system-core-imports`.
- **356 функцій >120 у формах** (`SpellForm*`, `ChoicesEditor`, `LimitsSection`). Це лінійний JSX з низьким ризиком, різати при наступному дотику до фічі.
- **Розбиття `api-errors.ts` (625) за доменами і wfrp-аддони.** На оцінку майже не впливають; лишити для окремих фіч.

## 6. Перерахунок після хвилі Q8 (2026-12-04)

Короткий перерахунок якості й reuse, не новий аудит. Main `84176436e` + `bfa402f6c`. Числа звірено з `ratchets/*.json` і `git grep` (теки `lib components app systems`, без тестів). Сирий grep дає 31 `as never`, бо рахує й коментарі; ratchet рахує 29.

| Метрика | Ціль | Стало |
|---|---|---|
| Ratchet-и `type-escapes`, `file-size`, `page-no-prisma` у `RATCHET_TESTS` | так | так ✓ |
| `as never` | ≤45 | 57 → **29** ✓ |
| `eslint-disable` | ≤20 | 28 → **18** ✓ (7 `exhaustive-deps` з динамічними deps, 4 `set-state-in-effect` з причинами) |
| `as unknown as` | ratchet | **55** (без змін, лише заморожено) |
| Хуки >300 | 0 | 3 → **0** ✓ |
| Файли >500 | ≤25 | 30 → **25** ✓ (`outcome.ts` 752 → 177, `effects.ts` 587 → 221) |
| prisma у `page.tsx` | ratchet | 18 → **3** ✓ |
| Pan/zoom-стеки | ≤3 | 5 → **2** ✓ (`usePanPinch`; `usePuzzleDrag` не камера) |
| Ручний `setPointerCapture` | ≤3 | 11 → **3** ✓ (`usePanPinch`, `ArtStampsLayer`, `GridHit`); `usePointerDrag` використовують 7 файлів |
| Повний `pnpm test:run` | зелений | 25738 passed, 5 падінь у 4 файлах поза хвилею (таймаути 5 с під навантаженням і один каскад), окремо 21/21 |

| Вимір | Було (§5) | Стало | Обґрунтування |
|---|---|---|---|
| Якість коду | 7.7 | **8.1** | Тренд, що ріс, зупинено ratchet-ами й повернуто нижче рівня 11-18. `as unknown as` 55 не чистили. Функцій >120 у формах так само ≈350. Таймаути під навантаженням означають, що повний прогін не стабільно зелений |
| Декомпозиція | 8.2 | **8.4** | Вершини `cast/*` і три хуки розкладено, функції ≤120. wfrp лишається монолітом |
| Дублювання / reuse | 7.5 | **8.0** | Є `usePointerDrag`, один жестовий примітив камери, `WindowDialog`/`OfferCard`, `UnitFormPage`, `AbilityFormActions`, `RestPills` у kit, `loseWounds`. Лишились окрема viewBox-математика графа, пара Feat/Race Create↔Edit, `useCompendiumImport` ↔ `useContentImport` |
| Core↔systems | 8.0 | **8.0** | Хвиля межу не зачіпала. `loseWounds` дав `system-core-imports` −4 |
| **Загальна** | ≈7.85 | **≈8.1** | Ціль §5 досягнута: усі 4 виміри ≥8, межа впритул |

### Що лишилось (наступна хвиля)

- **Касти `as unknown as` (55, 47 файлів).** Більшість у draft-route-ах `app/api/.../characters` і JSON-колонках. Потрібні типізовані парсери замість кастів; ціль ≤35.
- **Стабільність повного прогону.** 4 файли падають за таймаутом 5 с під навантаженням. Треба підняти таймаут точково або прибрати важкий setup, щоб повний `test:run` був детерміновано зеленим.
- **Залишки reuse.** Математику viewBox графа (`utils/scenario/graph/viewport.ts`) звести з `viewport-math.ts`; зробити спільний `useImportFlow` для двох import-хуків. Пару Feat/Race зливати лише разом зі зміною UX.
- **Межа понад 8.0** (відкладене з §5): `CONTENT_KINDS`, morale у ядрі, 378 імпортів поза kit.
- **Довгі функції форм (≈350 >120).** Різати при дотику до фічі, а не окремою хвилею.
