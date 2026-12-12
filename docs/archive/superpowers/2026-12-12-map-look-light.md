# Map look and dynamic light Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Procedural floor/wall look, lamps with wall shadows and the `canSee` rule work in regular battles and Art-library maps, not only in the maze.

**Architecture:** `look` (appearance) and `lights` (sources) become two core fields of `BattleMapConfig`, independent of the map mode; maze keeps writing `maze.look` and is read through `mapLookOf`/`lightsOf`. Rendering reuses `ArtCanvas`/`LightingCanvas`; visibility gets a core fallback in the mode dispatchers (`active === null` branch). Art maps keep the baked picture, but their lamps and darkness move to the map header and are painted live.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod, Vitest, pnpm; canvas (`ArtCanvas`, `LightingCanvas`).

**Spec:** `docs/superpowers/specs/2026-12-12-map-look-light-design.md` (read it first). Subprojects B (open-terrain generator) and C (new assets) are out of scope.

## Global Constraints

- Package manager pnpm; alias `@/*`, never `../../`; new identifiers English; **Cyrillic forbidden in code and comments** (ESLint + ratchet), texts only through `messages/{uk,en}/<ns>.json`.
- Comments minimal (one line, only "why"); remove redundant comments you touch.
- Layering: components and `app/**` never import `@/lib/api/*` or call `fetch`; logic in `lib/hooks/<domain>/` (barrel `index.ts`, query keys in `keys.ts`); pure logic in `lib/utils/**` (never imports `lib/server`); core never imports a mode (`modes/maze/*`) directly.
- New battle route = Zod schema + `runBattleMutation` + `mutations/<action>/<action>-mutation.ts`; responses are deltas.
- DB: no migration (JSON fields only). Egress: no polling, deltas only.
- Ratchets only shrink: `lib/schemas/battles.ts` is at its 699-line cap (`ratchets/file-size-exempt.json`), the i18n budget `[id]/battles` is `105.68` KB (`lib/i18n/test/route-budgets.ts`, test `scope-size.test.ts`); `pnpm cycles` baseline; `system-imports-exempt`, `utils-no-server-imports`. Raising a budget needs the owner's explicit OK.
- Tests: while working `pnpm test:related <files>` / `pnpm test:changed`; lint `pnpm exec eslint --fix <touched files>`; one full `pnpm test:run` + `pnpm test:ratchets` at the end (never run heavy jobs in parallel). Agents do not run the full suite per task.
- Git: work on branch `feat/map-look-light`; commit per task, end every commit message with the attribution trailer from the session; **no push** (owner decides).
- User-facing feature: add an entry to `lib/onboarding/whats-new.ts` plus `whatsNew.<id>` keys in both `messages/*/whatsNew.json` (Task 6).

## Review Focus

1. Map with `ambientLight: 'darkness'`, no lamps, hero without darkvision: an enemy 3 cells away is not single-target selectable; with darkvision 60 ft or a lamp it is; an adjacent enemy always is (Task 3).
2. Baked Art map with lamps only: the baked background stays, textured floor is **not** drawn, lamps/darkness are live (Tasks 2, 7).
3. Hex-grid battle: lit cells and `inView` use `visibleFrom`/`gridOf` distance, never square-only helpers (Task 3).
4. Participant without `position` (off-map/reserve) as viewer or target never throws and never blocks (`true`, same as maze) (Task 3).
5. Legacy maze battle JSON (`maze.look` with `look.lights`, no `map.look`) renders and targets exactly as before (Tasks 1, 2).

---

### Task 1: Data model, helpers, schemas

