# Show P6d (live on the host console) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** During a show the DM switches slide layers on and off from the console (portrait "for later", rain, reveal zones, lightning strike), and draws on the stage with a laser pointer (fades) or a marker (stays until cleared or the slide changes). Players see every change in under half a second; a layer that is off never reaches their data.

**Architecture:**
- **Live state.** `ShowState.live = { flipped?, ink }` is stored inside the slide JSONB as `liveState` (next to `puzzleState`). `flipped` is server-only; `toClientShow` applies it to the public slide face and strips it. Moving to another slide writes a slide without `liveState`, so ink and toggles reset for free.
- **Commands.** `layer`, `ink`, `inkClear` go through the existing `POST /show` (`applyShowCommand` → `applyLiveCommand`, no deck/library load), own rate-limit scope `showLive`.
- **Deltas.** A live command publishes `{ seq, baseSeq, delta }` on `show-state`. Clients apply it when `cached.seq === baseSeq`, else refetch (one GET). A restricted slide or a delta over 8000 bytes sends a signal only.
- **Ephemeral.** Laser and in-progress marker chunks go through `POST /show/ephemeral` → Pusher `show-ephemeral` (no DB). Strike is an ephemeral one-shot flash.
- **Console.** `ShowLayerPanel` in the rail, `LiveInkBar` in the bar, `LiveInkSurface` over the stage. All controls are `HudToolTile` icons. One composing hook `useShowLiveDesk` keeps `page-client.tsx` thin.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod 4, TanStack Query, Pusher, Vitest (happy-dom), next-intl.

**Spec:** `docs/archive/superpowers/specs/2026-12-16-slide-tools-layers-design.md` (binding).
- In scope: §3 (live state, commands, deltas, ephemeral), §4 bucket 7 + overlay/reveal exit fades + `strike`, §6 (console), §7 "P6d", §2 guarantee tests for live.
- Carried in: P6b "manual layers not republished" (Task 1), P6c exit fades (Task 4), P6c Digit nit (Task 5).

**State left by P6c** (`.superpowers/sdd/2026-12-16-show-p6c-plan/progress.md`):
- `publicSlideFace(slide, flipped)` and `layerVisible` already take `flipped`; nothing passes it yet.
- `SHOW_EVENT_INLINE_MAX` (8000) guard already exists in `publishShow` (P6b moved it).
- `LightningFlash` (scheduled flashes) lives in `components/show/face/layers/CssAtmosphere.tsx`; `face/layers/` holds 10 files (full).
- `ShowNowCard` already shows notes and the hidden mark (P6a).

## Global Constraints

- **Branch and commits.** Work only in `/Users/silentfox/Work/dnd-tracker-show` on branch `feat/show-redesign`. Run `git branch --show-current` in the same command as each commit. Never touch `/Users/silentfox/Work/dnd-tracker`. Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- **Read first:** `CLAUDE.md`, `.claude/rules/components.md`, `docs/architecture/show.md`, `docs/architecture/ui-layers.md`.
- **Icons, not text (owner rule).** Every new control (laser, marker, colours, clear, layer on/off, strike) is a core `HudToolTile` (`components/hud/tool/HudToolTile.tsx`, `compact`) with `label={{ name, hint, hotkey? }}`. New icons are custom SVGs in `components/hud/icons/show/LiveIcons.tsx` on `PaletteSvg` (24 viewBox, stroke 1.6, round caps, body `fillOpacity .12–.14`), exported from `components/hud/icons/show/index.ts`. No text-only buttons, no `Switch`.
- **Taste.** Gold (`hud-frame-lit` via `state.active`) only for meaning: the active ink tool, a visible layer. No `bg-black/*`, `text-white`, `text-amber-*`, `animate-pulse`, `blur`, no hex in TSX; ink/laser colours come from `--ink-*` in `show-stage.css`.
- **Layering.** Components never `fetch` or import `@/lib/api/*`. Logic in hooks under `lib/hooks/show/live/` (new folder), re-exported from `lib/hooks/show/index.ts`. Pure code in `lib/utils/show/layers/`. `lib/**` never imports `components/**`.
- **Props ≤ 7, grouped.** `SlideFace` ends at 7 (`live` added), `ShowStage` 6, `ShowControlBar` 6, `ShowControlRail` 5. All new props on shared components are **optional**; `ScenarioShowDock`, `SlideThumb`, editor canvas are untouched.
- **Ratchets.** file-size 500 (watch `show-command.ts` 409, `show-store.ts` 249, `page-client.tsx` 165); folders ~10 files (`lib/utils/show/layers/` ends at 10, `components/show/face/layers/` stays 10 — new face files go to `components/show/face/`); raw-controls (the ink surface is a `div`), ui-scale, ui-layers, cycles, i18n (no Cyrillic in code), cyrillic-comments (comments English, minimal).
- **i18n.** Console texts go in the existing `show` namespace under `show.live.*` (the `/show` route loads `story` → `show`; it does not load `showEditor`, so effect names are duplicated under `show.live.effects.*` on purpose). Errors in `errors.json`. No new namespace (if ever: register in `global.d.ts` AppConfig + PackKey). Both `messages/uk` and `messages/en`. If `lib/i18n/__tests__/scope-size.test.ts` fails for `[id]/show` or `[id]/dm/show`, raise `lib/i18n/test/route-budgets.ts` to measured + 0.1 and say so in the commit message.
- **Reduced motion** (`useReducedMotion`): no strike flash, no exit fades (layers vanish at once), no chunk stretching; the laser still disappears after `LASER_FADE_MS` (no animation).
- **Verification per task.** Implementers do NOT run the full suite: `pnpm test:run <named files>` / `pnpm test:related <touched files>`, `pnpm exec eslint --fix <touched files>`, `pnpm cycles`, `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`; when UI is touched also `pnpm test:run lib/__tests__/{file-size,props-budget,raw-controls-baseline,ui-scale,ui-layers}.test.ts`. No per-task reviews.
- **Tests.** DOM tests start with `// @vitest-environment happy-dom`, sibling `__tests__/`. A test file with `vi.mock` is isolated (no registry) — fine here, show code reads no rule system.

## Reused (searched first)

- **Server:** `applyAndWriteShowCommand` (`lib/server/show/command-service.ts`, already skips deck/library for non-slide commands), `writeShowState`/`splitSlide`/`publishShow` (`show-store.ts`), `toClientShow`/`playerShowView`/`scrubSlide`/`isRestricted` (`player-view.ts`), `showForViewer`, `requireDM`, `parseBody`, `checkRateLimit` + `BATTLE_RATE_LIMITS` + `rateLimitResponse`, `safePusherTrigger`, `showChannelName`, `handleApiError`, `ContentError`.
- **Pure:** `publicSlideFace`/`layerVisible` (`visibility.ts`), `bucketOf` (`draft-layers.ts`), `simplifyStroke` (`simplify.ts`), `newLayerId`-style `token` (`ids.ts`), `sameSlideContent` (`same-slide.ts`), `mergeShow`, `refreshShowSlide`, `round4`/`clamp`.
- **Client:** `useShowControl` (mutation handlers), `writeShowSnapshot`, `usePusherShowSync` (the only subscriber of the show channel — see rulings), `useShowKeys` `extraKeys`, `useDeck`, `useNotify`, `useReducedMotion`, `subscribe` ticker (`lib/utils/canvas/ticker.ts`), `campaignPost`.
- **UI:** `HudToolTile`, `HudToolbar`, `PaletteSvg`, `EFFECT_ICONS`/`OverlayToolIcon`/`PenToolIcon`/`ZoneRevealToolIcon`/`LightningEffectIcon`, the `swatch` icon factory from `InkStyleBar`, `DrawingSvg` (renders stored marker strokes), `ImageRectFrame` (live layer sits inside, so coordinates match the image), `LightningFlash`/`CSS_OPACITY`, `ShowControlRail`/`ShowControlBar`/`ShowNowCard`, `motion-layer-*` keyframes in `app/motion.css`.
- **New, because nothing like it exists:** the live reducer and delta merge, the ephemeral relay route, the chunked ink capture and the ephemeral stroke store, the exit-fade hook, the console panel/bar and their icons.

