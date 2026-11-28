# DM Battle Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the scattered DM battle tools (DM drawer, Tools drawer, 11-chip brush row) with the agreed variant C layout, render hazards as animated WebGL elemental textures, and add an animated battle-start intro.

**Architecture:** Three independent stages on one branch `feat/dm-battle-tools` (worktree `../dnd-tracker-dmtools`). Stage 1 is pure UI over existing hooks/mutations (no API changes): a pure tool catalog + "in use" predicates drive a floating DM drawer (accordion of blocks), a left map-tool palette with a settings card, and DM actions inside the existing token bubble. Stage 2 adds one WebGL2 canvas layer inside `MapStage` fed by low-res mask textures; the SVG hazard render stays as fallback. Stage 3 is a client-only overlay triggered by a status transition.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Tailwind, next-intl, TanStack Query, WebGL2, Vitest (+happy-dom).

**Spec:** `docs/superpowers/specs/2026-11-28-dm-battle-tools-design.md`; prototype (layout/animation/shader reference): `docs/superpowers/specs/2026-11-28-dm-battle-tools-prototypes.html` (variant C; GLSL at lines ~737–945).

## Global Constraints

- No server/API/schema changes. Mutations only via existing `useBattleScene().actions.*`, `useDmParticipantActions`, `useMapTerrainTool`/`terrain-brush.ts`, `useBattleMapScene` tools.
- DM UI shows only when `viewer.isDM && !viewer.readOnly` (player view `P` sets `readOnly`); log + settings buttons are for everyone.
- Components never import `@/lib/api/*` or call `fetch`; logic in hooks, pure logic in `lib/utils/battle/dm-tools/` with `__tests__/`.
- All texts in `messages/{uk,en}/battleDm.json` / `battle.json`; tool texts under `battleDm.tools.<id>.{name,hint}`. No Cyrillic in code. Comments English, minimal.
- Buttons: icon + 1–2-word name; description and hotkey only in the tooltip (open delay ~280 ms). Participant actions: icon-only with tooltip + `aria-label`.
- All animations `motion-safe:`; `prefers-reduced-motion` → none. Height animations via `grid-template-rows: 0fr → 1fr`.
- Persisted per-viewer UI state via `createStorageValue` (`lib/hooks/common/storage-value.ts`); keys: `dm-tools-mode` (`simple|advanced`, default `simple`), `dm-tools-layout` (JSON: `{ drawerOpen, paletteOpen, blocks: Record<BlockId, boolean> }`).
- Hazard FX: WebGL2 only; DPR cap 1.5 on coarse pointer, 2 otherwise; phone renders at 0.5 resolution; paused when `document.hidden`; `useFxEnabled().enabled === false` or reduced motion → one static frame; no WebGL2 / `webglcontextlost` → existing SVG render.
- Intro: once per battle per tab (`sessionStorage` key `intro:<battleId>`), ~4.5 s, skippable by click/Esc; off when FX disabled or reduced motion.
- Agents run only `pnpm test:related <files>` / `pnpm test:changed` and `pnpm exec eslint --fix <files>`; the full suite runs once at the end (Task 14).

## Review Focus

1. DM hides the palette while a brush is active → map clicks must stop being captured (`closeTools()` fires, `busy` false). Test in Task 7.
2. Player view (`P`) toggled while the DM drawer/palette/bubble actions are open → all DM UI disappears, log + settings remain; toggling back restores the remembered layout. Test in Task 8.
3. Hazard cells inside fog → a player must not see the texture (fog layer sits above the canvas; the DM outline/tags never render for players). Test in Task 11 (canvas DOM order + `isDM` gating).
4. Player whose client was offline during start, then loads an ACTIVE round-1 battle with log entries → no intro (only when no actions yet); reload of the same tab after the intro → no replay. Test in Task 12.
5. Simple mode hides a tool that is already in use (fog on, legendary participant, spell zone, edges, reserve) → it must still be visible. Test in Task 1 (fixture table).

## File map

Create:
- `lib/utils/battle/dm-tools/catalog.ts` — tool ids, block, tier, hotkey, icon key.
- `lib/utils/battle/dm-tools/usage.ts` — `toolsInUse`, `visibleTools`.
- `lib/hooks/battle/useDmToolsMode.ts`, `lib/hooks/battle/useDmToolsLayout.ts`.
- `components/battle/dm/tools/{ToolTile,DmBlock,DmToolsDrawer,BattleBlock,PartyBlock,AtmosphereBlock,SoundBlock,ParticipantActions,HpInline}.tsx`.
- `components/battle/scene/top/{BattleLogButton,BattleSettingsButton,DmReopenButton}.tsx`.
- `components/battle/map/panels/{MapToolPalette,BrushSettingsCard,BrushHud}.tsx`.
- `lib/utils/battle/grid/hazard-mask.ts` — `hazardMaskCells`, `hazardChannelOf`.
- `components/battle/map/hazard-fx/{HazardFxCanvas.tsx,renderer.ts,shader.ts,mask-texture.ts,HazardTags.tsx}`.
- `lib/utils/battle/intro.ts` — `shouldPlayIntro`; `lib/hooks/battle/useBattleStartIntro.ts`.
- `components/battle/scene/intro/BattleStartIntro.tsx` (+ `intro.css` if keyframes are needed).