**Files:**
- Modify: `types/battle-grid.ts` (rename `MazeLook`→`MapLook`, `MazeLookZone`→`MapLookZone`, `MazeLight`→`MapLight`; add `look?: MapLook`, `lights?: MapLight[]` to `BattleMapConfig`; `MazeConfig.look?: MapLook` stays)
- Modify (mechanical rename of the three type names): `components/battle/modes/maze/layers/MazeLampMarkers.tsx`, `lib/server/battles/__tests__/mutations/maze-look.test.ts`, `lib/utils/battle/modes/{types,engine}.ts`, `lib/utils/battle/modes/maze/{setup,look-paint,look,light}.ts`, `lib/utils/battle/modes/maze/__tests__/{light,light-targeting,look-paint}.test.ts`, `lib/utils/canvas/map-light/paint-lighting.ts`, `lib/hooks/battle/modes/maze/{useMazeLook,useMazeToolState,useMazeSetup}.ts`
- Move (`git mv`): `lib/utils/battle/modes/maze/look-paint.ts` → `lib/utils/battle/look/paint.ts` (+ its test); fix imports
- Create: `lib/utils/battle/look/map-look.ts`, `lib/utils/battle/look/lights.ts`, tests in `lib/utils/battle/look/__tests__/`
- Create: `lib/schemas/look-parts.ts` (move `mazeLookSchema` from `lib/schemas/maze-parts.ts`, rename `mapLookSchema`; add `lookLightSchema`)
- Modify: `lib/schemas/battles.ts` (add `look: mapLookSchema.optional()` and `lights: z.array(lookLightSchema).max(MAZE_LIMITS.lookLights).optional()` to `battleMapObject`; **net line count must not exceed 699**: move `mazeSchema` and `mazeActionSchema` into `lib/schemas/maze-parts.ts` to pay for it)

**Interfaces:**
- Produces:
  - `mapLookOf(map: Pick<BattleMapConfig, 'look' | 'maze'>): MapLook | undefined` = `map.look ?? map.maze?.look` (no default; the maze-internal `lookOf(maze)` with `DEFAULT_MAZE_LOOK` stays in `modes/maze/look.ts`).
  - `lightsOf(map: Pick<BattleMapConfig, 'cols' | 'rows' | 'look' | 'lights' | 'maze'>): readonly MapLight[]` = `map.lights ?? look.lights ?? []` plus emissive auto-lights from the look's floor codes (`EMISSIVE_FLOOR_CODES`, `MAZE_LIMITS.emissiveLights`/`emissiveLightRadius`), cached `WeakMap` keyed by the `look`/`lights` object.
  - `mazeLightSources(grid)` in `modes/maze/light.ts` becomes a wrapper over `lightsOf`.

- [ ] **Step 1: Failing tests** in `lib/utils/battle/look/__tests__/map-look.test.ts`: `mapLookOf` returns `map.look` when both set; falls back to `maze.look`; `undefined` when neither. `lights.test.ts`: manual lights only; `look.lights` legacy; `map.lights` wins over `look.lights`; lava floor yields auto-lights capped at `emissiveLights`; cache returns the same array for the same object. Schema test (`lib/schemas/__tests__/look-parts.test.ts`): header with `look` + `lights` parses; more than `lookLights` lamps rejected; invalid color rejected.
- [ ] **Step 2:** Run `pnpm test:run lib/utils/battle/look lib/schemas/__tests__/look-parts.test.ts` — expect FAIL (modules missing).
- [ ] **Step 3:** Do the rename (`git grep -l 'MazeLook\|MazeLight\b\|MazeLookZone'`), `git mv` look-paint, write `map-look.ts`/`lights.ts` (port the emissive logic from `modes/maze/light.ts:mazeLightSources`, keep behavior identical), schemas, and the line-count payment in `battles.ts`.
- [ ] **Step 4:** Run `pnpm exec tsc --noEmit -p .`, `pnpm cycles`, `pnpm test:related types/battle-grid.ts lib/utils/battle/look lib/schemas lib/utils/battle/modes/maze` — all green (existing maze tests prove Review Focus 5 for the data layer).
- [ ] **Step 5:** `pnpm exec eslint --fix <touched>`; `pnpm test:ratchets`; commit `refactor(look): promote map look and lights types, helpers and schemas to core`.

### Task 2: `mapToArtScene` and render wiring