## Planner rulings

- Ruling: The P6b carry is fixed by **refreshing the stored slide**, not by reading the deck on flip: `refreshShowSlide` compares slides with only `notes`/`hidden` stripped (layers intact), so a deck save that changes manual layers of the shown slide republishes it — the `layer` command stays deck-free as spec §3 demands (60 req/10 s path = one row read), and the stored slide stays the single source for `publicSlideFace` — cost: a save that edits only a manual layer bumps `seq` and sends one Pusher event whose public payload is unchanged.
- Ruling: `refreshShowSlide` keeps `live` for the same `slide.id` and prunes `flipped` to ids still in the slide; a different id drops `live` — spec §3 — cost: none.
- Ruling: `ShowState.live?: ShowLive` with `ShowLive = { ink: LiveStroke[]; flipped?: string[] }` (one type, `flipped` server-only like `trail`); `toClientShow` emits `live: { ink }` only when ink is non-empty — avoids two near-identical state types — cost: a new client path that skips `toClientShow` would leak `flipped` (guarantee test covers it).
- Ruling: `ink` carries `slideId`; a mismatch with `show.slide.id`, or a slide without `imageUrl`, is a silent no-op (`done(prev)`) — a marker committed just after a slide change must not land on the next slide — cost: one extra field vs spec.
- Ruling: Only one new error, `SLIDE_LAYER_NOT_FOUND` (422) for `layer`; no show → `SHOW_NOT_RUNNING` — minimal i18n — cost: none.
- Ruling: Live commands get their own schema `showLiveCommandSchema`; `POST /show` parses `showRouteCommandSchema` (= existing union + live), the assistant's `show.command` keeps `showCommandSchema` — AI-drawn ink makes no sense and the assistant tests stay untouched — cost: one extra schema export.
- Ruling: `commandShow` parses the body before the rate check, then picks scope `showLive` (60/10 s) for live actions and `show` (30/10 s) otherwise — spec §3 — cost: a malformed body is not rate-limited (it is cheap anyway).
- Ruling: Ephemeral limit is `showEphemeral: 90/10 s`, not 60 — chunks at 160 ms are 62.5/10 s, so 60 would throttle a 10-second laser — cost: ~50% more function calls in the worst case.
- Ruling: Ephemeral `ink` chunks carry a chunk index `i`; receivers insert by `i` — overlapping POSTs can arrive out of order — cost: one field.
- Ruling: The DM draws its own strokes locally and ignores echoes of its own `strokeId`s; strikes are not drawn locally, the DM sees the echo — keeps one render path, strike latency on the DM side is irrelevant — cost: none.
- Ruling: The `show-ephemeral` event is bound inside `usePusherShowSync` (new optional `onEphemeral` callback), not by a second `usePusherChannel` — `usePusherChannel` cleanup calls `pusher.unsubscribe(name)`, so two hooks on one channel would kill each other — cost: one extra parameter; `useShowEphemeral` therefore takes `(slideId)` instead of spec's `(campaignId, slideId)`.
- Ruling: Live commands use their own `useMutation` (shared handlers extracted from `useShowControl` as `useShowCommandMutation`) and a serial promise queue in `useShowLive` — `control.pending` must not block ←/→ while ink posts fly, and own live commands must not 409 each other — cost: a short queue under fast drawing.
- Ruling: `strike` flashes whenever the event's `slideId` is the visible slide, even if the lightning layer is off; intensity = that layer's intensity when it is in the public layers, else 2 — lets the DM strike without enabling the periodic storm — cost: none.
- Ruling: Exit fades follow spec §4: overlays fade 300 ms, reveal masks 600 ms (`LAYER_EXIT_MS`); drawings and effects vanish at once; entering reveals (closing a zone) appear at once — only the "reveal" moment is dramatic — cost: none.
- Ruling: `LiveInkSvg` lives in `components/show/face/` (not `stage/live/` as spec lists) and is rendered by `SlideFace` inside `ImageRectFrame` — it needs the natural aspect, which only `SlideFace` knows, and `face/layers/` is full — cost: none.
- Ruling: Chunk stretching (spec: points of a chunk spread over 160 ms) runs inside `LiveInkSvg` on the shared ticker at 30 fps, only while a stroke is growing — keeps `page-client` from re-rendering at 30 fps — cost: none.
- Ruling: Laser = colour `ember`, width `m`, glow class `show-laser`; marker quick colours = `gold`, `ember`, `azure` (default `gold`), width `m` — spec names "3 quick colours" without values — cost: retune after the live check.
- Ruling: More than 64 pending points at flush are decimated evenly to 64 (`EPHEMERAL_POINTS_MAX`); a marker commit is `simplifyStroke(all, INK_SIMPLIFY_EPS, LIVE_STROKE_POINTS_MAX)` — schema limits — cost: a jerkier laser on very fast moves.
- Ruling: Layer-panel rows (and Digit1..9) follow the editor list order: reveals, drawings, effects, overlays, darkness; inside a group by array order — same mental model as the Layers tab — cost: none.
- Ruling: Panel on/off is a compact `HudToolTile` with eye icons (`active` = visible); reveal rows say "Open"/"Close" in the tooltip — owner icon rule over spec's `Switch` — cost: none.
- Ruling: "Clear" stays visible but disabled when there is no ink — stable bar layout — cost: none.
- Ruling: The ink surface is mounted only when the DM (not player view) has a tool on, the stage mode is `slide` with an image, and there is no curtain — ink on a hidden or text slide is meaningless — cost: none.
- Ruling: On a 422 `SLIDE_LAYER_NOT_FOUND` the live hook also invalidates `showKeys.deck(campaignId, deckId)` — the panel was built from a stale deck — cost: one GET.
- Ruling: One whatsNew entry `2026-12-16-show-live` (audience `dm`) — spec §7 — cost: none.
- Ruling: Digit nit (P6c parked): shape keys get an explicit `!zones.picker` guard + test; live check showed no visible bug — cheap insurance — cost: none.

## Review Focus