Delete (Task 8): `components/battle/dm/DmQuickActionsPanel.tsx`, `DmParticipantRow.tsx`, `components/battle/map/panels/MapTerrainToolbar.tsx`, `components/battle/scene/drawers/{DrawerRail.tsx,ToolsDrawer.tsx,rail-items.ts}` and their tests (`DrawerRail.test.tsx`, `DmParticipantRow.test.tsx`, `MapTerrainToolbar.test.tsx`, `DmQuickActionsPanel-initiative.test.tsx` → content moved to new tests). `MapToolsSlotContext` removed from `MapToolsSlot.tsx` (keep `MapPreviewSlotContext`).

## Decisions from code reconnaissance

- **Camera / canvas placement:** `MapStage` renders one absolutely positioned div of `size * pxPerUnit` inside `MapTransformLayers` (CSS translate+scale; optional 90° rotation wrapper). `HazardFxCanvas` goes inside that div **after the tiles `data-map-bleed-source` block and before the `<svg>`**, `absolute inset-0`, so camera/zoom/rotation/tiles come for free, grid lines/marks/walls draw above it, fog (`MapFogLayer`) and tokens stay above. Canvas backing size = `cols*16 × rows*16` scaled by DPR cap (not by zoom: blurred texture, upscale is fine). Must be outside `data-map-bleed-source` (bleed copies that block).
- **GridStatic:** gets `hazardFx?: boolean`; when true it skips the hazard fill, ember layer and `battle-map-flame` uses (keeps everything else). `HazardFxCanvas` reports `onLive(boolean)`; `MapStage` keeps `const [fxLive, setFxLive] = useState(false)` and passes it to `GridLayer → GridStatic`. Not live → SVG fallback unchanged.
- **Slots:** `MapToolsSlotContext` exists only to portal tools into the Tools drawer; the palette now renders directly in `BattleMapPanel` (former `noHost` path), so the context is deleted and `inRow`/`noHost` collapse. `MapPreviewSlotContext` stays: the player-preview select from `MapFogControls` is hosted by `AtmosphereBlock`. The "hidden host must not leave a tool grabbing clicks" effect becomes: palette hidden (`layout.paletteOpen === false`) or DM drawer readOnly → `closeTools()` when `busy`. On phone the fog controls render inline in the fog brush card instead of the slot portal.
- **DrawerRail / railKeys / useSceneDrawers:** rail and Tools drawer disappear. `useSceneDrawers` shrinks to `SceneDrawerKey = 'log' | 'reserve'` (DM drawer open state moves to `useDmToolsLayout`). Tests `DrawerRail.test.tsx` deleted; `floating-panels.test.tsx`, `desktop-layout-click-through.test.tsx`, `MobileBattleLayout.test.tsx`, `top-bar.test.tsx` updated to the new buttons.
- **Reserve for non-DM:** players open the existing reserve `BattleDrawer` via a "Reserve (N)" item in `BattleSettingsButton` (shown when `hasMap && reserve.length > 0`). DM: reserve list inside `PartyBlock` (advanced, or simple when in use).
- **Participant popover:** `TokenBubble` already opens on token click for everyone and handles anchoring/Esc/outside click; DM actions are a `ParticipantActions` section appended inside it when `isDM && !readOnly` and no brush is active (`mapBusy`). No separate popover component. On phone the bubble is already a bottom card.
- **PREPARED → ACTIVE trigger:** `BattleScreen` switches from `BattlePreparationView` to the layouts when `battle.status` changes (DM after `actions.start`, players via the delta/refetch). `useBattleStartIntro(battle)` keeps the previous status in a ref and decides via `shouldPlayIntro`; the overlay mounts in the active branch of `BattleScreen`.
- **Dice after intro:** while the intro plays the FX queue must hold. Use the existing `setFxBusy(true/false)` gate if `useBattleFxQueue` already waits on `useFxBusy`; otherwise add a `holdFxQueue(on: boolean)` store next to `fx-busy.ts` that `useBattleFxQueue` respects (Task 13 checks which).
- **DM drawer on phone:** `BattleDrawer` already switches to `ResponsiveDialog` below `DESKTOP_QUERY`; `DmToolsDrawer` uses it on phone with `audio.player: false` semantics preserved (`AudioDock placement="strip"` stays on the stage), and the desktop floating panel otherwise.

---

## Stage 1 — Layout

### Task 1: Tool catalog and "in use" predicates

**Files:**
- Create: `lib/utils/battle/dm-tools/catalog.ts`, `lib/utils/battle/dm-tools/usage.ts`, `lib/utils/battle/dm-tools/index.ts`
- Test: `lib/utils/battle/dm-tools/__tests__/usage.test.ts`

