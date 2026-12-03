# Покриття здібностей — Частина 8b: переміщення, режими руху, зникнення з мапи

Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` (розділ «Частина 8b»). Аудит: `docs/superpowers/research/2026-11-28-content-gaps/` + `verdicts.json`. Гілка `feat/ability-coverage-p8b` від tip 8a (f0b2c0688) — 8a ще не змерджена, 8b спирається на її бар'єри/стіни.

## Межі

Входить: примусовий рух (away/toward/toCell, телепорт цілі), телепорт себе з дальністю й пасажиром, режими руху як ефекти, зникнення з мапи (banish/ethereal/engulfed) з поверненням, Grim DT.

Не входить (рішення власника 2026-12-03):
- **`restraint.objectHp`** (Web, Ettercap Web Strand) — відкладено у хвости; Web лишається на `escapeDc`, рядки BREAKABLE_RESTRAINT — PARTIAL.
- Міжпланові телепорти (Plane Shift, Teleport, Teleportation Circle, Transport via Plants, Word of Recall — EXTRADIM_TELEPORT) → Частина 10.
- Вертикаль/вісь z (Reverse Gravity, FORCED_MOVEMENT_VERTICAL) — немає висоти на мапі, лишається PARTIAL.
- Рельєф «вода/стіна для лазіння» — `climb`/`swim` лише статуси (видимі фільтрам), без вартості клітинок.

## Перевикористання

- Примусовий рух: ефект `push` (`schema/effects.ts` `PushSchema`, `registry/effects/push.ts`), крокування `grid/push.ts` (`pushAway`, `edgeBlocks`, `canStand`), `hazardUnder`/`hazardHit`, `movedEvent({forced:true})` (`engine/core/event-builders.ts`).
- Бар'єри 8a: `barrierStepper` (`spell/zone-barrier.ts`) — тепер і для примусового руху.
- Телепорт: `teleportSelf` (`spell/cast/move-self.ts` `teleportTo`, `params.aim`), fx-архетип `teleport`.
- Рух: `grid/path.ts` (`baseMovement`, `movementBudget`, `searchPaths`), прапори `ignoreDifficultTerrain`/`passesWalls` (`edges.ts`), статблок `battleData.movement.{fly,climb,swim,hover}`, читач у `spell/target-filter.ts`.
- Позамапний стан: `ActiveEffect` + `removeEffects`, помічники `participant/reserve.ts` (фільтри `occupancy`, `fog-view`), втеча `systems/d20/rules/actions/grapple/escape.ts` (`escapableEffect`, `escapeAgainstDc`), концентрація/тривалості — наявні.
- Редактори: `components/spells/form/effects/editors/TeleportSelfEditor.tsx`, `AbilityListEditor` (поля з реєстру), `describe-spell-only.ts`, `registry/effects/index.ts` (`fields`/`describe`/`apply`).

Нове потрібне, бо немає тяги/переміщення в клітинку, наданих режимів руху й стану «учасник у порядку ходів, але не на мапі».

## 1. Примусовий рух — розширення `push`

`push` отримує опційні поля (старі рядки = `mode:'away'`, без змін поведінки):
- `mode?: 'away' | 'toward' | 'toCell'`. `toward` — крокує до кастера, зупиняється в суміжній клітинці. `toCell` — до клітинки `aim` касту, не далі `feet` від поточної позиції цілі; без `aim` (контекст здібності без вибору клітинки) — no-op.
- `teleport?: true` — без крокування: пряме розміщення в цільовій клітинці, якщо `fits` і `isOnMap`; стіни/шлях ігноруються. Без `teleport` — покрокове з наявними зупинками.
- Покроковий рух (усі режими) перевіряє бар'єри зон 8a через `barrierStepper` — закриває відому дірку `pushAway`.
- Після руху — `hazardUnder`/`hazardHit`, `movedEvent({forced:true})`, fx `teleport` для `teleport:true`.
- Опис (`describe`) залежить від режиму; редактор — select режиму + чекбокс телепорту.

Закриває: FORCED_MOVE_PULL_THROW (Чорт ланцюга, вихор джина), FORCED_MOVEMENT_ARBITRARY (Telekinesis), телепорт іншої цілі (HOMM «Телепортація», TELEPORT_THEN_AREA solar).

## 2. Телепорт себе — `teleportSelf`

- `feet?: number` (5..1000, кратне 5) — сервер відхиляє `aim` далі за дальність (Misty Step 30, Dimension Door 500); без `feet` — як зараз.
- `passenger?: true` — головна ціль заклинання, якщо це союзник у суміжній клітинці до касту, переноситься в найближчу вільну клітинку біля точки прибуття (TELEPORT_PASSENGER — Dimension Door).
- Дальність перевіряється і в UI підсвітці, і на сервері.

## 3. Режими руху — ефект `movementMode`

- Пасивний ефект здібності `movementMode { mode: 'fly' | 'climb' | 'swim' | 'hover'; feet?: number }` (`feet` без значення = швидкість пішки); видається тимчасово через `ActiveEffect`/`grantAbility`.
- Чистий читач `movementModes(p)` (`lib/utils/battle/grid/movement-modes.ts`): статблок `battleData.movement` + ефекти через `collectModifiers`; найбільше значення на режим. `target-filter.ts` переходить на нього.
- `path.ts`: якщо є `fly` — бюджет = max(пішки, політ) через `statWithModifiers`; складний рельєф і `onMove`-шкода зон не діють. `hover` — без падіння при `IMMOBILIZED`/prone (лише прапор для фільтрів/опису). `climb`/`swim` — статуси.
- Закриває: GRANT_MOVEMENT_MODE (Fly, Gaseous Form, Alter Self; Jump — через наявний `extraMovement`), MOVEMENT_MODE (Levitate, Spider Climb, Wind Walk).

## 4. Зникнення з мапи — ефект `leaveMap`

- Ефект здібності `leaveMap { mode: 'banish' | 'ethereal' | 'engulfed'; returnTo: 'origin' | 'nearest'; duration; escape?: { ability; dc }; dot?: { amount: Amount; damageType } } + target` → `ActiveEffect` з полем `offMap` (`hostId` = кастер для `engulfed`). Окремого прапорця в `battleData` немає: стан похідний — `offMapOf(p)` (`lib/utils/battle/participant/off-map.ts`).
- `position` лишається точкою повернення. Позамапний учасник: не займає клітинок (`occupancy`), не ціль і не цілиться (крім пари «проковтнутий ↔ господар»), прихований на мапі гравців і напівпрозорий у ДМа, бейдж у списку ініціативи.
- `banish` — ходи пропускаються в `advanceTurn` (Banishment, Imprisonment, Maze; Maze — `escape: { ability:'int', dc:20 }`, BANISH_FROM_MAP у золотих драконів).
- `ethereal` — ходить і рухається, але взаємодіє лише з ефірними (Blink, Etherealness — PHASE_OUT).
- `engulfed` — позиція слідує за господарем при його русі; `dot` на початку ходу проковтнутого; вихід — дія escape (розширення `escapableEffect` на `offMap.escape`); смерть/зникнення господаря знімає ефект (ENGULF_SWALLOW, ENGULF_CARRY: Swallow, Engulf, Whelm).
- Повернення — в `removeEffects` (кінець тривалості, концентрації, втеча, смерть господаря): у `origin` (для `engulfed` — біля господаря), а якщо зайнято чи `returnTo:'nearest'` — найближча вільна клітинка (BFS від точки, з `fits`). Подія повернення → `movedEvent({forced:true})`.
- Відповіді — наявні дельти учасників; нових колонок/міграцій немає.

## 5. Редактор і i18n

Поля нових/розширених ефектів через реєстр (`fields`) і `TeleportSelfEditor`; describe-рядки в `registry/effects` і `describe-spell-only.ts`; ключі в `messages/{uk,en}/{abilityRegistry,abilityText,editors,battleLog,battle}.json`; помилки API (телепорт поза дальністю) — `api-errors.ts`. Whats-new запис + `whatsNew.<id>` в обох мовах.

## 6. Дані й метрика

- SRD: `scripts/srd/overrides/{spells,spells-utility,monster-actions}.ts` → `data/templates/srd-5.2/*.json`; Grim: `scripts/templates/grim-d100/` (DT: Falling Star, Burrow Pool, Dark Door, + Lattice Snare якщо закривається); HOMM: `scripts/templates/heroes-homm/` («Телепортація»).
- Кодуються: Misty Step (дальність), Dimension Door, Telekinesis, Thunderwave/Gust (без змін), Fly, Levitate, Spider Climb, Gaseous Form, Alter Self, Jump, Wind Walk, Banishment, Imprisonment, Maze, Blink, Etherealness; монстри: Swallow (behir, kraken, purple worm, remorhaz, tarrasque), Engulf (gelatinous cube, shambling mound), Whelm, Banish золотих драконів, Conjure Infernal Chain, Create Whirlwind (pull), Radiant Teleport.
- `verdicts.json`: прибрати закриті ключі, FULL де ключів не лишилось → `pnpm content:coverage --template srd-5.2|grim-d100|heroes-homm`, приріст у STATUS. Очікування ≈ +20–30 FULL.
- Нові uk-записи словника SRD — перекласти. Шаблони не публікуються (в кінці епіку).

## 7. Тести й ворота

- Юніти (`__tests__/` поряд): `push` toward/toCell/teleport, бар'єр зупиняє примусовий рух, старі рядки без `mode`; `teleportSelf` дальність (сервер відхиляє) і пасажир; `movementModes` (статблок + ефект, максимум), `path.ts` бюджет польоту й ігнор складного рельєфу; `offMapOf`, occupancy/таргетинг, пропуск ходу `banish`, слідування `engulfed`, `dot`, escape, повернення origin/nearest/зайнято, смерть господаря; схеми (зворотна сумісність).
- Агенти — лише точкові тести; наприкінці один повний `test:run`, `tsc`, `cycles`, `lint:dirs --changed main`, ратчети (system-surface, system-core-imports, ui-scale, scope-size, route-namespaces, openapi, statblock-guard, fields-contract).
- Документи: `docs/architecture/{abilities,battle,map-modes}.md`, `docs/STATUS.md`, епік-план.