1. **Player safety.** A `manual` overlay's `src.url` and id are absent from `toClientShow`/`playerShowView`/the Pusher event until `layer on`; `flipped` never leaves the server; a trail fallback carries no `live`. Owner: Task 1 (+ guarantee test in Task 2).
2. **Seq discipline.** Every live command that changes state bumps `seq` by 1; a no-op returns `prev` (no write, no publish). Delta applies only on `cached.seq === baseSeq`. Owner: Tasks 1, 3.
3. **Reset rules.** Slide change and `open` of the same slide drop `live`; `curtain`/`world`/`battle`/`audio` keep it; `refreshShowSlide` keeps it for the same id and prunes `flipped`. Owner: Task 1.
4. **Ephemeral hygiene.** Wrong `slideId` dropped; own echoes ignored; laser removed after 1500 ms; a stored stroke replaces the ephemeral one with the same id; `inkClear` also drops pending markers. Owner: Task 3.
5. **No regressions on shared surfaces.** `SlideFace` without `live`, editor canvas, thumbnails and `ScenarioShowDock` render exactly as before. Owner: Task 4.

---

## Task 1: Live model, reducer, refresh fix, public face

**Files:**
- Modify: `types/show-layers.ts` (live types), `types/show.ts` (`ShowState.live`, `ShowEvent.baseSeq/delta`, `ShowCommand` live members).
- Modify: `lib/constants/show.ts` (constants below).
- Modify: `lib/schemas/show-layers.ts` (`liveStrokeSchema`, `storedShowLiveSchema`, `showEphemeralSchema`), `lib/schemas/show.ts` (`showLiveCommandSchema`, `showRouteCommandSchema`).
- Create: `lib/utils/show/layers/live.ts`.
- Modify: `lib/utils/show/layers/ids.ts` (`newStrokeId`), `lib/utils/show/show-command.ts`, `lib/utils/show/player-view.ts`, `lib/utils/show/merge-show.ts`, `lib/constants/api-errors.ts` (`SLIDE_LAYER_NOT_FOUND: 'errors.slideLayerNotFound'`), `messages/{uk,en}/errors.json`.
- Test: `lib/utils/show/layers/__tests__/live.test.ts` (new); extend `lib/utils/show/__tests__/{show-command,player-view,merge-show}.test.ts`, `lib/schemas/__tests__/show-layers.test.ts`.

**Interfaces (produced):**
```ts
// lib/constants/show.ts
export const LIVE_STROKES_MAX = 40;
export const LIVE_STROKE_POINTS_MAX = 256;      // points (pts.length / 2)
export const EPHEMERAL_POINTS_MAX = 64;
export const INK_CHUNK_MS = 160;
export const LASER_FADE_MS = 1500;
export const MARKER_PENDING_MS = 10_000;        // ephemeral marker never stored → dropped
export const LAYER_EXIT_MS = { image: 300, reveal: 600 } as const;
export const LIVE_INK_COLORS = ['gold', 'ember', 'azure'] as const;
export const LASER_COLOR = 'ember';
// types/show-layers.ts
export interface LiveStroke { id: string; color: InkColor; width: InkWidth; pts: number[] }
export interface ShowLive { ink: LiveStroke[]; flipped?: string[] }      // flipped: server only
export type ShowLiveCommand =
  | { action: 'layer'; layerId: string; on: boolean }
  | { action: 'ink'; slideId: string; stroke: LiveStroke }
  | { action: 'inkClear' };
export type ShowLiveDelta =
  | { type: 'layers'; layers: SlideLayer[] }
  | { type: 'ink'; stroke: LiveStroke }
  | { type: 'inkClear' };
export type ShowEphemeral =
  | { type: 'ink'; slideId: string; strokeId: string; i: number; mode: 'laser' | 'marker';
      color: InkColor; width: InkWidth; pts: number[] }
  | { type: 'strike'; slideId: string; layerId: string };
// types/show.ts
ShowState.live?: ShowLive;
ShowEvent { campaignId; seq; show?; baseSeq?: number; delta?: ShowLiveDelta }
ShowCommand = /* existing */ | ShowLiveCommand;
// lib/schemas/show-layers.ts — reuse idSchema, pts(), INK enums
export const liveStrokeSchema;               // pts(2, LIVE_STROKE_POINTS_MAX)
export const storedShowLiveSchema;           // { ink: array(liveStrokeSchema).max(LIVE_STROKES_MAX), flipped: array(idSchema).max(SLIDE_LAYERS_MAX).optional() }
export const showEphemeralSchema;            // discriminated by type; ink pts(1, EPHEMERAL_POINTS_MAX), i int 0..10_000
// lib/schemas/show.ts
export const showLiveCommandSchema;          // discriminatedUnion of the three live actions
export const showRouteCommandSchema = z.discriminatedUnion('action', [...showCommandSchema.options, ...showLiveCommandSchema.options]);
// lib/utils/show/layers/live.ts (pure)
export const LIVE_ACTIONS: ReadonlySet<ShowCommand['action']>;            // layer, ink, inkClear
export const isLiveCommand: (cmd: ShowCommand) => cmd is ShowLiveCommand;
export function applyLiveCommand(prev: ShowState | null, cmd: ShowLiveCommand): Result<ShowState>;
export function liveDeltaOf(cmd: ShowLiveCommand, next: ShowState): ShowLiveDelta;   // layers → publicSlideFace(next.slide, flipped).layers ?? []
export function applyLiveDelta(show: ShowState, delta: ShowLiveDelta, seq: number): ShowState;
export function liveKept(prev: ShowState, slide: Slide): Pick<ShowState, 'live'> | Record<string, never>;
export function liveLayerRows(deckSlide: Slide | undefined, publicSlide: Slide | null):
  { layer: SlideLayer; on: boolean; n: number }[];   // panel order (rulings); n = 1-based index within its type group for default names
// lib/utils/show/merge-show.ts
export type ShowEventMerge = { kind: 'apply'; show: ShowState } | { kind: 'refetch' } | { kind: 'skip' };
export function mergeShowEvent(cached: ShowState | null, event: ShowEvent): ShowEventMerge;
// lib/utils/show/player-view.ts
export function scrubSlide(slide: Slide, flipped?: readonly string[]): Slide;   // passes flipped to publicSlideFace
```

**Behaviour (non-obvious):**
- `applyLiveCommand`:
  - no `prev?.slide` → `fail(SHOW_NOT_RUNNING)`.
  - `layer`: layer not in `prev.slide.layers` → `fail(SLIDE_LAYER_NOT_FOUND)`. `flipped` must contain the id iff `(layer.start === 'auto') !== on`. Unchanged → `done(prev)`. Else `flipped` updated (an empty `flipped` is omitted; `live` is omitted when both are empty), `seq + 1`.
  - `ink`: slide id mismatch or no `imageUrl` → `done(prev)`. Replace a stroke with the same id, else append; over `LIVE_STROKES_MAX` drop the oldest (FIFO). `seq + 1`.
  - `inkClear`: no ink → `done(prev)`; else `ink: []` (live removed when `flipped` is also empty), `seq + 1`.
