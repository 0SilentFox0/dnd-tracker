# F1 (повторний): межа CORE↔SYSTEMS (main 2a74f548e, 2026-12-03)

База: `2026-11-28-audit-slices/F1-boundary.md` (main 8e5a03984). Метод той самий: сканери `scripts/shared/system-ratchet.ts` у режимі звіту (через тимчасовий скрипт у scratchpad, без `--write`), grep, підрахунок імпортів. Тести/tsc/eslint не запускались.

## Scores

| Вимір | 2026-11-28 | Now | Why |
|---|---|---|---|
| Якість коду межі | 7.5 | **8.0** | `as any`/`@ts-ignore` 0; `as unknown as` 12→8, `as never` 17→18 (без змін); `resolve-attack.ts` 1435 рядків розбито на `resolve-attack/{melee 404,ranged 328,setup 266}`; файлів >500 у зоні межі 7→2 (`system-ratchet.ts` 770, `types-combat.ts` 538); ключі system-ns у ядрі 0 |
| Декомпозиція | 7.0 | **7.5** | є публічний kit (`lib/utils/battle/kit`, `lib/server/systems/kit`) + ratchet `system-core-imports` (ALLOWED_ROOTS); схеми баз винесено в `prisma/schema/systems/*.prisma`; але wfrp далі моноліт (44 106 рядків, 0 аддонів), d20-теки ще в ядрі |
| Дублювання | 7.0 | **7.0** | не міряли нового; I5 (дубль форми ext skilltrees у d20) і M1 (два механізми стану модуля) лишились |
| Розділення core↔systems | 7.0 | **8.0** | I1 закрито (0 ключів owned-ns, скан `scanOwnedNamespaceUses`), vocab-сканер додано (110 влучань/43 файли під ratchet), Fortune/Fate/коди помилок/hpTerm з ядра пішли, surface 967→940, schema 3→1, ріст ratchet-ів ловить `ratchets:vs-main`; лишилось: contentKinds/Career/Background як статичний union у ядрі, `pLair`, d20-теки |

## Baseline findings status

| # | Знахідка | Статус | Evidence |
|---|---|---|---|
| I1 | Ядро пише ключі owned-ns (21 у 10 файлах) | **закрито** | grep `battleD20.\|lairLog.\|moraleLog.\|inspirationLog.\|retaliationLog\|skillTree.placement` у `lib components app types` = 0; сканер `scanOwnedNamespaceUses` (`system-ratchet.ts:586-621`) повертає `[]` |
| I2 | Словник wfrp в ядрі (Fortune/Fate/Sin, 49 кодів, log-типи, `fateMax`) | **здебільшого закрито** | `types/characters.ts`, `lib/schemas/out-of-combat.ts`, `lib/server/characters` — 0 влучань fortune/fate; `api-errors.ts` — 0 кодів `CAREER_/MOMENTUM_/NO_FORTUNE/CORRUPTION_/ADVANCE_OUT`; `resources/edit.ts:15-28` приймає `pools: ResourcePoolSpec[]` замість `fateMax`; `character-log.ts:19-21` `ModuleVocabId<'characterLogTypes'>`; `vocabTokens` у сканері (`:363`), baseline `system-vocab-exempt.json` 110/43 (токени fortune,fate,corruption,career,momentum,…). Лишок: 110 влучань, у т.ч. `careers` route (`app/api/campaigns/[id]/careers/*`), `lib/constants/import-aliases/kinds/careers.ts` (9), `lib/cache/tags.ts` (6) |
| I3 | Таблиці систем у `core.prisma`, `CONTENT_KINDS` статичний | **частково** | моделі Career/CareerBase/Background/Skill/MainSkill тепер у `prisma/schema/systems/{wfrp,d20,skilltrees}.prisma`; `MODULE_MODELS` виводиться з `meta.contentTables` (`system-ratchet.ts:403-413`, 4 meta). `CONTENT_KINDS` = згенерований блок `<systems:generated>` (`lib/constants/content-kinds.ts:1-15`), але далі статичний union у ядрі; `CORE_TABLES_BEFORE_MODULES` не перевіряв |
| I4 | Surface не знижується / `--write` без захисту | **закрито (з нюансом)** | surface code 967→940 (203→207 файлів), schema 3→1 (`BattleParticipant.morale`); `writeSnapshots` через `ratchet-growth.ts` + `--allow-growth`; `pnpm ratchets:vs-main` (`package.json:20`) у pre-push. Нюанс: messages 158→162 (+4: `deathSaveAdvantage` en/uk), `pLair` у `lib/utils/battle/dm-tools/catalog.ts:25,84` лишився |
| I5 | d20 читає ext skilltrees з дубльованою формою | **лишилось** | `systems/d20/server/balance.ts` читає `progress.levels`/`magicMainSkillIds` з контексту skilltrees; `powerParts` ніде не існує |
| I6 | Немає публічної поверхні ядра для логіки | **частково** | є `lib/utils/battle/kit/index.ts`, `lib/server/systems/kit/index.ts`; `system-core-imports.ts` (ALLOWED_ROOTS) + ratchet `system-core-imports-exempt.json` 378 імпортів/177 файлів поза kit. Різних шляхів ядра з systems/: 399→376 (імпортів 2476) — тобто міграція на kit лише почата |
| I7 | wfrp — моноліт, `resolveAttackCore` 629 | **частково** | `resolve-attack/` розбито (найбільший 404), Q2-1 «усі функції >120 розбито»; але wfrp 39 520→44 106 рядків, 0 аддонів, всі 11 аддонів `requires: d20` |
| M1 | 2 механізми стану модуля в d20 | **лишилось** | `registerD20Ext` у `systems/{deathsaves,offhand,inspiration}/rules/*` і `D20_STATE.extend` у lair/retaliation/morale |
| M2 | `unitstacks` порожній | **частково** | `systems/unitstacks/index.ts` усе ще `defineAddon(() => ({}))`, але з коментарем-TODO і списком точок; у пресеті `homm` (`systems/homm/meta.ts:16`) |
| M3 | wfrp preset називає d20-секції | **закрито** | `systems/wfrp/rules/rules-preset.ts:33-42` більше не містить `morale/deathSaves/inspiration` |
| M4 | d20-теки/`d20Roll` в ядрі | **частково** | `lib/utils/battle/{d20-rider,weapon-mastery}` пішли (rider у `systems/d20/rules/rider`); лишились `proficiency` (103 рядки), `saves` (214), `concentration` (54), `death-saves` (3); `d20Roll` 161→40 згадок; `damageModel === '5e'` у ядрі 0 (лише `systems/d20/rules/damage-model.ts:7`) |
| M5 | Приховані розрізнювачі (`hpTerm`) | **закрито** | `hpTerm` у `lib components` = 0; `percentile` не перевіряв окремо |
| M6 | d20-дефолти секцій у ядрі | **не перевірялось** | — |
| M7 | Парсери слотів без перевірки | **не перевірялось** | — |
| M8 | Тонкі оболонки видів систем у ядрі | **не перевірялось** (контент-види далі в `CONTENT_KINDS`) | — |
| M9 | Модульні імена контракту (`OffHandRules`, `lair`) | **лишилось** (не перевірялось повторно) | — |
| M10 | `as never` ×6 на Zod-формах | **лишилось** | `as never` у systems 18 (було 17) |
| M11 | Застарілий розділ Ratchet у rule-systems.md | **закрито** | `docs/architecture/rule-systems.md:134,150` описує vocab, core-imports, `--allow-growth`, `ratchets:vs-main` |
| M12 | Аддони ходять у глибокі шляхи d20 | **не перевірялось** | — |
| Maze поза реєстром | — | **без змін, чисто** | у `lib/utils/battle`, `components/battle` лише `modes/`/`maze/`; у `lib/server/battles` — `list-cards.ts:28,49,66` (`maze: boolean` у картці) і `mutations/move/maze-move.ts` (теки мутацій дозволені ratchet-ом `battle-core-no-mode`) |

