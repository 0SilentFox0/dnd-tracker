# Terrain painter — частина 3: бій. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Арт-режим редактора бойових карт і setup бою малюють неперервними масками замість клітинок; механіка (blocked, sightBlocked, difficult, obscured, cover, damage) виводиться з масок; старі сцени конвертуються; бойовий генератор дає різноманітні карти.

**Architecture:** `TerrainEditor` ядра монтується в арт-режимі (`components/maps/editor/art/`) і в `GeneratorWorkbench`; стіни/двері/світло — наявні інструменти map-art поверх. Збереження — battle `PUT terrain` з `save: BattleMapSaveInput` від `deriveTerrainMechanics`. Рендер бою бере `terrain_art.baked_url`, якщо є.

**Tech Stack:** як у частині 1.

**Spec:** `docs/archive/superpowers/2026-12-17-terrain-painter-design.md` §2 «Бій»; ядро — план частини 1 (Task 5 `deriveTerrainMechanics`, Task 6 battle routes).

## Global Constraints

- Worktree `../dnd-tracker-terrain-battle`, гілка `feat/terrain-battle` від `feat/terrain-painter` після злиття ядра; файли ядра не змінювати.
- Свої межі: `lib/constants/terrain/materials/battle.ts`, `lib/utils/terrain/convert/`, `lib/utils/terrain/generate/battle/`, `components/terrain/battle/`, `terrain.battle.*`.
- Маски 16 px/клітинку; сітка квадрат/гекс — лише накладка.
- Механіка: > 50% → прапорці; рівно 50% → `base`; `cellOverrides` — пріоритет; похідні — `origin: 'art'`.
- Battle-правила CLAUDE.md: усе, що пише `battle_participants.snapshot`, пише `snapshotHash` (тут не пишемо); рух читає `difficultSet` — не дублювати.
- `battle_map_art` не видаляється; конвертація — лише в редакторі, запис тільки після «Зберегти».
- Різноманітність генератора: виправити `passes/terrain.ts` (rank-transform), `passes/scatter.ts:19` (фіксована кількість), `noise.ts:39` (2 октави).

## Review Focus

1. **Карта, що вже використовується в активному бою** — пересохранення механіки не ламає позиції: учасник на клітинці, що стала `blocked`, не зникає й може вийти (Task 3: тест «occupied cell becomes blocked → participant kept, move out allowed»; спершу подивитись, як це робить `saveMapTx` для стін).
2. **Стара сцена з невідомим кодом підлоги** — конвертація кладе `base`, не падає (Task 2).
3. **Гекс-сітка** — покриття рахується по гексах, а не квадратах (Task 3: тест на гекс-карті через `gridOf`).
4. **Генератор робить непрохідну карту** — `connectivity`/`validate` відкидають і перегенеровують (Task 5).
5. **Ручний terrain ДМ і заклинання на карті** не стираються пересохраненням (Task 3: `prevTerrain` без `origin`).

---

### Task 1: Набір бойових матеріалів

**Files:** Create `lib/constants/terrain/materials/battle.ts`; Modify `lib/constants/terrain/index.ts`; Test `lib/constants/terrain/__tests__/battle-materials.test.ts`.

- Матеріали з наявних підлог `lib/constants/map-art/materials.ts` (той самий `texture`, `anim`) + механіка: `deep-water` (`blocks`), `shallow-water` (`difficult`), `mud`/`snow-deep`/`rubble`/`undergrowth` (`difficult`), `tall-grass` (`obscured`), `lava` (`damage: { dice: '2d10', type: 'fire' }`, `anim`), `chasm` (`blocks`), `pillar-rock` (`blocks`, `blocksSight`), `thick-fog` (`obscured`, `blocksSight`).
- Таблиця `LEGACY_FLOOR_TO_MATERIAL: Record<string /* floor code */, MaterialId>` для конвертації — кожен код з `floor-codes.ts`/`materials.ts`.
- [ ] Тести: кожен легасі-код має відповідник; кожен бойовий матеріал має обидва `look`; `lava.battle.damage.type === 'fire'`. Commit `feat(terrain-battle): battle material set and legacy floor map`.

### Task 2: Конвертація старих сцен

**Files:** Create `lib/utils/terrain/convert/from-map-art.ts`; Test `lib/utils/terrain/convert/__tests__/from-map-art.test.ts`.