- `applyShowCommand` delegates live actions to `applyLiveCommand` (one `case` group at the top of the switch).
- `moveTo` already builds a fresh state (no `live`); `open` of the same slide therefore resets (spec). `without()`/`setCurtain`/`showWorld`/`callToBattle`/`audio`/`setCover` spread `prev` and keep `live`; `end` (EMPTY) drops it. Only tests needed for these.
- `refreshShowSlide`:
  - comparison uses `dmFree = ({ notes, hidden, ...s }) => s` on both sides instead of `scrubSlide` (the P6b carry);
  - result spreads `...rest` minus `live`, then `...liveKept(prev, slide)`.
- `toClientShow(show)`: `slide: scrubSlide(slide, show.live?.flipped)`; `cover.slide` scrubbed without flipped; `live` → `{ ink }` only if `ink.length`, else omitted.
- `playerShowView`: visible current slide → `publicSlide(current, flipped)` (do not lose `flipped` here); trail fallback → `live` omitted.
- `mergeShowEvent`: `event.show` → `apply(mergeShow(...))` or `skip` if not newer; `event.delta` with numeric `baseSeq` → `skip` if `cached && event.seq <= cached.seq`, `apply(applyLiveDelta(cached, delta, event.seq))` if `cached?.slide && cached.seq === event.baseSeq`, else `refetch`; signal → `refetch` if `event.seq > (cached?.seq ?? -1)`, else `skip`.
- `applyLiveDelta`: `layers` replaces `slide.layers` (empty → key removed); `ink` same replace/append/FIFO rule as the reducer; `inkClear` removes `live`; always sets `seq`.

- [ ] **Step 1: Failing tests**
  - `live.test.ts`:
    - flip a manual layer on → `flipped` has it, `seq + 1`; off again → `flipped` gone; auto layer off → in `flipped`; same state twice → `prev` by identity;
    - unknown layer → `SLIDE_LAYER_NOT_FOUND`; no show → `SHOW_NOT_RUNNING`;
    - 41st stroke evicts the first; same id replaces; wrong `slideId` and text slide → `prev`;
    - `inkClear` with no ink → `prev`;
    - `liveDeltaOf(layer on)` carries the manual overlay **without** `name` and with `src` downgraded to `upload`;
    - `applyLiveDelta` for each delta type; `liveKept` prunes a deleted id and drops `live` for another slide id;
    - `liveLayerRows` order (reveal before drawing before effect before image before darkness) and `on` from the public ids.
  - `show-command.test.ts`: `next` to another slide drops `live`; `open` of the same slide drops it; `curtain`, `world`, `audio` keep it; `refreshShowSlide` returns a new state when only a **manual** layer changed (the carry) and `null` when only `notes` changed; it keeps `live` for the same id with `flipped` pruned.
  - `player-view.test.ts`: `toClientShow` has no `flipped` anywhere (JSON string search), includes a flipped-on manual layer, omits empty `live`; `playerShowView` keeps the flipped layer for an allowed slide and has no `live` on a trail fallback.
  - `merge-show.test.ts`: the three branches of `mergeShowEvent` (apply on matching base, refetch on gap, skip on stale/equal seq, refetch for a newer signal).
  - Schemas: stroke with 257 points fails; ephemeral chunk with 65 points fails; `showRouteCommandSchema` accepts `layer`/`ink`/`inkClear`; `showCommandSchema` still rejects `layer`.
- [ ] **Step 2:** `pnpm test:run lib/utils/show lib/schemas/__tests__/show-layers.test.ts lib/schemas/__tests__/show.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Keep `show-command.ts` < 450 lines (delegation only; reducer in `live.ts`).
- [ ] **Step 4:** Tests pass; `pnpm cycles`, eslint, tsc.
- [ ] **Step 5:** Commit `feat(show): live layer toggles and ink in the show state, stored slide refreshes on manual layer edits`.

## Task 2: Store, routes, Pusher deltas, ephemeral relay

**Depends on:** Task 1.

**Files:**
- Modify: `lib/server/show/show-store.ts` (`liveState` in `splitSlide`/`toShowState`/`writeShowState`; `publishShow` delta option).
- Modify: `app/api/campaigns/[id]/show/show-handler.ts` (route schema, rate scope, delta publish).
- Create: `app/api/campaigns/[id]/show/ephemeral/route.ts`, `ephemeral-handler.ts`, `__tests__/ephemeral-handler.test.ts`.
- Modify: `lib/utils/api/rate-limit.ts` (`showLive: { limit: 60, windowSeconds: 10 }`, `showEphemeral: { limit: 90, windowSeconds: 10 }`), `lib/pusher/channels.ts` (`SHOW_EPHEMERAL_EVENT = 'show-ephemeral'`; fix the stale "no deltas" comment on `SHOW_STATE_EVENT`), `lib/api/show.ts` (`postShowEphemeral`), `lib/server/assistant/__tests__/helpers/coverage.ts` (row for `campaigns/[id]/show/ephemeral` POST, task 0, `state: 'planned'`, adapter "DM-only live relay without assistant adapter").
- Test: extend `lib/server/show/__tests__/show-store-publish.test.ts`, `show-store-puzzle.test.ts` (or a new `show-store-live.test.ts`), `app/(app)/campaigns/[id]/show/__tests__/player-view-guarantee.test.tsx`; new `app/api/campaigns/[id]/show/__tests__/show-handler-live.test.ts`.

**Interfaces:**
```ts
// show-store.ts
type StoredSlide = Slide & { puzzleState?: PuzzleState; liveState?: unknown };
// splitSlide → { slide, puzzle?, live? }; live via optionalField('live', storedShowLiveSchema, raw.liveState)
// writeShowState: slide JSON = { ...next.slide, ...(next.puzzle && { puzzleState }), ...(next.live && { liveState: next.live }) }
export function publishShow(campaignId: string, show: ShowState,
  options?: { strict?: boolean; delta?: { baseSeq: number; delta: ShowLiveDelta } }): Promise<void>;