**Files:**
- Create: `lib/utils/battle/look/art-scene.ts`, `lib/utils/battle/look/__tests__/art-scene.test.ts`
- Modify: `lib/utils/battle/modes/maze/look.ts` (`mazeToArtScene` removed; callers use `mapToArtScene`), `components/battle/modes/maze/ui.tsx:119`, `components/battle/map/MapStage.tsx`, `components/battle/map/layers/WallsLayer.tsx`, `components/battle/map/art/LightingCanvas.tsx`, `lib/utils/battle/modes/{types,engine}.ts` and `modes/maze/mode.ts` (drop the `lights` engine hook and `modeLights`: `lightsOf` replaces it)
- Test: `components/battle/map/layers/__tests__/WallsLayer.test.tsx` (extend or create), `lib/utils/battle/look/__tests__/lighting-inputs.test.ts`

**Interfaces:**
- Produces: `mapToArtScene(map: Pick<BattleMapConfig, 'cols' | 'rows' | 'maze' | 'look' | 'walls'>, opts?: { frame?: boolean; inside?: ReadonlySet<string> }): MapArtScene`. Walls = `map.walls ∪ modeWalls(map)` (**no closed doors**: `DoorsLayer` draws them); floors from `lookFloorGrid(mapLookOf(map))`; `inside` mask (maze passes `shapeCells(...)`; core never imports it). `hardEdges: true`, `wallThickness: MAZE_WALL_THICKNESS`. Returns an empty scene without a look.
- Produces: pure `lightingInputs(map): { lights: readonly MapLight[]; walls: readonly string[] }` = `{ lightsOf(map), [...wallsOf(map)] }` (doors included: closed doors cast shadows) used by `LightingCanvas`.

- [ ] **Step 1: Failing tests:** `art-scene.test.ts`: walls come from `map.walls` and maze `walls`; closed door edge is not in `scene.walls`; zones/paint/default floor behave as the old `mazeToArtScene` (port its cases from `modes/maze/__tests__/look.test.ts`); `inside` mask blocks cells; no look → empty scene. `lighting-inputs.test.ts`: closed door edge is in `walls`; legacy maze battle returns `look.lights`. `WallsLayer`: `artBaked` → null; `look` set → renders bars only, no brick walls; neither → unchanged.
- [ ] **Step 2:** Run those files — FAIL.
- [ ] **Step 3: Implement.** `MapStage`: `modeScene = art ? null : (ui?.artScene?.(map) ?? (map.look ? mapToArtScene(map) : null))` (**only `look` replaces the background**; `lights` alone must not). `WallsLayer`: `Pick` adds `'look'`; with `look` skip walls, draw bars. `LightingCanvas`: take lamps/walls from `lightingInputs(map)`; keep `level === 'bright'` early return. Maze `ui.artScene`: `mapLookOf(map) ? mapToArtScene(map, { frame: true, inside: shapeCells(...) }) : null`. Delete the `lights` hook, `modeLights` and its tests' usage.
- [ ] **Step 4:** `pnpm exec tsc --noEmit -p .`, `pnpm cycles`, `pnpm test:related components/battle/map components/battle/modes lib/utils/battle/look lib/utils/battle/modes` — green.
- [ ] **Step 5:** eslint; commit `feat(map): render map look and live lights for any battle`.

### Task 3: Core visibility (`litSees`), dispatchers, i18n key

**Files:**
- Create: `lib/utils/battle/vision/lit-sees.ts`, `lib/utils/battle/vision/texts.ts`, tests `lib/utils/battle/vision/__tests__/lit-sees.test.ts`, `lib/utils/battle/modes/__tests__/engine-lit.test.ts`
- Modify: `lib/utils/battle/modes/engine.ts` (`modeSees`, `modeTargetHiddenText`, `modeSightedTargets` — the `active === null` branch), `messages/uk/battleActions.json`, `messages/en/battleActions.json` (top-level `targetOutOfSight`), `lib/i18n/__tests__/label-keys-battleActions.test.ts`