**Interfaces:** `fromMapArtScene(scene: MapArtScene, map: { cols; rows; grid }): { scene: TerrainScene; masks: MaskSet }` — найчастіший матеріал → `base`; решта → маски (клітинка = заливка 16×16 з м'якістю 2 px, якщо `!hardEdges`); `walls/openings/lights/ambient/blocked` → `battle.*`; штампи map-art → `stamps` (тип `legacy:<id>`, рендер наявними спрайтами `map-stamps`); невідомий код → `base`.
- [ ] Тести: 3×3 з двома матеріалами → покриття клітинок 100%/0%; стіни/двері/світло рівні вхідним; невідомий код → `base`; `deriveTerrainMechanics(fromMapArtScene(x))` дає ті ж `walls/doors/blocked`, що `deriveMechanics(x)` (регресія на фікстурах з `lib/utils/battle/map-art/__tests__`). Commit `feat(terrain-battle): convert legacy map-art scenes`.

### Task 3: Збереження механіки й рендер

**Files:** Create `lib/hooks/terrain/useBattleTerrainSave.ts`; Modify `components/battle/map/layers/MapBackground.tsx` (джерело фону: `terrain.bakedUrl ?? art.bakedUrl`), `lib/server/battle-maps/library-service/read.ts` (віддати `terrainBakedUrl`, `terrainAnimUrl`); Test `lib/hooks/terrain/__tests__/useBattleTerrainSave.test.tsx`, `lib/utils/terrain/__tests__/battle-mechanics-hex.test.ts`, розширити тести `read.ts`.

**Interfaces:** `useBattleTerrainSave(ref)` → `{ save({ scene, masks, dirtyMasks, map }) }` — рахує `cellCoverage` (для гексів — по центрах/полігонах `gridOf(map)`), викликає `deriveTerrainMechanics({ scene, coverage, prevTerrain: map.terrain })`, `composeArtSave(...)` → `battleSave` у `useTerrainSave.save`.
- [ ] Тести: гекс-карта — клітинка покриття з полігона гекса; `prevTerrain` з ручною і заклинальною клітинкою зберігаються; зайнята учасником клітинка, що стала `blocked`, не видаляє учасника (тест на рівні `saveMapTx` / активного бою — подивитись, як це обробляють стіни); `MapBackground` віддає перевагу terrain-фону. Commit `feat(terrain-battle): save derived mechanics and render terrain bake`.

### Task 4: Арт-режим і setup на масках

**Files:** Create `components/terrain/battle/{BattleTerrainEditor,CellOverridePanel}.tsx`; Modify `components/maps/editor/art/ArtPanel.tsx` (перемикає на `BattleTerrainEditor`; старий `FloorMaterialPicker` лишається лише для неконвертованих сцен до першого відкриття), `components/battle/setup/map/GeneratorWorkbench.tsx`; Test `components/terrain/battle/__tests__/*.test.tsx`.

- Інструменти ядра + наявні інструменти стін/дверей/світла (`ArtToolBar` → `extraTools`); `CellOverridePanel` — клік по клітинці: матеріал / «без механіки» / «з масок».
- Сітка (`gridOf`) — накладка поверх рендерера; режим «показати механіку» підсвічує blocked/difficult/obscured.
- [ ] Тести: відкриття старої сцени показує конвертовану (без збереження, `dirty === false`); override з панелі потрапляє в `battle.cellOverrides`; підсвітка механіки відповідає `deriveTerrainMechanics`. Commit `feat(terrain-battle): mask-based art mode and setup`.

### Task 5: Бойовий генератор на масках з різноманітністю

**Files:** Create `lib/utils/terrain/generate/battle/{params,index}.ts`; Modify `lib/utils/battle/map-art/generate/noise.ts` (октави параметром), `passes/terrain.ts` (прибрати rank-transform, пороги від params), `passes/scatter.ts` (кількість від params з діапазоном), `generate.ts` (params з seed); Test `lib/utils/terrain/generate/battle/__tests__/{variety,determinism,playable}.test.ts`.

**Interfaces:** `randomBattleParams(seed, biome)` — частки матеріалів, октави 2–6, рельєф on/off, вода/стежка/сайт (camp/house/village/none), щільність штампів ×0.4–×1.8; `generateBattleTerrain({ seed, cols, rows, biome, grid }): { scene; masks }` — проходи наявного генератора дають клітинкові рішення, що растеризуються в маски з шумом краю (не квадратні плями).
- [ ] Тести: детермінізм; 20 seed-ів одного біому → ≥ 95% пар різні за метриками (частки матеріалів, кількість штампів, кількість зв'язних областей води/скель) ≥ 0.15; кожна карта проходить `validate` + `connectivity` (інакше генератор пробує наступний підseed, ≤ 8 спроб); наявні тести `map-art/generate/__tests__` зелені або оновлені свідомо (у коміті пояснити). Commit `feat(terrain-battle): varied mask-based battle generator`.

### Task 6: Анімовані вода/лава, документація, live

- [ ] `AnimatedFloorCanvas` бере `terrainAnimUrl`, якщо є (маска з `bakeAnimMask`).
- [ ] `docs/architecture/terrain.md` («Бій»), `docs/architecture/battle.md` (посилання: механіка з масок), `docs/STATUS.md`; whats-new + help.
- [ ] `pnpm cycles`, lint, `tsc`, повний `pnpm test:run` (один раз), `/simplify`, рев'ю (Opus).
- [ ] Live (після «так» на preview): конвертувати стару карту, перемалювати воду/болото, зберегти; у бою — рух через болото коштує подвійно, глибока вода блокує, лава б'є; генератор — 3 seed-и різні; гекс-карта. Змішані раси, тестові бої видалити.
- [ ] Злиття в `feat/terrain-painter`, `git worktree remove`.