//   restricted → signal; delta present → { campaignId, seq, baseSeq, delta } when ≤ SHOW_EVENT_INLINE_MAX bytes, else signal;
//   no delta → existing full/signal logic
// lib/api/show.ts
export const postShowEphemeral = (campaignId: string, body: ShowEphemeral): Promise<void>;
// ephemeral-handler.ts
export async function relayShowEphemeral(req: Request, campaignId: string): Promise<NextResponse>;
//   requireDM → checkRateLimit({ scope: 'showEphemeral', battleId: campaignId, ...BATTLE_RATE_LIMITS.showEphemeral })
//   → parseBody(showEphemeralSchema) → await safePusherTrigger(pusherServer, showChannelName(id), SHOW_EPHEMERAL_EVENT, body, { action: 'show ephemeral' })
//   → NextResponse.json({ ok: true }). No DB read or write.
```
`commandShow` order: `requireDM` → `parseBody(showRouteCommandSchema)` → `Promise.all([checkRateLimit(scope by isLiveCommand), readShowState])` → `applyAndWriteShowCommand` → `after(() => publishShow(id, next, isLiveCommand(cmd) ? { delta: { baseSeq: prev!.seq, delta: liveDeltaOf(cmd, next) } } : {}))`. `prev` is non-null whenever a live command changed state (the reducer fails otherwise).

- [ ] **Step 1: Failing tests**
  - Store: `toShowState` reads `liveState` into `live` and drops an invalid one with `console.warn`; `writeShowState` writes `liveState` inside `slide` and omits it when `live` is absent; a stored row round-trips puzzle + live together.
  - `publishShow`: delta under the limit → event has `baseSeq`/`delta`, no `show`; a 9000-byte `layers` delta → signal only; restricted slide with a delta → signal only; no delta → unchanged behaviour.
  - Handler (`vi.mock` of `requireDM`, `checkRateLimit`, store, `after` run inline): `layer` uses scope `showLive`, `next` uses `show`; a live command publishes with `baseSeq = prev.seq`; a no-op live command publishes nothing; unknown layer → 422 with `errors.slideLayerNotFound`.
  - Ephemeral handler: player → 403 (requireDM returns 403); rate denied → 429; 65-point chunk → 400; valid strike → `safePusherTrigger` called with channel `private-show-<id>`, event `show-ephemeral`, the parsed body; nothing touches `prisma`.
  - Guarantee test (`player-view-guarantee.test.tsx`): build a state through `applyShowCommand` with a manual overlay; serialized `toClientShow`/`playerShowView` contain neither its `src.url` nor its id before `layer on`, contain the url after, and never contain the string `flipped`.
  - Assistant coverage test passes with the new row (`pnpm test:run lib/server/assistant/__tests__` file that uses `coverage.ts`).
- [ ] **Step 2:** Run the named tests → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Tests pass; `pnpm cycles`, eslint, tsc.
- [ ] **Step 5:** Commit `feat(show): live commands publish deltas, ephemeral relay route`.

## Task 3: Client hooks (sync, live commands, ephemeral store, ink capture)

**Depends on:** Tasks 1, 2.

**Files:**
- Modify: `lib/hooks/show/usePusherShowSync.ts` (deltas via `mergeShowEvent`; optional `onEphemeral`), `lib/hooks/show/useShowControl.ts` (extract `useShowCommandMutation`), `lib/hooks/show/index.ts` (exports).
- Create: `lib/utils/show/layers/live-ink.ts` (pure ephemeral stroke store) — the 10th file of that folder.
- Create: `lib/hooks/show/live/useShowLive.ts`, `useShowEphemeral.ts`, `useLiveInk.ts`.
- Test: `lib/utils/show/layers/__tests__/live-ink.test.ts`, `lib/hooks/show/live/__tests__/{useShowLive,useShowEphemeral,useLiveInk}.test.tsx`; extend `lib/hooks/show/__tests__/usePusherShowSync.test.tsx`.

**Interfaces:**
```ts
// usePusherShowSync
export function usePusherShowSync(campaignId: string, enabled?: boolean, onEphemeral?: (e: ShowEphemeral) => void): void;
//   SHOW_STATE_EVENT → mergeShowEvent(cached, event): apply → writeShowSnapshot({ show }); refetch → invalidate showKeys.state
//   SHOW_EPHEMERAL_EVENT → showEphemeralSchema.safeParse → onEphemeral?.(data)   (bound only when onEphemeral is given)
// useShowControl.ts
export function useShowCommandMutation(campaignId: string, onFailure: (m: string) => void): UseMutationResult<ShowSnapshot, Error, ShowCommand>;
//   the current onSuccess/onError moved here; useShowControl = useMemo over it (behaviour unchanged)
// live-ink.ts (pure)
export interface InkStroke { id: string; mode: 'laser' | 'marker'; color: InkColor; width: InkWidth;
  chunks: { i: number; at: number; pts: number[] }[]; lastAt: number; own: boolean }
export function addChunk(strokes: readonly InkStroke[], e: Extract<ShowEphemeral, { type: 'ink' }>, now: number, own: boolean): InkStroke[]; // insert by i, dedupe by i
export function expireInk(strokes: readonly InkStroke[], now: number): InkStroke[];  // laser: lastAt + LASER_FADE_MS; marker: lastAt + MARKER_PENDING_MS
export function withoutStored(strokes: readonly InkStroke[], storedIds: ReadonlySet<string>): InkStroke[];
export function strokePoints(s: InkStroke, now: number, stretchMs: number): number[]; // chunk k shows the first ⌈n·(now−at)/stretchMs⌉ points; stretchMs 0 → all
export const growing = (strokes: readonly InkStroke[], now: number, stretchMs: number) => boolean;
// useShowEphemeral
export interface ShowEphemeralView {
  strokes: InkStroke[];                      // laser + not-yet-stored markers for the visible slide
  strike: { n: number; layerId: string } | null;
  receive(e: ShowEphemeral): void;           // pass to usePusherShowSync
  local(e: Extract<ShowEphemeral, { type: 'ink' }>): void;  // own chunk, marked own
}
export function useShowEphemeral(slideId: string | null, storedInk: readonly LiveStroke[] | undefined): ShowEphemeralView;
//   drops events with another slideId; ignores incoming ink whose strokeId is own; reset on slideId change;
//   removes markers whose id appears in storedInk; when storedInk goes from non-empty to empty, drops all markers;
//   one timeout per earliest expiry (no interval)
// useShowLive
export interface ShowLiveActions { toggle(layerId: string, on: boolean): void; ink(stroke: LiveStroke): void;
  clear(): void; strike(layerId: string): void; chunk(e: Extract<ShowEphemeral, { type: 'ink' }>): void }
export function useShowLive(campaignId: string, ctx: { slideId: string | null; deckId: string | null }, onFailure: (m: string) => void): ShowLiveActions;
//   commands through useShowCommandMutation, chained on one promise ref (serial); 422 slideLayerNotFound → also invalidate showKeys.deck
//   chunk/strike → postShowEphemeral, fire-and-forget, errors swallowed (console.warn once)
// useLiveInk
export type InkMode = 'laser' | 'marker';
export function useLiveInk(o: { mode: InkMode | null; color: InkColor; slideId: string | null;
  send: Pick<ShowLiveActions, 'chunk' | 'ink'>; local: ShowEphemeralView['local'] }):
  { begin(p: [number, number]): void; move(p: [number, number]): void; end(): void };