**Interfaces:**
- Produces: `isDimmed(map: MapArg): boolean` (`ambientLight` is `dim` or `darkness`); `litSees(map: BattleMapConfig, viewer: BattleParticipant, target: BattleParticipant, participants?: BattleParticipant[]): boolean` — `true` when the map is not dimmed or a position is missing; otherwise `canSee(viewer, target.battleData.position, { ...sightEnvOf(map, participants ?? [viewer, target]), inView, staticLit })` where `inView(cell)` = cell ∈ `visibleFrom(map, viewerPos, Math.max(map.cols, map.rows))` (cache `WeakMap<BattleMapConfig, Map<posKey, Set<string>>>`) and `staticLit(cell)` = cell ∈ union of `visibleFrom(map, lampCell, ceil(radius))` over `lightsOf(map)` filtered by `cellDistance <= radius` (cache `WeakMap` keyed by `[map]`).
- Produces: `LIGHT_TEXTS = { targetOutOfSight: 'battleActions.targetOutOfSight' } as const`.

- [ ] **Step 1: Failing tests** (`lit-sees.test.ts`; build maps with the existing test helpers used in `lib/utils/battle/vision/__tests__/can-see.test.ts`): (a) bright map → true; (b) darkness, no lamps, no senses, distance 3 → false; distance 1 → true; (c) darkvision 60 ft (ability with `sense: darkvision`, as in `can-see.test.ts`) distance 3 → true, distance 20 cells → false; (d) lamp in range with line clear → true; lamp behind a wall edge → false; closed door between → false, open door → true; (e) **hex** map variants of (b)/(d); (f) viewer or target without `position` → true, no throw; (g) `modeSees`/`modeTargetHiddenText` on a map with no mode and `ambientLight: 'darkness'` → hidden text `textRef(LIGHT_TEXTS.targetOutOfSight)` for a dark target, `null` for bright map, maze-mode map still goes through its own hooks (existing `light-targeting.test.ts` stays green); (h) `modeSightedTargets` drops unseen ids in the no-mode branch.
- [ ] **Step 2:** Run the new tests — FAIL.
- [ ] **Step 3: Implement** `lit-sees.ts`; in `engine.ts` replace `?? true` / `?? null` / `ids` fallbacks for the `!active` case by the lit versions (guard `map` null → old behavior); add i18n keys (uk «Ціль поза полем зору», en «The target is out of sight»); use the same `textRef` import as `modes/maze/mode.ts`.
- [ ] **Step 4:** `pnpm test:related lib/utils/battle/vision lib/utils/battle/modes lib/utils/battle/grid lib/utils/battle/spell lib/i18n`; run `pnpm test:run lib/i18n/__tests__/scope-size.test.ts` — if `[id]/battles` exceeds `105.68` KB, **stop and ask the owner** before touching the budget; `pnpm cycles`.
- [ ] **Step 5:** eslint; commit `feat(vision): light-aware targeting for battles without a map mode`.

### Task 4: Hide unseen tokens on the client

**Files:**
- Create: `lib/utils/battle/vision/light-hidden.ts`, `lib/utils/battle/vision/__tests__/light-hidden.test.ts`
- Modify: `components/battle/map/tokens/useMapStageTokens.ts` (the `placed` filter), `components/battle/map/MapStage.tsx` (pass the viewer participants — **read first** how `modeView`/fog derive the viewer there)