## New findings

### Important
- **N1. `system-core-imports` baseline (378/177) — це вже новий борг, а не кінець.** kit створено, але більшість імпортів systems→ядро (376 шляхів) досі повз нього; без плану зменшення ratchet лише фіксує стан. `scripts/shared/system-core-imports.ts:17-25`, `ratchets/system-core-imports-exempt.json`.
- **N2. Vocab-ratchet знизився лише 434→392→110 за рахунок скану конкретних токенів; токен `channel` давав хибні спрацювання (rule-systems.md:134), рішення власника не зафіксовано** — звітність по `vocab` занижена/неточна.

### Minor
- `wfrp` 44 106 рядків (+4.6k після 11-28), жодного аддона: `systems/wfrp/rules/{corruption,downtime,advancement,...}` — кандидати на модулі.
- `scripts/shared/system-ratchet.ts` 770 рядків (було 566) — сам сканер став >500 (ліміт файлу плану).
- `lib/utils/rules/systems/types-combat.ts` 538 (було 448).
- messages-ratchet виріс на 4 ключі (`deathSaveAdvantage` у `abilityEditor`/`abilityRegistry`), хоча ratchet нібито «лише падає» — `ratchets:vs-main` порівнює розмір файлу, а не суму (файл у цілому +4 рядки: ріст має бути або з трейлером `Ratchet-growth:`, або пропущено).

## Metrics (було → стало)

| Метрика | 11-28 | 12-03 |
|---|---|---|
| `scanImporters` | 0 | 0 |
| `system-imports-exempt.json` | `[]` | `[]` |
| literals (файлів/влучань) | 3/7 | 3/7 (усі `scripts/db`) |
| module-queries | 4/11 | 4/11 (`scripts/db`) |
| surface code (файлів/влучань) | 203/967 | 207/940 |
| surface schema | 3 | 1 |
| surface messages | 158 | 162 |
| ключі owned-ns у ядрі | 21/10 файлів | 0 |
| vocab (сканер) | не було | 110/43 файли |
| core-imports поза kit | не було | 378/177 файлів |
| різних шляхів ядра з systems/ | 399 | 376 (2476 імпортів) |
| коди помилок wfrp в `api-errors.ts` | 49 | 0 |
| `d20Roll` у ядрі | 161 | 40 |
| d20-теки в `lib/utils/battle` | 6 | 4 (proficiency, saves, concentration, death-saves) |
| `as any`/`@ts-ignore` в systems | 0 | 0 |
| `as unknown as` / `as never` | 12 / 17 | 8 / 18 |
| рядків wfrp / d20 / skilltrees | 39 520 / 11 867 / 7 186 | 44 106 / 14 033 / 7 568 |
| файлів >500 (systems+контракт+сканер) | 7 | 2 (system-ratchet 770, types-combat 538) |
| цикли | 0 | не перевірялось (ratchet `import-cycles-baseline`) |

Не перевірено: зелені ratchet-тести на HEAD; рантайм wfrp без d20-ключів; M6–M9, M12; точні лічильники «wfrp-слів» поза сканером.
