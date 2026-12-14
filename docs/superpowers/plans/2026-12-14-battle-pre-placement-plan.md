# Battle pre-placement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Executors: Sonnet; final whole-branch review: Opus. Agents do not run the full suite; one `pnpm test:run` at the end (Task 8).

**Goal:** The DM places heroes and creatures on the map in battle setup (new «Розстановка» tab) and the positions are applied when the battle starts.

**Architecture:** Positions live in `setup[i].starts` (per instance, slot-keyed) and zones in `map.startZones`; both travel in the existing create/update payload. A pure module `lib/utils/battle/placement/` is the single source of truth for slots, cell validity and auto-placement, used by the hook (UI) and `buildStartOrder` (server). `publicSetup` strips everything for non-DM.

**Tech Stack:** Next.js 16, React 19, TS strict, Zod, TanStack Query hooks, next-intl, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-14-battle-pre-placement-design.md`

## Global Constraints

- Layering: components never import `@/lib/api/*` / `fetch`; logic in `lib/hooks/battles/setup/`; pure code in `lib/utils/battle/placement/` (no `lib/server` imports — ratchet `utils-no-server-imports`).
- Alias `@/…` only; no new cycles (`pnpm cycles`); import hooks from folder barrels.
- New comments English only, minimal; no Cyrillic in code (texts in `messages/{uk,en}/*.json`, both locales).
- No DB migration (`setup` and `map` are Json). No new mutations; no change to `snapshot`/`snapshotHash`.
- Normal-mode battles without `starts` behave exactly as today (participants start without a position).
- Maze mode: `placeAll` overrides `starts`; the tab is hidden for maze.
- Zones are a hint: only `autoPlaceStarts` uses them; manual placement is free.
- Players see nothing of the placement before start (`publicSetup` + response for non-DM).
- Egress: no new polling; positions ride the existing save.
- Do NOT push the branch (preview build costs money) — ask the owner first (Task 8).

## Review Focus

- Unit `quantity` reduced / entry removed / side changed after placing → stale `starts` must not survive (hook test, Task 4).
- Map shrunk or swapped after placing → out-of-bounds `starts` dropped at start without error, count shown in UI (Tasks 3, 5).
- Large (size 2+) creature at the map edge or over a wall → rejected in UI and dropped on server (Tasks 2, 3).
- Reserved instances (last `reserved` of a unit) never get a position, nor appear in the unplaced list (Tasks 2, 3).
- Player GET/SSR/Pusher payload of a `prepared` battle must not contain `starts` or `startZones` (Task 3).

---

## File Structure

| File | Responsibility |
|---|---|
| `types/battle.ts` (modify) | `BattlePreparationParticipant.starts?` |
| `types/battle-grid.ts` (modify) | `StartRect`, `BattleMapConfig.startZones?` |
| `types/battle-setup.ts` (modify) | `CreateBattleData.participants` → `BattlePreparationParticipant[]` |
| `lib/schemas/battles.ts` (modify) | `starts` in participants schema, `startZones` in `battleMapObject` |
| `lib/utils/battle/placement/{slots,cell,auto,starts,index}.ts` (create) | pure logic |
| `lib/server/battles/mutations/start/start-battle-handler.ts` (modify) | apply `starts` |
| `lib/utils/battle/participant/reserve.ts` (modify) | `publicSetup` strips `starts` |
| non-DM map response (find in Task 3) | strip `startZones` |
| `lib/hooks/battles/setup/useBattleParticipants.ts` (modify) | trim `starts` with `quantity` |
| `lib/hooks/battles/setup/useBattlePlacement.ts`, `useStartZoneDraw.ts` (create) | tab state, zone drawing |
| `components/battle/setup/placement/*` (create) | `PlacementStep`, tray, zone overlay |
| `components/battle/setup/form/{battle-form-tabs.ts,BattleSetupForm.tsx}` (modify) | tab wiring |
| `messages/{uk,en}/battleSetup.json`, `whatsNew.json`, `lib/onboarding/whats-new.ts` | texts |
| `docs/architecture/battle.md`, `docs/STATUS.md` | docs |

---

### Task 1: Types and payload contract

**Files:** modify `types/battle.ts` (`BattlePreparationParticipant`, ~581), `types/battle-grid.ts` (`BattleMapConfig`, ~117), `types/battle-setup.ts:93`, `lib/schemas/battles.ts` (participants :277, `battleMapObject`); test `lib/schemas/__tests__/battle-starts-schema.test.ts`.

**Interfaces — Produces:**
```ts
// types/battle-grid.ts
export interface StartRect { x: number; y: number; w: number; h: number }
// BattleMapConfig: startZones?: { ally: StartRect[]; enemy: StartRect[] }
// types/battle.ts BattlePreparationParticipant: starts?: (GridPoint | null)[]
```

- [ ] **Step 1: failing tests.** `createBattleSchema` accepts `starts: [{x:0,y:1}, null]` on a unit with `quantity: 2`; rejects `starts` longer than `quantity ?? 1`; rejects negative/non-integer coordinates; `battleMapSchema` keeps `startZones` (parse → still present) and rejects `w/h < 1`, more than 8 rects per side. Assert unknown keys are not the failure mode: parsed output must contain `starts`/`startZones` (Zod strips unknown keys silently — this is the regression the test pins).
- [ ] **Step 2:** `pnpm test:run lib/schemas/__tests__/battle-starts-schema.test.ts` → FAIL.
- [ ] **Step 3: implement.** Add the types. In the participants object: `starts: z.array(z.object({ x: z.number().int().min(0), y: z.number().int().min(0) }).nullable()).optional()` plus an array-level `.superRefine` object-level check `starts.length <= (quantity ?? 1)` on the participant object (issue message key `battleSetup.validation.startsTooMany`, add to both locales). `startZones`: `z.object({ ally: z.array(rect).max(8), enemy: z.array(rect).max(8) }).optional()` with `rect = { x,y: int ≥0, w,h: int ≥1 }` in `battleMapObject`. Replace `CreateBattleData.participants` element type by `BattlePreparationParticipant` (import from `@/types/battle`).
- [ ] **Step 4:** test passes; `pnpm exec tsc --noEmit -p .` only if quick, otherwise rely on the pre-push hook.
- [ ] **Step 5: commit** `feat(battle): starts and startZones in setup payload schema`.

---

### Task 2: Pure placement logic

**Files:** create `lib/utils/battle/placement/{slots,cell,auto,starts,index}.ts`, tests in `lib/utils/battle/placement/__tests__/`.

**Interfaces — Produces** (all exported from `index.ts`):
```ts
export interface StartSlot {
  key: string;                    // `${type}:${id}#${index}` (index 0-based)
  id: string; type: ParticipantSourceTypeValue; side: ParticipantSide;
  index: number;                  // = instanceNumber - 1
  reserved: boolean;
}
export function startSlotsOf(setup: BattlePreparationParticipant[]): StartSlot[]; // includes reserved slots with reserved:true, same order/numbering as buildSlots
export function startCellError(
  map: Pick<BattleMapConfig,'cols'|'rows'|'gridType'|'terrain'>,
  arg: { size: number; to: GridPoint; taken: ReadonlySet<string> }
): 'outside' | 'blocked' | 'taken' | null;            // footprint-wide; `taken` = cellKeys already used by other slots
export function autoPlaceStarts(
  map: BattleMapConfig,
  slots: StartSlot[],
  current: Record<string, GridPoint | null>,          // existing manual positions by slot key — never overwritten
  sizeOf: (slot: StartSlot) => number
): Record<string, GridPoint>;                          // only NEW placements
export function trimStarts(entry: BattlePreparationParticipant): BattlePreparationParticipant; // cut starts to quantity ?? 1, drop empty array
export function startsBySlot(setup: BattlePreparationParticipant[]): Record<string, GridPoint | null>;
```
`reserved` per slot reuses `isReservedSlot(participant, i)` from `lib/utils/battle/participant/reserve`.

- [ ] **Step 1: failing tests**
  - `startSlotsOf`: hero → 1 slot; unit `quantity 3, reserved 1` → keys `unit:u#0..2`, last has `reserved:true`; order matches setup order.
  - `startCellError`: ok; `outside` (x = cols); `blocked` (wall/barrier in `terrain`, use `impassableSet`); `taken`; size 2 near right edge → `outside`; size 2 overlapping a wall → `blocked`; hex grid ignores size (footprint = 1).
  - `autoPlaceStarts`: ally into ally zone, enemy into enemy zone; no zones → allies in left columns / enemies in right columns (stable, deterministic: same input → same output); skips reserved slots and slots already in `current`; never double-books; size-2 creature gets a free 2×2; more slots than free cells → leaves the rest unplaced, no throw.
  - `trimStarts`: `quantity 2` with 3 starts → 2; hero (`quantity` undefined) with 2 → 1; empty → key removed.
- [ ] **Step 2:** `pnpm test:run lib/utils/battle/placement` → FAIL.
- [ ] **Step 3: implement.** Use `inBounds`, `footprint`, `cellKey`, `impassableSet` from `lib/utils/battle/grid`. Auto: iterate slots in setup order; candidate cells = cells of the side's zone rects (clamped to map), else a column band (ally: columns 0..k, enemy: columns cols-1-k..cols-1, widening k until slots fit); scan row-major, take first cell where `startCellError` is null; mark footprint keys taken.
- [ ] **Step 4:** tests pass. `pnpm exec eslint --fix lib/utils/battle/placement`.
- [ ] **Step 5: commit** `feat(battle): pure start-placement logic`.

---

### Task 3: Server — apply starts, privacy

**Files:** modify `start-battle-handler.ts` (`buildStartOrder` ~L137), `lib/utils/battle/participant/reserve.ts` (`publicSetup`), plus the non-DM map filter; tests next to existing ones (`lib/server/battles/__tests__/…`, `lib/utils/battle/participant/__tests__/`).

- [ ] **Step 1: locate the non-DM filter.** `grep -rn "publicSetup" lib app` and follow the GET/SSR/Pusher paths for a `prepared` battle; note where `map` is serialized for non-DM. If there is no existing audience filter for `map`, add one function `publicMap(map)` beside `publicSetup` and call it in the same places.
- [ ] **Step 2: failing tests**
  - `publicSetup`: entries lose `starts` (also when no reserve); `publicMap` drops `startZones`, keeps everything else; DM path untouched (test at the call site: DM response still has them).
  - `buildStartOrder`: setup unit `quantity 2` with `starts: [{x:1,y:1}, {x:2,y:1}]` → built participants get `battleData.position` by `instanceNumber`; hero with start gets it; reserved instance with a start → in `reserve`, no position; out-of-bounds / wall / duplicate start → participant without position, no throw; size-2 unit uses its own footprint size (`footprintSizeOf`); no `starts` → no `position` (regression).
  - Maze map with `placeAll` + `starts` → `startMaze` result positions are the maze's (starts ignored).
- [ ] **Step 3: implement.** In `buildStartOrder`, after `built` and before `partitionReserve`, if `map` is non-maze: compute `slots = startSlotsOf(setup)` (same order as `buildSlots`; assert equal length in dev tests), then fold over `built` with a `taken` set: for slot `i` with a start and `!slot.reserved`, `startCellError(map, { size: footprintSizeOf(p, grid), to, taken })`; if null → set `battleData.position`, add footprint keys. Keep the helper in a new file `start-positions.ts` next to the handler (handler already long).
- [ ] **Step 4:** run the touched tests via `pnpm test:related <files>`.
- [ ] **Step 5: commit** `feat(battle): apply setup starts on battle start, hide them from players`.

---

### Task 4: Hooks — state, trimming, zone drawing

**Files:** modify `useBattleParticipants.ts` (setQuantity ~L112, `placeOnSide` ~L40), `useBattleSetup.ts`, `useBattleMapEditor.ts` (zones live in `state.value`); create `useBattlePlacement.ts`, `useStartZoneDraw.ts`; tests in `lib/hooks/battles/setup/__tests__/`.

**Interfaces — Produces:**
```ts
export function useBattlePlacement(args: {
  participants: ReturnType<typeof useBattleParticipants>;   // reads .list, writes via setList
  map: BattleMapConfig | null;
  setMapZones(z: BattleMapConfig['startZones']): void;
  sizeOf(slot: StartSlot): number;
}): {
  slots: StartSlot[];                       // non-reserved only
  positions: Record<string, GridPoint | null>;
  unplaced: StartSlot[];
  outOfMap: number;                         // starts that now fail startCellError
  selected: string | null; select(key: string | null): void;
  place(to: GridPoint): void;               // places `selected`, then clears selection; ignores invalid cells
  move(key: string, to: GridPoint): void;
  clear(key?: string): void;                // one slot, or all
  autoPlace(): void;
  zones: NonNullable<BattleMapConfig['startZones']>;
  hint(cell: GridPoint, key: string): 'ok' | 'outside-zone';
}
export function useStartZoneDraw(args: { side: 'ally'|'enemy'; zones; setZones }): {
  drawing: boolean; start(p: GridPoint): void; over(p: GridPoint): void; end(): void;
  draft: StartRect | null; removeAt(p: GridPoint): void;
}
```
- [ ] **Step 1: failing tests (renderHook).** `setQuantity(2→1)` trims `starts` (via `trimStarts`); `remove` drops the entry with its starts; `placeOnSide` side change clears `starts` of that entry; `place` writes `starts[index]` (null-pad to index) and rejects `taken`/`blocked`; `autoPlace` fills only unplaced and keeps manual ones; `clear()` empties all; `outOfMap` counts starts after the map is shrunk (rerender with smaller map); zones: draw rect from two cells (normalized so `w,h ≥ 1`, clamped), `removeAt` removes the rect under a cell; changing the map source resets `startZones` (assert in the map-editor test).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: implement.** Hooks only call pure functions from Task 2; positions are written through `participants.setList`. Zone reset: in `useBattleMapEditor`, wherever the map source/size is replaced, drop `startZones` (one place — find the replace/`setValue` paths).
- [ ] **Step 4:** `pnpm test:related` on the three hook files.
- [ ] **Step 5: commit** `feat(battle): placement state and zone drawing hooks`.

---

### Task 5: «Розстановка» tab UI

**Files:** modify `battle-form-tabs.ts` (+`placement`), `BattleSetupForm.tsx` (tabs array ~L202, order participants | map | placement | plan); create `components/battle/setup/placement/{PlacementStep,UnplacedTray,previewParticipants}.tsx|ts`; tests in `components/battle/setup/placement/__tests__/`; messages in `messages/{uk,en}/battleSetup.json` (`tabs.placement` + a `placement` block).

- [ ] **Step 1: investigate the preview participants (read-only, 5 min).** `BattleMap` needs `BattleParticipant[]`. Check whether an existing minimal builder exists (`grep -rn "basicInfo:" lib/test components --include=*.ts*`, setup `entityStats` shape in `useNewBattleData`). Decision: write `previewParticipantsOf(slots, positions, entityStats)` returning minimal participants (`basicInfo.id = slot.key`, `name`, `avatar`, `side`, `abilities.size` when known, `battleData.position`); cast once, documented with a one-line comment; everything else zeroed. If an existing builder fits, use it instead and record it in the commit message.
- [ ] **Step 2: failing tests (happy-dom).**
  - Tab disabled/hint «Спершу додайте карту й склад» when no map or no non-reserved participant; hidden for maze maps and for non-DM (the setup form is DM-only today — assert no extra gating needed, one test).
  - Selecting a tray item then clicking a cell places it (token appears at the cell, tray shrinks); clicking another valid cell with nothing selected does nothing; clicking a placed token selects it, next cell click moves it.
  - Drag: pointer down on a token, up on a cell → `move`.
  - Keyboard: focus map, arrow keys move a cell cursor, Enter places the selected slot, Esc clears selection (aria-live message announces the cell).
  - «Розставити автоматично» fills the tray to empty; «Очистити» restores it.
  - `outOfMap > 0` shows the «N поза картою» notice.
  - Cells outside the slot's own zone get `data-hint="outside-zone"` while a slot is selected; click still places.
- [ ] **Step 3:** FAIL. **Step 4: implement.** `PlacementStep` = `BattleMap` with `actions.onCellClick/onTokenClick` (+hover for cursor) and the tray + toolbar; logic only from `useBattlePlacement`. Reuse HUD kit (`components/hud`) buttons/panels — no new design tokens. Mobile: tray under the map.
- [ ] **Step 5:** tests pass; `pnpm exec eslint --fix components/battle/setup lib/hooks/battles/setup`. **Commit** `feat(battle): placement tab in battle setup`.

---

### Task 6: Zone drawing UI

**Files:** create `components/battle/setup/placement/{ZoneToolbar,ZoneOverlay}.tsx`; modify `PlacementStep.tsx`; tests alongside.

- [ ] **Step 1: failing tests.** Toggle «Зони» → choose «Партія»/«Вороги»; drag between two cells adds a rect (overlay renders it in the side's color class); drag preview rect while dragging; click on an existing rect in zone mode removes it; leaving zone mode restores placement clicks; zones survive tab switches (state in form); `startZones` present in the submitted payload (assert via the form's submit data in `useBattleForm` test).
- [ ] **Step 2:** FAIL. **Step 3:** implement overlay as an SVG/absolute layer in the map's cell coordinates (reuse cell→pixel helpers from `lib/utils/battle/grid/layout.ts`); colors via existing HUD tokens (ally/enemy side tokens used for token rings; no new palette).
- [ ] **Step 4:** pass. **Step 5: commit** `feat(battle): start zone drawing`.

---

### Task 7: Texts, what's-new, docs

**Files:** `messages/{uk,en}/battleSetup.json`, `messages/{uk,en}/whatsNew.json`, `lib/onboarding/whats-new.ts` (add `{ id: '2026-12-14-battle-pre-placement', date: '2026-12-14', audience: 'dm' }` at the top of `CORE_WHATS_NEW`), `docs/architecture/battle.md` (new subsection «Розстановка до старту»: data, privacy, server apply, where tests are), `docs/STATUS.md`.

- [ ] **Step 1:** add all keys used in Tasks 5–6 in both locales (uk/en parity is enforced by the i18n tests); onboarding hint only if the tests of `onboarding` require a help article for a new screen — run `pnpm test:related lib/onboarding messages` and follow failures.
- [ ] **Step 2:** `pnpm test:related lib/onboarding lib/i18n` → pass. **Step 3: commit** `docs+i18n: pre-placement texts, what's new, architecture notes`.

---

### Task 8: Verification and hand-off

- [ ] **Step 1:** one full run: check `ps -Ao pid,pcpu,command -r | grep -E "eslint|vitest|next"` is quiet, then `pnpm test:run` once; `pnpm cycles`; `pnpm lint:dirs --changed main`; `pnpm exec tsc --noEmit`.
- [ ] **Step 2: `/simplify`** on the branch diff (1–2 agents max), then the final Opus review of the whole branch.
- [ ] **Step 3: live check (owner rule).** Ask the owner whether a preview push is wanted (build cost). If yes: on the preview, as DM create a battle with a unit ×3 (one reserved), a hero and an enemy on a library map → open «Розстановка» → draw both zones → «Розставити автоматично» → drag one token → «Зберегти» → reopen (positions persist) → start → tokens at planned cells, reserved unit absent; open the same battle as a player in a second session before start and confirm via DevTools network that the response has no `starts`/`startZones`. If no preview is deployed, state that explicitly instead of claiming done.
- [ ] **Step 4:** report to the owner; merge to local `main` only after review + «так»; `git mv` spec and plan to `docs/archive/superpowers/` in the merge commit; remove the worktree.

## Self-Review (done)

- Spec coverage: data (T1), logic (T2), server + privacy (T3), state/zones (T4), tab/keyboard/auto/clear/out-of-map (T5), zones UI (T6), i18n/what's-new/docs (T7), tests/live (T8). Not in v1 items are untouched.
- Names consistent: `StartSlot`, `startSlotsOf`, `startCellError`, `autoPlaceStarts`, `trimStarts`, `startsBySlot`, `useBattlePlacement`, `useStartZoneDraw`, `StartRect`, `startZones`, `starts`.
- Known soft spots, resolved inside the owning step rather than left open: the preview-participant builder (T5 step 1), the non-DM map filter location (T3 step 1), the map-replace points that must reset zones (T4 step 3).