//   begin: newStrokeId, i = 0, start a setInterval(INK_CHUNK_MS) flush; move: clamp to 0..1, skip < 0.002 distance;
//   flush: pending (with the previous chunk's last point prepended for continuity) → decimate to EPHEMERAL_POINTS_MAX → local() + chunk();
//   end: final flush, stop interval; marker → ink({ id, color, width: 'm', pts: simplifyStroke(all, INK_SIMPLIFY_EPS, LIVE_STROKE_POINTS_MAX) })
//   when ≥ 2 points; laser colour LASER_COLOR; unmount or slideId change mid-stroke → stop without commit
```

- [ ] **Step 1: Failing tests**
  - `live-ink.test.ts`: out-of-order chunks sort by `i`; duplicate `i` ignored; laser expires at 1500 ms, marker at 10 s; `strokePoints` at half the stretch shows half of the last chunk's points; `stretchMs 0` shows all.
  - `usePusherShowSync`: matching `baseSeq` delta updates the cache without a fetch; a gap invalidates `showKeys.state`; a stale delta changes nothing; an ephemeral event reaches `onEphemeral` only when valid.
  - `useShowEphemeral` (fake timers): laser fades out after 1500 ms; a chunk for another `slideId` is dropped; own echo ignored; a stored stroke with the same id removes the ephemeral one; `inkClear` (storedInk → []) drops markers; slide change resets; strike counter increments only for the visible slide.
  - `useShowLive`: two quick `toggle`s post in order, the second after the first resolves; a 422 invalidates the deck query; `strike` posts `{ type: 'strike', slideId, layerId }`.
  - `useLiveInk` (fake timers, mocked send): 3 moves within 160 ms → one chunk with continuity point; 100 points in one tick → chunk of 64; marker `end` sends one `ink` with simplified pts; laser `end` sends no `ink`; `mode` null → `begin` is a no-op.
- [ ] **Step 2:** Run the named tests → FAIL.
- [ ] **Step 3:** Implement. Export the new hooks and types from `lib/hooks/show/index.ts`.
- [ ] **Step 4:** Tests pass; eslint, `pnpm cycles`, tsc.
- [ ] **Step 5:** Commit `feat(show): live hooks — delta sync, serial live commands, ephemeral ink store and capture`.

## Task 4: Stage rendering — bucket 7, strike, exit fades

**Depends on:** Tasks 1, 3.

**Files:**
- Create: `components/show/face/LiveInkSvg.tsx`, `lib/hooks/show/live/useLayerExits.ts`, `components/show/stage/live/LiveInkSurface.tsx`.
- Modify: `components/show/face/SlideFace.tsx` (`live?` prop, exits, strike), `components/show/face/layers/SlideLayers.tsx` (`motion.exiting`), `OverlayImage.tsx` (`exiting?`), `RevealMasks.tsx` (`exiting` set), `CssAtmosphere.tsx` (`StrikeFlash`), `components/show/stage/ShowStage.tsx` (`live?` prop → top layer only), `components/show/face/show-stage.css` (`.show-laser`, `.show-live-surface`), `app/motion.css` (exit + laser keyframes, reduced-motion off).
- Test: `components/show/face/__tests__/LiveInkSvg.test.tsx`, `lib/hooks/show/live/__tests__/useLayerExits.test.tsx`, `components/show/stage/live/__tests__/LiveInkSurface.test.tsx`; extend `SlideFace.test.tsx`, `SlideLayers.test.tsx`, `OverlayImage.test.tsx`, `RevealMasks.test.tsx`, `CssAtmosphere.test.tsx`, `motion-keyframes.test.ts`.

**Interfaces:**
```ts
// SlideFace
export interface SlideFaceLive {
  stored: readonly LiveStroke[];               // show.live?.ink
  ephemeral: readonly InkStroke[];
  strike: { n: number; intensity: EffectIntensity } | null;
  surface?: ReactNode;                         // DM capture layer, rendered last inside ImageRectFrame
}
// new optional prop: live?: SlideFaceLive   (7th prop)
// useLayerExits
export function useLayerExits(layers: readonly SlideLayer[], o: { key: string; enabled: boolean }):
  { layers: SlideLayer[]; exiting: ReadonlySet<string> };
//   an image/reveal layer that disappears (same key, enabled) stays at its old index for LAYER_EXIT_MS[type], id in `exiting`;
//   reappearing cancels; key change or !enabled clears everything at once
// SlideLayers motion: { appear; fx; density; editing; exiting?: ReadonlySet<string> }
// OverlayImage: exiting?: boolean → class 'motion-layer-exit' (300 ms fade, forwards) instead of the appear class
// RevealMasks: exiting?: ReadonlySet<string> → 'motion-reveal-exit' (600 ms)
// CssAtmosphere
export function StrikeFlash({ intensity }: { intensity: EffectIntensity }): JSX.Element;  // same markup as one LightningFlash flash; parent keys it by n
// LiveInkSvg
export function LiveInkSvg({ ink, aspect, motion }: { ink: Pick<SlideFaceLive, 'stored' | 'ephemeral'>; aspect: number;
  motion: { stretch: boolean } }): JSX.Element | null;
//   stored → one <DrawingSvg layers={[{ id: 'live', type: 'drawing', start: 'auto', shapes: stored.map(s => ({ ...s, kind: 'stroke' })) }]} />
//   ephemeral → own <svg viewBox="0 0 1000 {1000/aspect}"> polylines; laser: class 'show-laser', key `${id}:${lastAt}` restarts the fade;
//   while growing(…) && stretch → subscribe(ticker, { fps: 30 }) to re-render; unsubscribed otherwise
// LiveInkSurface
export function LiveInkSurface({ ink }: { ink: { begin; move; end } }): JSX.Element;
//   div.show-live-surface absolute inset-0, touch-action none, cursor crosshair; pointer capture;
//   point = [(x − rect.left)/rect.width, (y − rect.top)/rect.height] of currentTarget (inside ImageRectFrame, so image-normalised;
//   getBoundingClientRect includes the Ken Burns transform)
// ShowStage: live?: SlideFaceLive → passed only to the role === 'top' SlideFace
```
`SlideFace` wiring:
- `exits = useLayerExits(layers, { key: slide.id, enabled: variant === 'stage' && !edit && !reduced })`; `SlideLayers` gets `exits.layers` and `motion.exiting = exits.exiting`.
- Inside `ImageRectFrame` after `SlideLayers`: `live && <LiveInkSvg ink={live} aspect=… motion={{ stretch: !reduced }} />`, then `live?.surface`, then `edit?.surface`.
- After the existing scheduled `LightningFlash`: `fx === 'live' && live?.strike && <StrikeFlash key={live.strike.n} intensity={live.strike.intensity} />`.

CSS:
- `app/motion.css`: `@keyframes motion-layer-exit { to { opacity: 0; } }`, `.motion-layer-exit { animation: motion-layer-exit 300ms ease-out forwards; }`, `.motion-reveal-exit { animation: motion-layer-exit 600ms ease-out forwards; }`, `@keyframes show-laser-fade { 0%, 40% { opacity: 1; } 100% { opacity: 0; } }`; reduced-motion block → `animation: none`.
- `show-stage.css`: `.show-laser { stroke: var(--ink-ember); filter: drop-shadow(0 0 0.4em var(--ink-ember)); animation: show-laser-fade 1500ms linear forwards; }`, `.show-live-surface { cursor: crosshair; touch-action: none; }`.

- [ ] **Step 1: Failing tests**
  - `useLayerExits` (fake timers): removing an image keeps it 300 ms with its id in `exiting`, a reveal 600 ms; a drawing disappears at once; re-adding cancels; key change clears; `enabled: false` never keeps.
  - `SlideLayers`/`OverlayImage`/`RevealMasks`: exiting ids get the exit classes; without `exiting` the markup is unchanged.
  - `SlideFace`: no `live` → no `svg[data-live-ink]` and markup unchanged (existing tests stay green); with `live.stored` → a polyline inside the frame; `live.surface` rendered inside the frame; `strike` renders a `.show-fx-flash` keyed by `n` only in `live` fx mode (reduced motion → none).
  - `LiveInkSvg`: a laser stroke gets `show-laser`; with `stretch` a growing stroke subscribes to the ticker and unsubscribes when done (spy on `subscribe`).
  - `LiveInkSurface`: pointerdown/move/up call `begin`/`move`/`end` with normalised points (stub `getBoundingClientRect`).
  - `ShowStage`: `live` reaches only the top layer during a crossfade.
  - `motion-keyframes.test.ts` passes with the new classes.
- [ ] **Step 2:** Run the named tests → FAIL.
- [ ] **Step 3:** Implement. `SlideFace.tsx` stays < 220 lines.
- [ ] **Step 4:** Tests pass; UI ratchets, eslint, `pnpm cycles`, tsc.
- [ ] **Step 5:** Commit `feat(show): live ink layer, strike flash and exit fades on the stage`.

## Task 5: Console UI, keys, wiring, i18n, whatsNew, docs

**Depends on:** Tasks 3, 4.

**Files:**
- Create: `components/hud/icons/show/LiveIcons.tsx` (`LaserIcon`, `MarkerIcon`, `InkClearIcon`, `StrikeIcon`, `LayerShownIcon`, `LayerHiddenIcon`) + export in `index.ts`.
- Create: `components/show/face/ink-swatches.tsx` (move `swatch`/`SWATCHES` out of `InkStyleBar`; export `INK_SWATCHES: Record<InkColor, PaletteIcon>`), `components/show/layer-icon.ts` (move the type→icon mapping out of `LayerRow`; `layerIcon(layer): PaletteIcon`).
- Create: `components/show/stage/live/ShowLayerPanel.tsx`, `LiveInkBar.tsx`.
- Create: `lib/hooks/show/live/useShowLiveDesk.ts` (composition hook).
- Modify: `components/show/editor/canvas/InkStyleBar.tsx`, `components/show/editor/inspector/LayerRow.tsx` (use the moved helpers), `components/show/stage/rail/ShowControlRail.tsx` (`live?` → panel under `ShowNowCard`), `ShowControlBar.tsx` (`live?` → `LiveInkBar` in both layouts), `app/(app)/campaigns/[id]/show/page-client.tsx`, `lib/hooks/show/canvas/canvas-keys.ts` (Digit nit), `lib/hooks/show/index.ts`.
- Modify: `messages/{uk,en}/show.json` (`live.*`), `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`, `docs/architecture/show.md`, `docs/STATUS.md`.
- Test: `components/show/stage/live/__tests__/{ShowLayerPanel,LiveInkBar}.test.tsx`, `lib/hooks/show/live/__tests__/useShowLiveDesk.test.tsx`; extend `components/show/stage/rail/__tests__/{ShowControlRail,ShowControlBar}.test.tsx`, `app/(app)/campaigns/[id]/show/__tests__/{page-client,player-view-guarantee}.test.tsx` (mock the new hooks: `useShowLiveDesk` returns an inert model), `lib/hooks/show/canvas/__tests__/useLayerEditing.test.tsx` or a `canvas-keys` test (Digit nit), `components/hud/icons/show/__tests__`.

**Interfaces:**
```ts
// useShowLiveDesk — the only live logic the page sees
export interface LayerPanelModel { rows: { layer: SlideLayer; on: boolean; n: number; hotkey?: string }[];
  toggle(layerId: string, on: boolean): void; strike(layerId: string): void }