**Interfaces — Produces:**
```ts
export type DmBlockId = 'battle' | 'party' | 'map' | 'atmosphere' | 'sound';
export type DmToolsMode = 'simple' | 'advanced';
export type DmToolId =
  // battle
  | 'rollInitiative' | 'completeBattle' | 'reorderInitiative' | 'buffEnemies' | 'debuffEnemies' | 'resetBattle'
  // party
  | 'addParticipant' | 'castSpell' | 'randomUnits' | 'refreshSources' | 'reserve'
  | 'pHp' | 'pConditions' | 'pKill' | 'pRemove' | 'pControl' | 'pLegendary' | 'pLair' | 'pToReserve'
  // map (palette)
  | 'place' | 'wall' | 'difficult' | 'hazard' | 'erase' | 'barrier' | 'eraseZone'
  | 'edgeWall' | 'edgeBars' | 'edgeErase' | 'edgeBreak' | 'edgeRestore'
  | 'fog' | 'background' | 'updateMap' | 'motion' | 'modeTools'
  // atmosphere
  | 'weather' | 'playerView' | 'fx' | 'followTurn';
export interface DmToolDef { id: DmToolId; block: DmBlockId; tier: DmToolsMode; hotkey?: string }
export const DM_TOOLS: readonly DmToolDef[];
export interface DmToolUsageInput {
  hasFog: boolean; hasEdges: boolean; hasSpellZones: boolean; hasBarrier: boolean;
  hasLegendary: boolean; hasLair: boolean; reserveCount: number; hasControlled: boolean;
  hasMotion: boolean; modeActive: boolean;
}
export function toolsInUse(input: DmToolUsageInput): ReadonlySet<DmToolId>;
export function visibleTools(block: DmBlockId, mode: DmToolsMode, inUse: ReadonlySet<DmToolId>): DmToolDef[];
```
Tiers follow the spec table (simple: rollInitiative, completeBattle, addParticipant, pHp, pConditions, pKill, pRemove, place, wall, difficult, hazard, erase, weather, playerView, and AudioDock/Soundboard which are not tools). `toolsInUse` maps: `hasFog→fog`, `hasEdges→edge*` (all five), `hasSpellZones→eraseZone`, `hasBarrier→barrier`, `hasLegendary→pLegendary`, `hasLair→pLair`, `reserveCount>0→reserve`, `hasControlled→pControl`, `hasMotion→motion`, `modeActive→modeTools`.