**Interfaces:**
- Produces: `lightHiddenIds(map: BattleMapConfig | null | undefined, participants: readonly BattleParticipant[], viewers: readonly BattleParticipant[]): Set<string>` — empty unless `isDimmed(map)` and `viewers.length`; a hostile-to-viewers participant is hidden when **no** viewer `litSees` it; allies and the viewers themselves are never hidden (decision: party stays visible, like fog's `knownToViewers`). DM view passes no viewers.

- [ ] **Step 1: Failing tests:** bright map → empty; dark map, enemy 5 cells away, no senses → hidden; same with a lamp → visible; two viewers, one with darkvision → visible; ally in the dark → visible; DM (no viewers) → empty; viewer without position → empty.
- [ ] **Step 2:** run — FAIL. **Step 3:** implement; filter in `placed`: `&& !lightHidden.has(id)` with `useMemo` on `[map, participants, viewers]`. **Step 4:** `pnpm test:related components/battle/map lib/utils/battle/vision`. **Step 5:** eslint; commit `feat(map): hide enemies the party cannot see in the dark`.

### Task 5: `map-look` mutation (DM edits look and lamps in a regular battle)

**Files:**
- Create: `app/api/campaigns/[id]/battles/[battleId]/map-look/route.ts` (copy the `map-light` route shape), `lib/server/battles/mutations/map-look/map-look-mutation.ts`, `lib/server/battles/look-validate.ts`
- Modify: `lib/schemas/look-parts.ts` (`mapLookBodySchema`), `types/api.ts` (`MapLookData`), `lib/utils/battle/map-ops/scene-ops.ts` (`applyLook`, `applyLights`), `lib/api/battle-ops.ts` (op `mapLook`, path `/map-look`), `lib/hooks/battle/dm/useBattleActions.ts` (`actions.mapLook`), `lib/server/battles/mutations/maze/maze-look-op.ts` (use the shared validators), `lib/constants/api-errors.ts` (`REJECT.lookInMode`, Ukrainian text), the mutation registry file where `map-light` is registered (grep `mapLightMutation`)
- Test: `lib/server/battles/__tests__/mutations/map-look-mutation.test.ts` (model on `map-light-mutation.test.ts`)

**Interfaces:**
- Produces: `MapLookData = { look?: MapLook | null; lights?: MapLight[] }` (at least one key present; `look: null` clears); `mapLookMutation(ctx, body: MapLookData): MutationResult` — DM only, rejects when `hasMapMode(map)` (`REJECT.lookInMode`); `assertLookInMap(map, look)` / `assertLightsInMap(map, lights)` (zones, paint chunks, lamps inside `cols×rows`; move `assertPaint` out of `maze-look-op.ts`).

- [ ] **Step 1: Failing tests:** DM sets look → delta `scene.map.look`; `look: null` removes it; lights replace the list; lamp outside the map rejected; paint outside map rejected; maze battle rejected with `lookInMode`; player rejected (mirror the `map-light` auth case); existing `maze-look.test.ts` stays green after the validator extraction.
- [ ] **Step 2:** run — FAIL. **Step 3:** implement following the `map-light` path end to end. **Step 4:** `pnpm test:related lib/server/battles lib/api lib/hooks/battle lib/schemas`; `pnpm cycles`. **Step 5:** eslint; commit `feat(battle): map-look mutation for regular battles`.

### Task 6: Neutral look panel, mounts, setup step, what's-new

**Read first:** `components/battle/modes/maze/tools/{MazeLookPanel,MazeToolbar}.tsx`, `lib/hooks/battle/modes/maze/{useMazeLook,useMazeToolState,useMazeTools}.ts`, `components/battle/dm/tools/AtmosphereBlock.tsx`, `lib/hooks/battle/map-tools/useMapDmTools.ts`, `lib/hooks/battles/setup/useBattleMapEditor.ts`, `components/battle/setup/map/BattleMapSidebar.tsx`.

**Files:**
- Move/rename (`git mv`, keep maze wrappers thin): presentational parts of `MazeLookPanel`, `MazeTexturePalette`, `MazeCellPainter`, `MazeLampMarkers` → `components/battle/map/look/` (`LookPanel`, `TexturePalette`, `CellPainter`, `LampMarkers`); stroke/paint hook logic → `lib/hooks/battle/look/` (`useLookStroke`, barrel `index.ts`)
- Create: `lib/hooks/battle/look/types.ts` (`LookController`), `lib/hooks/battle/look/useMapLookController.ts`, `components/battle/map/look/LookSection.tsx` (setup)
- Modify: `lib/hooks/battle/map-tools/useMapDmTools.ts` (adds `lookTool`), `components/battle/dm/tools/AtmosphereBlock.tsx` (renders `LookPanel` when `mapTools.lookTool` exists and no mode), `components/battle/map/panels/MapLightPicker.tsx` (hint under the chips when `dim`/`darkness`), `components/battle/setup/map/BattleMapSidebar.tsx` + `lib/hooks/battles/setup/useBattleMapEditor.ts` (local `look`/`lights` state), `lib/onboarding/whats-new.ts`, `messages/{uk,en}/{battleDm,battleSetup,whatsNew}.json` (only the keys actually needed; maze keeps its own namespace keys)
- Test: moved panel tests (`MazeLookPanel.test.tsx` → `LookPanel.test.tsx`), `useMapLookController.test.ts`, AtmosphereBlock mount test, `MapLightPicker.test.tsx` (hint shown only for dim/darkness)

**Interfaces:**
- Produces: `interface LookController { look: MapLook | undefined; lights: readonly MapLight[]; pending: boolean; setLook(next: MapLook | null): void; setLights(next: MapLight[]): void }`. Maze adapter calls op `look` (writes `maze.look`); core adapter `useMapLookController({ map, mutation: actions.mapLook })` calls `map-look`. The "Dynamic light" toggle already exists in regular battles as the `MapLightPicker` chips (`bright`/`dim`/`darkness`); no new toggle.

- [ ] **Step 1: Failing tests** for the controller (setLook/setLights call the mutation with the right body; `pending` mirrors it), the panel driven by a fake `LookController` (painting a cell calls `setLook` with updated `paint`; clicking the lamp tool adds/removes a lamp via `setLights`), AtmosphereBlock shows the panel only without a mode, and the picker hint.
- [ ] **Step 2:** run — FAIL. **Step 3:** extract and adapt; maze `MazeLookPanel` becomes a wrapper passing the maze controller; setup step uses local state and `battleMapSchema` already accepts `look`/`lights` (Task 1). Add the what's-new entry and keys. **Step 4:** `pnpm test:related components/battle lib/hooks/battle lib/hooks/battles lib/onboarding lib/i18n`; check `scope-size.test.ts` again (stop and ask if the `[id]/battles` or `[id]/dm/battles` budget is exceeded); `pnpm cycles`; ratchet `battle-core-no-mode-exempt` must not grow. **Step 5:** eslint; commit `feat(map): look and lamp editor for regular battles`.

### Task 7: Art maps — live lights and header merge

**Files:**
- Create: `lib/utils/battle/map-art/dynamic-light.ts`, `lib/utils/battle/map-art/__tests__/dynamic-light.test.ts`
- Modify: `lib/utils/canvas/map-art/assets.ts` (`PaintInput.dynamicLight?: boolean`), `lib/utils/canvas/map-art/paint-scene.ts:92`, `lib/utils/canvas/map-art/paint-light.ts` (`tintOnly` option), `lib/utils/canvas/map-art/bake.ts` (always `dynamicLight: true`), `components/battle/map/art/ArtCanvas.tsx` (pass `dynamicLight: true`), `lib/utils/battle/map-art/compose.ts` (`composeArtSave` writes `lights`/`ambientLight` into `map`), `components/battle/map/MapStage.tsx` (editor preview map)
- Test: `lib/utils/battle/map-art/__tests__/compose.test.ts`, `lib/utils/canvas/map-art/__tests__/paint-light.test.ts` (create), `lib/utils/battle/map-storage/__tests__/merge-header.test.ts`

**Interfaces:**
- Produces: `ART_AMBIENT_THRESHOLDS = { darkness: 0.66, dim: 0.15 } as const`; `ambientLevelOf(darkness: number): 'dim' | 'darkness' | undefined` (`> 0.66` → `darkness`, `> 0.15` → `dim`, else `undefined`); `artLightsToMapLights(lights: MapArtLight[]): MapLight[]` (`flicker: 0`, `id` dropped).
- Consumes: `paintLight(env, area, opts?: { tintOnly?: boolean })` keeps the tint multiply and skips the darkness layer and glow when `tintOnly`.

- [ ] **Step 1: Failing tests:** `dynamic-light.test.ts` (boundaries 0.15, 0.1500001, 0.66, 0.6600001, 0, 1; lights mapping); `compose.test.ts`: header gets `lights` and `ambientLight` from the scene, scene without lights/darkness **removes** stale `lights`/`ambientLight` from `save.map`, no `look` is ever written; `paint-light.test.ts`: with `tintOnly` the `createLayer` spy is not called and tint `fillRect` still runs; without it the old behavior; `merge-header.test.ts`: `lights` changed by the library replaces the battle's, unchanged library keeps the battle's DM lamps, `ambientLight` always the battle's, `look` three-way.
- [ ] **Step 2:** run — FAIL. **Step 3: Implement.** Editor preview in `MapStage`: when `art` is set, pass `LightingCanvas` a map `{ ...map, lights: artLightsToMapLights(art.scene.lights), ambientLight: ambientLevelOf(art.scene.ambient.darkness) }`. Library maps keep `artBaked` and the baked background; no `look` is created (Review Focus 2). **Step 4:** `pnpm test:related lib/utils/battle/map-art lib/utils/canvas/map-art lib/utils/battle/map-storage lib/server/battle-maps components/battle/map`; `pnpm cycles`. **Step 5:** eslint; commit `feat(art): live lamps and darkness for baked art maps`.

### Task 8: Docs, cleanup, full verification

**Files:** `docs/architecture/map-modes.md` (maze sections now describe the core `look`/`lights`; add a "look and light for any battle" section, `lightsOf`, `litSees`, `map-look`, token hiding limits), `docs/architecture/battle.md` (vision fallback), `docs/STATUS.md`, `docs/superpowers/specs/2026-12-12-map-look-light-design.md` (status line).

- [ ] **Step 1:** Update the docs (Ukrainian, matching existing text); `git mv` this plan and the spec to `docs/archive/superpowers/…` only in the merge commit, not now.
- [ ] **Step 2:** `/simplify` on the branch diff (1–2 agents); `pnpm exec eslint --fix` on touched folders (`pnpm lint:dirs --changed main`).
- [ ] **Step 3:** One full `pnpm test:run` and `pnpm test:ratchets` (check `ps` first, never in parallel with other heavy jobs); `pnpm exec tsc --noEmit -p .`; `pnpm cycles`.
- [ ] **Step 4:** Commit docs; final Opus review of the branch (one agent).

### Task 9: Live verification (Sonnet subagent, `next start`)

Do **not** claim done before this. Build with `pnpm build` and run `pnpm start` (not `next dev`); use the DM and player accounts from memory (`reference-test-accounts.md`) against the local DB; test battles use mixed races and leftovers are deleted afterwards.

- [ ] Regular battle: set `look` (grass + lava zone) in setup and in-battle; textures, animated lava, grid and tokens correct; closed door drawn once.
- [ ] Set `darkness` + a lamp behind a wall: shadow stops at the wall; the toggle hint shows.
- [ ] As a player without darkvision attack an enemy 3 cells away in the dark → refusal text; with the lamp lit or darkvision → allowed; AoE aimed into darkness allowed; the enemy token is hidden for the player and visible for the DM.
- [ ] Art-library map: save with a lamp and darkness, re-bake, start a battle: baked picture shown, lamp live; change darkness in the library afterwards and confirm the existing battle keeps its own `ambientLight`.
- [ ] Maze battle regression: look, lava, lamps, targeting unchanged.
- [ ] Report findings; fix and re-run; then merge to local `main` only on the owner's «мердж», no push.

---

## Execution notes

- Order is strict: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 (each task builds on the previous interfaces). Tasks 1–2 can go to one Sonnet implementer; 3–4 to another; 5–6 to a third; 7 alone (Task 6 is the least specified: it starts with reading the maze panel code and may need a short Opus design check of `LookController` before the implementer starts).
- Models: implementers and live run on Sonnet; one final Opus review of the whole branch. Context hygiene: start a fresh session after Task 4 and after Task 7 if the main session passes ~150k.