export interface LiveInkBarModel { mode: InkMode | null; color: InkColor; hasInk: boolean; available: boolean;
  setMode(m: InkMode | null): void; setColor(c: InkColor): void; clear(): void }
export interface ShowLiveDesk {
  stage: Omit<SlideFaceLive, 'surface'> | undefined; // undefined when nothing to draw and no strike
  surface: { begin; move; end } | null;        // useLiveInk handlers when available && mode, else null
  bar: LiveInkBarModel | undefined;            // undefined unless dm
  panel: LayerPanelModel | undefined;          // undefined unless dm
  keys: Record<string, () => void>;            // Digit1..9 (rows), KeyL, KeyM, KeyX; {} unless dm
  onEphemeral(e: ShowEphemeral): void;
}
export function useShowLiveDesk(o: { campaignId: string; show: ShowState | null; dm: boolean; notify(m: string): void }): ShowLiveDesk;
//   deck = useDeck(campaignId, dm ? show?.deckId ?? null : null); rows = liveLayerRows(deck slide, show.slide)
//   slideId = visibleSlide(show)?.id; ephemeral = useShowEphemeral(slideId, show.live?.ink)
//   available = dm && stageMode(show) === 'slide' && !!show.slide?.imageUrl && !show.curtain
//   L toggles laser, M toggles marker (same key again → off); X clears when hasInk; Digit n toggles rows[n-1]
//   strike intensity: the lightning layer's intensity if it is in show.slide.layers, else 2
//   hooks never create elements: the page wraps `surface` in <LiveInkSurface>
// ShowLayerPanel({ panel }: { panel: LayerPanelModel }) — hud-label header, one row per layer:
//   layerIcon(layer), name (layer.name ?? default from show.live.names/effects with n), HudToolTile compact on/off
//   (LayerShownIcon active when on, LayerHiddenIcon otherwise; reveal tooltip open/close; hotkey "1".."9"),
//   lightning rows add a StrikeIcon tile; empty → show.live.empty
// LiveInkBar({ bar }: { bar: LiveInkBarModel }) — HudToolbar: laser (L), marker (M), 3 INK_SWATCHES (LIVE_INK_COLORS, active = color),
//   clear (X, disabled when !hasInk); all disabled with show.live.ink.unavailable hint when !available
```
`page-client.tsx` (stays < 200 lines):
- `const desk = useShowLiveDesk({ campaignId, show, dm: effectiveDM, notify })`;
- `const stage = (desk.stage || desk.surface) && { stored: [], ephemeral: [], strike: null, ...desk.stage, surface: desk.surface && <LiveInkSurface ink={desk.surface} /> }`;
- `usePusherShowSync(campaignId, true, desk.onEphemeral)`;
- `useShowKeys(effectiveDM ? control : null, { KeyH: hostMode.toggle, ...desk.keys })`;
- `<ShowStage … live={stage} />`, `<ShowControlBar … live={desk.bar} />`, both `<ShowControlRail … live={desk.panel} />`.

Digit nit (`canvas-keys.ts`): `if (shape && ZONE_TOOLS.has(env.tool) && !zones.picker)`; test: with the picker open, `Digit2` calls `addEffect('rain')` and never `setShape`.

i18n (`show.live`, both locales; en shown):
- `title` "Layers", `empty` "No layers on this slide", `show` "Show", `hide` "Hide", `open` "Reveal", `close` "Cover", `strike.name` "Strike", `strike.hint` "One lightning flash now";
- `names.drawing` "Drawing {n}", `names.image` "Overlay {n}", `names.reveal` "Hidden zone {n}", `effects.{fog,rain,snow,embers,smoke,darkness,lightning}`;
- `ink.label` "Live ink", `ink.laser.{name,hint}` "Laser" / "Points and fades", `ink.marker.{name,hint}` "Marker" / "Stays until cleared or the slide changes", `ink.clear.{name,hint}` "Clear" / "Remove marker strokes", `ink.colors.{gold,ember,azure}`, `ink.unavailable` "Drawing works on an image slide without the curtain".
- `errors.slideLayerNotFound` (Task 1) — en "This layer is not on the shown slide. Save the deck and try again."

whatsNew: `{ id: '2026-12-16-show-live', date: '2026-12-16', audience: 'dm', href: '/help/dm-scenario-show' }` first in `CORE_WHATS_NEW`; en title "Live layers, laser and marker"; body: switch slide layers from the console (keys 1–9), reveal hidden zones, strike lightning, point with the laser (L) and draw with the marker (M), X clears.

Docs (Ukrainian): `show.md` — new bullet "Живе на пульті (P6d)": `live`/`liveState`, `flipped` server-only, commands + `showLive` scope, deltas + `baseSeq`, ephemeral relay + `showEphemeral` 90/10 s, reset rules, refresh rule (manual layers now republish), keys 1–9/L/M/X, exit fades. `STATUS.md` — P6d line.

- [ ] **Step 1: Failing tests**
  - `ShowLayerPanel`: rows in panel order with icons and default names; clicking the tile of an off manual overlay calls `toggle(id, true)`; reveal row tooltip says "Reveal" when covered; lightning row has a strike tile calling `strike(id)`; empty state text.
  - `LiveInkBar`: L/M tiles active per `mode`; clicking the active tool sets `null`; colour tiles set colour; clear disabled without ink; all disabled with the hint when `!available`.
  - `useShowLiveDesk`: `keys.Digit2` toggles the second row with the inverse of its `on`; `KeyL` twice → laser then off; `KeyX` with no ink does nothing; `dm: false` → `bar`/`panel`/`surface` undefined, `keys` empty, but `onEphemeral` works and `stage` carries ephemeral strokes for players.
  - `ShowControlRail`/`ShowControlBar`: without `live` the markup is unchanged; with it, the panel/bar render.
  - `page-client.test.tsx` and the guarantee test still pass with the new mocks; a player render has no live bar or panel.
  - Digit nit test.
  - whatsNew catalog/i18n tests pass.
- [ ] **Step 2:** Run the named tests → FAIL.
- [ ] **Step 3:** Implement, then update `show.md` and `STATUS.md`.
- [ ] **Step 4:** Tests pass; `pnpm test:run lib/i18n/__tests__/scope-size.test.ts` (raise budgets per Global Constraints if needed), UI ratchets, eslint, `pnpm cycles`, tsc.
- [ ] **Step 5:** Commit `feat(show): layer panel, live ink bar and keys on the host console, whatsNew`.

## Task 6: Phase gates and full suite

**Depends on:** Tasks 1–5. Run by the controller (or one Sonnet dispatch), never in parallel with another heavy job (`ps -Ao pid,pcpu,command -r | grep -E "eslint|vitest|next"` first).

- [ ] `pnpm test:changed main`
- [ ] `pnpm test:ratchets`
- [ ] `pnpm lint:dirs --changed main`
- [ ] `pnpm cycles`
- [ ] `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`
- [ ] After the final review and its fix wave, once: `NODE_OPTIONS=--max-old-space-size=8192 pnpm test:run` (spec §7: full run at the end of P6d).
- Known pre-existing failures from `main`, not ours: `props-budget` FormPageSkeleton; lint in `components/hud/page/__tests__/primitives.test.tsx`. Anything else red is ours → fix wave.
- A run > ~5 min without output is hung: kill and rerun narrower.

---

## Execution notes for the controller

- **Dispatch batches** (Sonnet implementers, no per-task review):
  1. `T1 + T2` (sequential in one dispatch: T2 consumes T1's types and reducer);
  2. `T3 + T4` (sequential in one dispatch: T4 consumes `InkStroke`, `useShowEphemeral` types);
  3. `T5`;
  4. `T6` gates → one final Opus review → one fix wave → full suite.
- **Preflight (shared files):** `show-command.ts`/`player-view.ts` only in T1; `show-store.ts`/`show-handler.ts` only in T2; `usePusherShowSync.ts`/`useShowControl.ts` only in T3; `SlideFace.tsx`/`ShowStage.tsx`/`face/layers/*` only in T4; `page-client.tsx`/rail/bar only in T5; `lib/hooks/show/index.ts` in T3, T4 and T5 (append-only exports). `messages/*/errors.json` T1, `messages/*/show.json` T5.
- Live check below runs after the fix wave (owner rule: browser check at phase end, via a Sonnet subagent).

## Live check (P6d)

Run by a Sonnet subagent.
- **Build and serve:** `VERCEL=1 pnpm exec next build`, then `pnpm exec next start -p 3000` (not dev). Pusher keys must be set (the live path is Pusher-only).
- **Accounts:** DM of Demo-adventure (`cmxaxee54000jeynzkmiiavx0`) in one browser context, a player of the same campaign in a second (see memory `reference-test-accounts.md`).
- **Deck:** throwaway deck "P6d live check": slide 1 = image with a **manual** overlay (campaign portrait), an auto reveal zone, a manual rain effect, a manual lightning effect, a drawing; slide 2 = plain image. **Delete it at the end.** User decks untouched.

1. **Cut portrait absent before enabling.** Start the show on slide 1. In the player's DevTools → Network, the `/show` response and the Pusher `show-state` frame contain neither the portrait URL nor its layer id, and nowhere the string `flipped`. The DM console panel lists all five layers (portrait off, reveal on = covered, rain off, lightning off, drawing on).
2. **Switches.** Toggle the portrait on: it appears for the player with its appear animation in < 0.5 s; the Pusher frame carries `delta.type: 'layers'` with the URL. Toggle it off: it fades out (~300 ms). Rain on/off. Reveal "Reveal": the mask fades over ~600 ms. Keys 1–9 do the same per row order; tooltips show name, hint and the digit.
3. **Strike.** Lightning row ⚡: one flash on DM and player stages, even with the lightning layer off. Lightning on: periodic flashes every 6–14 s.
4. **Laser and marker.** L, draw for ~5 s: the player sees the laser trail in < 0.5 s, smooth (no jumps), fading 1.5 s after release; no 429 in Network. M, gold, draw three strokes: the player sees each live, then it stays; reload the player page → strokes still there. Switch colour ember/azure. X clears for both.
5. **Slide change resets ink.** Draw a marker stroke, press → and ← back: the stroke is gone (state was reset) and toggled layers are back to their opening state. Curtain (B) on/off keeps the ink.
6. **Deck edit while showing (P6b carry).** In the editor (second tab), change only the portrait box of slide 1 (manual layer) and save; toggle the portrait on: it appears at the new position (no "layer not found").
7. **Player view and keys.** P → player view: no live bar, no panel, no ink surface, L/M/X/1–9 do nothing. H (clean mode): bar hidden, L/M still work. Keys do not clash with B/H/P/N/←/→.
8. **Reduced motion** (DevTools Rendering): no strike flash, layers vanish without fade, laser still disappears.
9. **Themes and locales:** tavern and parchment, uk and en: console tooltips, panel names, the whatsNew entry; no raw i18n keys.
10. **1280×800 and 1920×1080:** panel and bar fit; **< 1280** compact bar shows the ink tiles; the side sheet shows the panel.
11. **Cleanup:** delete the throwaway deck; confirm it is gone from the deck list; end the show.