- [ ] **Step 1: Write failing tests** — table-driven: for each `DmBlockId`, `visibleTools(block,'simple',∅)` equals the spec "Простий" column ids; `'advanced'` = simple + advanced column; each `toolsInUse` flag makes its tool appear in simple mode (5 fixture rows from Review Focus #5 at minimum: fog, legendary, spell zone, edges, reserve); unique ids; `nextTurn` absent from the catalog.
- [ ] **Step 2:** `pnpm test:run lib/utils/battle/dm-tools` → FAIL.
- [ ] **Step 3:** Implement catalog (ordered as displayed) and pure functions.
- [ ] **Step 4:** Tests PASS; `pnpm exec eslint --fix lib/utils/battle/dm-tools`.
- [ ] **Step 5:** Commit `feat(dm-tools): tool catalog and in-use predicates`.

### Task 2: Mode + layout hooks

**Files:**
- Create: `lib/hooks/battle/useDmToolsMode.ts`, `lib/hooks/battle/useDmToolsLayout.ts`, `lib/hooks/battle/useDmToolsUsage.ts`; export from `lib/hooks/battle/index.ts`
- Test: `lib/hooks/battle/__tests__/useDmToolsMode.test.tsx`, `useDmToolsLayout.test.tsx`

**Interfaces — Produces:**
```ts
export function useDmToolsMode(): { mode: DmToolsMode; setMode(m: DmToolsMode): void };
export interface DmToolsLayout { drawerOpen: boolean; paletteOpen: boolean; blocks: Record<Exclude<DmBlockId,'map'>, boolean> }
export function useDmToolsLayout(): DmToolsLayout & {
  setDrawerOpen(v: boolean): void; setPaletteOpen(v: boolean): void; toggleBlock(id: Exclude<DmBlockId,'map'>): void };
// reads battle/map/participants from useBattleScene + useDmParticipantActions-compatible predicates
export function useDmToolsUsage(): ReadonlySet<DmToolId>;
```
Defaults: `drawerOpen: true`, `paletteOpen: true`, blocks `{ battle: true, party: true, atmosphere: false, sound: false }`. Both use `createStorageValue` with a codec that falls back to defaults on bad JSON / unknown mode. `useDmToolsUsage` derives input: `hasFog = !!map?.fog`, `hasEdges = !!(map?.walls?.length || map?.bars?.length || Object.keys(map?.doors ?? {}).length)`, `hasSpellZones = Object.keys(map?.spellZones ?? {}).length > 0`, `hasBarrier` = any terrain cell `kind==='barrier'`, `hasLegendary/hasLair` via the same helpers `DmParticipantRow` uses today (`lair.present`, legendary budget > 0), `hasControlled` = `dmControl` non-empty, `hasMotion = !!map?.motion`, `modeActive = !!activeModeWithConfig(map)`.

- [ ] **Step 1: Failing tests** — mode defaults `simple`, persists across remount, garbage in storage → `simple`; layout toggles persist, bad JSON → defaults, `storage` throws → in-memory still works.
- [ ] **Step 2–4:** implement, PASS, eslint.
- [ ] **Step 5:** Commit `feat(dm-tools): persisted mode and layout hooks`.

### Task 3: ToolTile, DmBlock, i18n

**Files:**
- Create: `components/battle/dm/tools/ToolTile.tsx`, `components/battle/dm/tools/DmBlock.tsx`
- Modify: `messages/uk/battleDm.json`, `messages/en/battleDm.json` (`tools.<id>.{name,hint}` for every `DmToolId`, `blocks.<id>`, `drawer.{title,hide,reopen,simple,advanced}`, `palette.{title,hide,show,brush,done,esc}`)
- Test: `components/battle/dm/tools/__tests__/tool-tile.test.tsx`, `lib/__tests__` i18n key parity is already covered by existing tests — add `dm-tools-i18n.test.ts` asserting every `DM_TOOLS` id has `name`+`hint` in both locales.

**Interfaces — Produces:**
```tsx
export function ToolTile(props: { tool: DmToolId; icon: LucideIcon; onClick(): void; active?: boolean;
  disabled?: boolean; disabledHint?: string; danger?: boolean; compact?: boolean /* icon-only */; 'data-tour'?: string }): JSX.Element;
export function DmBlock(props: { id: Exclude<DmBlockId,'map'>; icon: LucideIcon; open: boolean; onToggle(): void; children: ReactNode; 'data-tour'?: string }): JSX.Element;
```
ToolTile = `HudButton` + `components/ui/tooltip` (`delayDuration={280}`), tooltip text `hint` + hotkey `<kbd>`; `compact` renders icon only with `aria-label=name`; disabled tile still shows tooltip (wrap in span) with `disabledHint`. DmBlock = header button (`aria-expanded`) + body in `grid grid-rows-[0fr] motion-safe:transition-[grid-template-rows] data-[open]:grid-rows-[1fr]` with inner `overflow-hidden`.

- [ ] **Step 1: Failing tests** (happy-dom): tile renders name, tooltip content on focus has hint + hotkey; compact tile has aria-label and no visible text; DmBlock toggles `aria-expanded` and calls `onToggle`; i18n parity test.
- [ ] **Step 2–4:** implement, PASS, eslint.
- [ ] **Step 5:** Commit `feat(dm-tools): tool tile, accordion block, texts`.

### Task 4: ParticipantActions (+ inline HP) replacing DmParticipantRow

**Files:**
- Create: `components/battle/dm/tools/ParticipantActions.tsx`, `components/battle/dm/tools/HpInline.tsx`
- Test: `components/battle/dm/tools/__tests__/participant-actions.test.tsx` (port the assertions of `DmParticipantRow.test.tsx`: confirm on kill/remove/to-reserve, lair toggle, legendary, control)

**Interfaces — Consumes:** `useDmParticipantActions().row` handlers (same props `DmParticipantRow` receives today: `onChangeHp`, `onConditions`, `onLegendary`, `onToggleLair`, control/kill/remove/reserve). **Produces:**
```tsx
export function ParticipantActions(props: { participant: BattleParticipant; handlers: DmParticipantRowHandlers;
  mode: DmToolsMode; inUse: ReadonlySet<DmToolId>; layout: 'row' | 'popover' }): JSX.Element;
export function HpInline(props: { participant: BattleParticipant; pending: boolean; onApply(newHp: number): void }): JSX.Element; // −/+ steppers, number field, apply
```
Export the handler type from `DmParticipantRow` contents into `ParticipantActions.tsx` as `DmParticipantRowHandlers`. Icons via `ToolTile compact`. `row` layout = name + HP + icons in one line (expandable to HpInline on HP click); `popover` layout = HpInline always visible + icon row. Advanced-only icons (`pControl`, `pLegendary`, `pLair`, `pToReserve`) via `visibleTools('party', mode, inUse)` plus per-participant presence (legendary only if the participant has it).

- [ ] **Step 1–4:** failing tests (simple mode hides control/lair; advanced shows; legendary icon only for participants with legendary; HpInline clamps to `[0, maxHp]` and applies) → implement → PASS → eslint.
- [ ] **Step 5:** Commit `feat(dm-tools): participant actions with inline HP`.

### Task 5: DM drawer blocks

**Files:**
- Create: `components/battle/dm/tools/{BattleBlock,PartyBlock,AtmosphereBlock,SoundBlock,DmToolsDrawer}.tsx`
- Modify: `components/battle/dm/DmPanel.tsx` (hosts the drawer + all dialogs formerly in `DmQuickActionsPanel`: `SystemDialog`/`ConditionsDialog`, `InitiativeOrderDialog`, `LegendaryActionDialog`, plus existing Add/HP/Caster/Awaiting/SpellBook)
- Test: `components/battle/dm/tools/__tests__/dm-tools-drawer.test.tsx`

**Content:**
- `BattleBlock`: rollInitiative (`data-tour="battle.initiative-roll"`), completeBattle (ACTIVE only, opens `onComplete` → `CompleteBattleDialog`), advanced: reorderInitiative, buff/debuff (only `canScale`, tooltips = current scale text), resetBattle with **inline confirm** (button turns into "Confirm / Cancel" pair for 4 s; `data-tour="battle.reset"`). No next-turn here.
- `PartyBlock` (`data-tour="battle.dm-participants"`): addParticipant, advanced castSpell/randomUnits/refreshSources; list of `ParticipantActions layout="row"`; reserve sub-list (`ReserveGroup`) when `reserve` visible.
- `AtmosphereBlock`: `MapWeatherPicker` (from `scene.weatherTool`), `BattlePlayerViewToggle` (tile, hotkey `P`), advanced: FX toggle (`useFxEnabled`), follow-turn toggle (`scene.followTurn`), and the `MapPreviewSlotContext` host `<div ref>`.
- `SoundBlock`: `AudioDock placement="corner"` (desktop only; phone keeps strip on the stage) + `SoundboardPanel`.
- `DmToolsDrawer({ onComplete, phone })`: desktop = floating panel `absolute top-14 right-3 w-[340px] max-h-[calc(100%-…)] overflow-y-auto` with `HUD_GLASS`, header: title, Simple/Advanced segmented switch (`HudChipTabs`), hide button (`data-tour="battle.dm-close"`); slide/fade `motion-safe` transition, stays mounted when hidden (`inert` + `hidden` after transition) so `AudioDock` keeps playing. Phone = `BattleDrawer` (`ResponsiveDialog`) with the same blocks. Open state from `useDmToolsLayout`. Esc closes (keep existing handler semantics: ignore `defaultPrevented`).
- Weather/fog/preview tool objects come from `useBattleMapScene`; to avoid a second scene instance, expose the needed tools through a small context `MapToolsContext` provided by `BattleMapPanel` (value: `{ weatherTool, followTurn, fogTool, … } | null`) and consumed by blocks; null (columns view / no map) → those tiles hidden.

- [ ] **Step 1: Failing tests:** drawer renders 4 blocks; hide → `drawerOpen=false` and content `inert`; simple mode hides reorder/buff/reset, advanced shows; reset needs second click; Esc closes; non-DM renders nothing.
- [ ] **Step 2–4:** implement, PASS, eslint on `components/battle/dm`.
- [ ] **Step 5:** Commit `feat(dm-tools): floating DM drawer with accordion blocks`.

### Task 6: Top-right buttons (log, settings, DM reopen)

**Files:**
- Create: `components/battle/scene/top/{BattleLogButton,BattleSettingsButton,DmReopenButton}.tsx`
- Test: `components/battle/scene/__tests__/top-buttons.test.tsx`

**Interfaces:**
```tsx
export function BattleLogButton(props: { open: boolean; onToggle(): void }): JSX.Element; // data-tour="battle.log", hotkey L (ignore when typing in inputs)
export function BattleSettingsButton(props: { view?: { mode: BattleViewMode; set(m): void }; tabs?: { value: MobileBattleTab; set(t): void }; onOpenReserve?(): void }): JSX.Element;
export function DmReopenButton(): JSX.Element | null; // visible when DM && !readOnly && !drawerOpen; data-tour="battle.dm-open"
```
Settings dropdown (`components/ui/popover`, scale+fade): view map/columns (desktop) or map/allies/enemies tabs (phone) — moved from `ToolsContent`; FX toggle (players) ; player-view toggle (DM, also in Atmosphere); "Reserve (N)" when `onOpenReserve`; links "To campaign", "Help". The log keeps using the existing `BattleDrawer drawer="log"` (desktop side sheet) — the button just toggles `log`.

- [ ] **Step 1–4:** tests: `L` toggles log, not when focus is in an input; settings shows reserve item only with reserve; player sees no DM items; DmReopenButton hidden when drawer open → implement → PASS → eslint.
- [ ] **Step 5:** Commit `feat(battle): log and settings buttons for everyone`.

### Task 7: Map tool palette, brush card, brush HUD

**Files:**
- Create: `components/battle/map/panels/{MapToolPalette,BrushSettingsCard,BrushHud}.tsx`
- Modify: `components/battle/map/panels/BattleMapPanel.tsx` (replace chip row + `MapTerrainToolbar`; drop `useMapToolsSlot`, `inRow`, `noHost`; provide `MapToolsContext` from Task 5), `components/battle/map/panels/MapToolsSlot.tsx` (delete `MapToolsSlotContext`/`useMapToolsSlot`)
- Test: `components/battle/map/panels/__tests__/map-tool-palette.test.tsx`; update `BattleMapPanel.test.tsx`

**Behaviour:**
- `MapToolPalette({ scene, mode, inUse, phone })`: vertical column top-left under the round badge (desktop), horizontal row under initiative (phone); groups with separators: [place] · [wall, difficult, hazard, erase] · adv [barrier, eraseZone] · adv/desktop [edgeWall, edgeBars, edgeErase, edgeBreak, edgeRestore] · adv [fog, background, motion, updateMap, modeTools (`ui.Toolbar`)]. Terrain tiles select a brush directly: `terrainTool.active ? setBrush : (terrainTool.toggle(), setBrush)` — expose a helper `selectBrush(kind)` in `useMapTerrainTool` if missing. Edge-disabled reasons (`edgesDesktopOnly`, `edgesLinked`, `edgesDisabledMode`) → `disabledHint` on the tile (no inline text). `data-tour="battle.map-tools"` on the palette root. Hide button → `setPaletteOpen(false)`, leaves a small tab that reopens.
- `BrushSettingsCard`: beside the palette (below on phone); hazard: name, dice (with `HAZARD_DICE_PATTERN` invalid state), damage type select; barrier: rounds; fog: `MapFogToolbar` (+ `MapFogControls` inline on phone); background/motion/weather panels reuse `MapBackgroundPanel`/`MapMotionPanel`; mode: `ui.EditPalette`.
- `BrushHud`: bottom-center pill "Brush: <name> · Done · Esc"; Done/Esc → `scene.closeTools()`.
- Effect: `if ((!paletteOpen || readOnly) && busy) closeTools()`.

- [ ] **Step 1: Failing tests:** simple palette shows 5 tools (place, wall, difficult, hazard, erase); advanced adds the rest; selecting hazard opens the card with name/dice/type; Esc/Done closes the tool (`busy` → false via `onBusyChange`); hiding the palette with an active brush calls `closeTools` (Review Focus #1); touch hides edge tiles; disabled edge tile exposes the hint.
- [ ] **Step 2–4:** implement, PASS, eslint on `components/battle/map/panels`.
- [ ] **Step 5:** Commit `feat(battle-map): DM tool palette with brush settings card`.

### Task 8: Layout integration, bubble actions, removals

**Files:**
- Modify: `components/battle/scene/layout/{DesktopBattleLayout,MobileBattleLayout}.tsx`, `lib/hooks/battle/useSceneDrawers.ts` (keys `'log' | 'reserve'`), `components/battle/map/bubble/TokenBubble.tsx` (append `ParticipantActions layout="popover"` for DM, hide while `mapBusy`), `components/battle/dm/DmPanel.tsx`
- Delete: files listed in File map + their tests
- Test: update `components/battle/scene/__tests__/{MobileBattleLayout,desktop-layout-click-through,top-bar,screen-player-view,player-view-guarantee}.test.tsx`, `components/battle/scene/drawers/__tests__/floating-panels.test.tsx`; new `components/battle/map/bubble/__tests__/token-bubble-dm.test.tsx`

**Desktop:** remove `HudBlock block="tools"` + `DrawerRail` + `ToolsDrawer` + `MapToolsSlotContext` provider and `--hud-rail-w` observer; top-right cluster `absolute top-2 right-3 z-50 flex gap-1.5`: `BattleSettingsButton`, `BattleLogButton`, `DmReopenButton`; `DmPanel` renders `DmToolsDrawer`; `--hud-side-w` = 340px when DM drawer open (so initiative width + dock column keep clear). **Phone:** top-right icons (settings, log, DM) replace the `Ellipsis` menu; palette row under initiative; DM drawer = bottom sheet; collapsed → strip button "DM panel" above the dock. `useHudHotkey` unchanged.

- [ ] **Step 1: Failing tests:** player view (`readOnly`) hides drawer, palette, bubble DM actions, reopen button — log and settings remain; toggling back restores drawer open state (Review Focus #2); DM bubble shows HP inline and kill; player bubble shows none; click-through test: map receives clicks through the floating cluster gaps.
- [ ] **Step 2–4:** implement, run `pnpm test:changed`, fix, eslint `--fix` on touched dirs; `pnpm cycles`.
- [ ] **Step 5:** Commit `feat(battle): variant C scene layout, remove rail and tools drawer`.

### Task 9: Onboarding, tours, whatsNew

**Files:** `lib/onboarding/demo-tours.ts`, `lib/onboarding/whats-new.ts`, `messages/{uk,en}/{whatsNew,onboarding}.json` (step texts mentioning the old drawers), `lib/onboarding/__tests__/*` (coordinator/anchor tests)

Anchor mapping: `battle.map-tools` → palette root; `battle.dm-open` → `DmReopenButton` (tour step `dm-actions` must first ensure the drawer is open: use `clickFromTarget: 'battle.dm-open'` only when hidden — if the engine can't express "only when", make the step anchor `battle.dm-actions` on the drawer and drop the click); `battle.dm-actions` → BattleBlock; `battle.log` → `BattleLogButton`; `battle.reset` → reset tile (advanced: the tour switches nothing — set step `optional: true`); music tour steps `tools`/`dock` and battle step `audio` → anchor `battle.dm-sound` on `SoundBlock` (open block on click: `clickFromTarget: 'battle.dm-sound'`). Add whatsNew entry `dmBattleTools` (uk/en): new DM panel, palette, simple/advanced, hazard textures, battle intro.

- [ ] Steps: update tours + texts → `pnpm test:related lib/onboarding/demo-tours.ts lib/onboarding/whats-new.ts` → eslint → commit `feat(onboarding): tours and whats-new for DM battle tools`.

---

## Stage 2 — Hazard textures (independent of Stage 1)

### Task 10: Hazard mask cells

**Files:** Create `lib/utils/battle/grid/hazard-mask.ts` (export from `lib/utils/battle/grid/index.ts`); Test `lib/utils/battle/grid/__tests__/hazard-mask.test.ts`

**Interfaces — Produces:**
```ts
export type HazardChannel = 'fire' | 'poison' | 'acid' | 'cold' | 'lightning' | 'necrotic' | 'generic';
export const HAZARD_TEXTURE_SLOT: Record<Exclude<HazardChannel,'generic'>, { tex: 0 | 1; rgb: 0 | 1 | 2 }>;
// fire→A.r, poison→A.g, acid→A.b, cold→B.r, lightning→B.g, necrotic→B.b
export interface HazardMaskCell { key: string; col: number; row: number; channel: HazardChannel; genericIndex?: number }
export function hazardChannelOf(type: string | undefined): HazardChannel; // undefined → 'fire'; unknown/other → 'generic'
export function hazardMaskCells(terrain: Record<string, TerrainCell> | undefined): { cells: HazardMaskCell[]; genericTypes: string[] };
```
Included cells: `isDamagingCell(cell) || (cell.kind==='hazard' && cell.untilRound !== undefined)` (same set GridStatic draws: damaging + timed); spell zones without damage excluded. `genericTypes` = distinct generic damage types in first-seen order (max 4, rest share index 3), `genericIndex` points into it. Memoised by `WeakMap` on the terrain object (pattern of `hazardCells`).

- [ ] Steps: failing tests (no-type → fire; `radiant` → generic idx 0; zone without damage excluded; timed hazard included; non-hazard kinds excluded; same terrain object → same result reference) → implement → PASS → eslint → commit `feat(hazard-fx): mask cells per element channel`.

### Task 11: WebGL renderer and canvas layer

**Files:**
- Create: `components/battle/map/hazard-fx/{shader.ts,renderer.ts,mask-texture.ts,HazardFxCanvas.tsx,HazardTags.tsx}`
- Modify: `components/battle/map/MapStage.tsx` (insert canvas between the bleed-source block and `<svg>`; `fxLive` state → `GridLayer`), `components/battle/map/grid/{GridLayer,GridStatic}.tsx` (`hazardFx` prop skips hazard fill/ember/flame)
- Test: `components/battle/map/hazard-fx/__tests__/{mask-texture,hazard-fx-canvas}.test.ts(x)`, update `components/battle/map/grid/__tests__` for `hazardFx`

**Interfaces:**
```ts
// shader.ts — VS/FS strings ported from the prototype + third sampler uC (generic: r,g,b,a = generic idx 0..3) and uniform vec3 uGeneric[4]
export const HAZARD_VS: string; export const HAZARD_FS: string;
// mask-texture.ts — pure-ish (needs a 2D canvas factory, injectable for tests)
export const MASK_PX_PER_CELL = 16;
export function drawMasks(cells: HazardMaskCell[], grid: { cols: number; rows: number; kind: GridKind }, make: (w: number, h: number) => OffscreenCanvas | HTMLCanvasElement): [CanvasImageSource, CanvasImageSource, CanvasImageSource];
// renderer.ts
export interface HazardRenderer { setMasks(m: [CanvasImageSource, CanvasImageSource, CanvasImageSource], genericColors: [number,number,number][]): void;
  frame(tSec: number, opts: { dm: boolean; grid: [number, number] }): void; resize(w: number, h: number): void; dispose(): void }
export function createHazardRenderer(canvas: HTMLCanvasElement): HazardRenderer | null; // null = no WebGL2 / compile failure
```
```tsx
export function HazardFxCanvas(props: { map: BattleMapConfig; isDM: boolean; phone: boolean; onLive(live: boolean): void }): JSX.Element | null;
export function HazardTags(props: { map: BattleMapConfig; round: number; cellPx: number }): JSX.Element | null; // DM, desktop only: "label · dice type · N rounds left" at the top-left cell of each connected region
```
Mask: cells drawn as filled cell polygons (square or hex via existing `gridMetrics`/hex helpers) on a sharp canvas, then `filter: blur(5px)` copy (pattern of prototype `buildMasks`). Generic colors from a small `HAZARD_GENERIC_COLORS: Record<string,[r,g,b]>` (radiant gold, thunder blue-violet, force magenta, psychic pink, physical/bleed dark red, default orange). Canvas: `absolute inset-0 pointer-events-none`, `aria-hidden`. Loop: one rAF; stop when `document.hidden` (visibilitychange) or `IntersectionObserver` reports not visible; `!fx.enabled || reducedMotion` → render a single frame at `t=0` and stop. DPR = `min(devicePixelRatio, coarse ? 1.5 : 2)`, phone × 0.5. `webglcontextlost` → `preventDefault`, `onLive(false)`, drop renderer (SVG fallback shows); `webglcontextrestored` → recreate. Rebuild masks only when `map.terrain` reference changes. `isDM` → `dm` uniform for the dashed outline. No hazard cells → render nothing, `onLive(false)`.

- [ ] **Step 1: Failing tests:** `drawMasks` with a fake canvas factory fills the right texture/channel per cell (spy on `fillStyle`/`fillRect` or read `getImageData` from happy-dom canvas if supported — otherwise assert the call log); `HazardFxCanvas` with `getContext('webgl2')` → null calls `onLive(false)` and renders no canvas content; `MapStage` DOM order: hazard canvas before `svg[data-fx-grid]` and before the fog layer (Review Focus #3); `GridStatic hazardFx` renders no `[data-hazard-flame]`; `HazardTags` absent for players and on phone.
- [ ] **Step 2–4:** implement, PASS (`pnpm test:related components/battle/map/MapStage.tsx components/battle/map/grid/GridStatic.tsx`), eslint on `components/battle/map`.
- [ ] **Step 5:** Commit `feat(hazard-fx): WebGL elemental hazard layer with SVG fallback`.

---

## Stage 3 — Battle start intro (independent of Stages 1–2)

### Task 12: Intro trigger

**Files:** Create `lib/utils/battle/intro.ts`, `lib/hooks/battle/useBattleStartIntro.ts` (export from index); Test `lib/utils/battle/__tests__/intro.test.ts`, `lib/hooks/battle/__tests__/useBattleStartIntro.test.tsx`

**Interfaces:**
```ts
export interface IntroInput { prevStatus: BattleStatus | null; status: BattleStatus; round: number; actionCount: number; seen: boolean; fxEnabled: boolean; reducedMotion: boolean }
export function shouldPlayIntro(i: IntroInput): boolean;
// true iff !seen && fxEnabled && !reducedMotion && status===ACTIVE && (prevStatus===PREPARED || (prevStatus===null && round===1 && actionCount===0))
export function useBattleStartIntro(): { playing: boolean; finish(): void; summary: { title: string; allies: number; enemies: number } };
```
Hook: `prevStatus` ref (null on first render), `seen` from `sessionStorage['intro:<battleId>']` (try/catch → treat as seen=false but never throw), sets the key when it starts playing; `actionCount` = battle log length from `useBattleScene().log`/`battle.actions` (whichever the scene exposes; check `useBattleScene`).

- [ ] Steps: failing table tests (PREPARED→ACTIVE plays; first load ACTIVE round 1 no actions plays; with actions no; round 2 no; seen no; fx off no; COMPLETED no — Review Focus #4) → implement → PASS → eslint → commit `feat(battle-intro): start trigger`.

### Task 13: BattleStartIntro overlay + FX hold

**Files:** Create `components/battle/scene/intro/BattleStartIntro.tsx` (+ keyframes in `components/battle/scene/intro/intro.css` imported by the component, or Tailwind arbitrary animations); Modify `components/battle/scene/BattleScreen.tsx` (mount in the active branch), `lib/hooks/battle/useBattleFxQueue.ts` / `fx-busy.ts` (hold while playing); Test `components/battle/scene/intro/__tests__/battle-start-intro.test.tsx`, `lib/hooks/battle/__tests__/battle-fx.test.tsx` (hold case)

Timeline (from prototype, total ~4.5 s): 0–0.4 s flash + crossed swords; 0.4–1.6 s title `battle.intro.title` + subtitle (`battle.name`, `battle.intro.sides` "{allies} heroes vs {enemies} foes"); 1.4–2.2 s map un-blur (overlay backdrop-filter fades); 2.0–3.2 s tokens drop: overlay adds `data-intro="tokens"` to the scene root, CSS in `battle-map.css` animates `[data-intro=tokens] [data-token]` with `animation-delay: calc(var(--i) * 60ms)` (set `--i` per token in `MapTokensLayer`); 3.0–3.8 s initiative chips highlight in turn (`[data-intro=init] [data-initiative-chip]`, same delay trick in `InitiativeTrack`); 3.6–4.5 s banner "Round 1 · Turn: X". Click/Esc → `finish()` immediately. While `playing`: FX queue held (if `useBattleFxQueue` already defers on `useFxBusy`, call `setFxBusy(true)` on start / `false` on finish; otherwise add `fxHold` store and make the queue wait on it). Texts in `messages/{uk,en}/battle.json` `intro.*`.

- [ ] **Step 1: Failing tests:** renders title/subtitle with counts; Esc and click call `finish`; unmount after timeline end (fake timers); FX queue does not start a queued dice spec while held and starts it after release.
- [ ] **Step 2–4:** implement, PASS, eslint.
- [ ] **Step 5:** Commit `feat(battle-intro): animated battle start overlay`.

---

## Finish

### Task 14: Gates, simplify, review, docs

- [ ] `pnpm test:run` (full, once), `pnpm cycles`, `pnpm lint:dirs --changed main`, `pnpm exec tsc --noEmit` — fix failures.
- [ ] `/simplify` on the branch diff (1–2 agents).
- [ ] Final Opus review of the branch vs spec; fix Critical/Important.
- [ ] Docs: `docs/architecture/battle.md` (DM tools layout, hazard FX layer, intro), `docs/architecture/ui-layers.md` (palette/drawer zones, slot removal), `docs/STATUS.md`.
- [ ] Commit `docs: DM battle tools, hazard FX, battle intro`.

### Task 15: Live run (Sonnet subagent)

`NODE_OPTIONS=--max-old-space-size=6144 pnpm build:local`, `RATE_LIMIT_ALLOW_MEMORY=1 next start`. Scenarios: DM desktop + phone viewport — each block, simple/advanced, each brush, hide palette with active brush, token bubble actions, player view `P`; player in a second window — log/settings, reserve item, sees textures for fire/poison/acid/cold/lightning/necrotic/radiant(generic), hazards under fog hidden; start a fresh battle — intro for DM and player, dice after intro; phone FPS with CPU throttling ≥ 30. Progress table in the report; delete leftover test battles. Merge to `main` only after the owner's «так».
