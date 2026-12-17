# Show P6c (effects and reveal zones) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A DM can place atmosphere effects (fog, rain, snow, embers, smoke, darkness, lightning) on a whole image slide or inside a zone (rect, ellipse, polygon), and cover parts of the image with reveal zones (dark or fog). Effects animate on the stage within a fixed budget. They stay static under reduced motion and in thumbnails, and run in the editor only when "Animation" is on.

**Architecture:**
- **Data.** The `effect`/`reveal` types already exist in `types/show-layers.ts`. P6c widens the Zod schema and the pure layer utils (zones, hit tests, preview), so P6b's lenient read now keeps these layers instead of dropping them.
- **Particles.** One `<canvas>` per slide, using a neutral fx renderer `components/fx/slide-fx` that reuses the battle weather sims plus a new `smoke`.
  - Zones clip it.
  - The ticker runs at 30 fps, DPR is capped at 1.5, and a slide gets at most 600 particles.
- **CSS layers.** Darkness, the static fog/smoke tone, reveal masks and the lightning flash are CSS. A zone becomes `clip-path` through one pure `zoneClipPath`.
- **FX mode.** `live`, `frame` or `static` is derived once in `SlideFace` and passed down:
  - `static` mounts no canvas (reduced motion, thumbnails);
  - `frame` paints one frame with no ticker (editor without "Animation", the crossfade-under slide);
  - `live` runs the ticker.
- **Editor.** Two zone tools (KeyZ, KeyH), a zone-shape bar, an effect picker and an "Animation" toggle. All are `HudToolTile` icons. Zone gesture logic sits in new files so `useLayerEditing`/`layer-gestures` stay under 500 lines.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod 4, Canvas 2D, Vitest (happy-dom), next-intl.

**Spec:** `docs/archive/superpowers/specs/2026-12-16-slide-tools-layers-design.md` (binding).
- In scope: §1.2 `effect`/`reveal`, §1.3 limits, §2 (reveal honesty hint), §4 render buckets 2/4/6/8, renderer and budget, reduced motion, §5 zone tools and "▶ Animation", §7 "P6c", §8 decision 1.
- Out of scope (P6d): live toggles, `strike`, the exit fades of reveal zones and overlays, live ink (bucket 7).

**State left by P6b** (`.superpowers/sdd/2026-12-16-show-p6b-plan/progress.md`):
- The P6b schema accepts only `drawing`/`image`.
- `bucketOf` already maps `effect` (darkness → 2, else → 4) and `reveal` → 6.
- `LAYER_KEYS` (`draft-layers.ts`) already patches `zone`/`intensity`/`cover`.
- `layerPoints` already counts poly zones.
- Thumbnails show no layers.
- `HudToolTile` exists in `components/hud/tool/`. Weather sims live in `components/fx/weather/`.

## Global Constraints

- **Branch and commits.** Work only in `/Users/silentfox/Work/dnd-tracker-show` on branch `feat/show-redesign`. Run `git branch --show-current` in the same command as each commit. Never touch `/Users/silentfox/Work/dnd-tracker`. Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (the implementer's model).
- **Read first:** `CLAUDE.md`, `.claude/rules/components.md`, `docs/architecture/show.md`, `docs/architecture/ui-layers.md`.
- **Icons, not text (owner rule).**
  - Every tool is a core `HudToolTile` (`components/hud/tool/HudToolTile.tsx`) with `label={{ name, hint, hotkey }}`, a tooltip and a `<kbd>`, in the battle ToolTile style. This covers the zone tools, zone shapes, effect picker entries, the "Animation" toggle and layer-row actions.
  - New icons are custom SVGs in `components/hud/icons/show/`, built on `PaletteSvg` (24 viewBox, stroke 1.6, round caps, body `fillOpacity .12–.14`) and exported from its `index.ts`.
  - No text-only tool buttons.
- **Taste.** Restrained, premium. Gold (`hud-accent`, `hud-frame-lit`) only for meaning: active tool, selection, "Animation" on.
  - No decorative backgrounds.
  - No `bg-black/*`, `text-white`, `text-amber-*`, `animate-pulse` or `blur` in new code.
  - No hex in TSX. Colours and gradients go in `components/show/face/show-stage.css`.
- **Layering.**
  - Components never `fetch` or import `@/lib/api/*`.
  - Logic lives in hooks (`lib/hooks/show/canvas/`, re-exported from the `lib/hooks/show/index.ts` barrel).
  - `lib/**` never imports `components/**`.
  - `components/fx/**` never imports `@/types/show*`, `components/show/**` or `lib/constants/show` (ui-layers).
  - The `EffectKind → ParticleKind` and `Zone → ZoneSource` mapping lives in `components/show/face/layers/effect-map.ts`.
- **Props.** Group props into objects (props-budget ≤ 7). `SlideThumb`, `ScenarioShowDock`, `ShowDeckStrip` and `OptimizedImage` get only **optional** props, and their default rendering stays the same.
- **Ratchets.**
  - file-size is 500 lines. Watch `useLayerEditing.ts` (450), `layer-gestures.ts` (391), `useCanvasGestures.ts` (374) and `geometry.ts` (306).
  - Folders hold ~10 files. `components/show/face/layers/` ends at 9 and `components/show/editor/canvas/` at 9.
  - Also: raw-controls (the surface stays a `div`/`svg`), ui-scale, ui-layers, i18n (no Cyrillic in code), cyrillic-comments, cycles.
  - Comments: minimal, English only.
- **i18n.**
  - Editor keys go in the existing `showEditor` namespace. No new namespace. If one were ever added, it must be registered in `global.d.ts` AppConfig and PackKey or tsc crashes.
  - Validation keys go in `show.validation.*`. Every key exists in both `messages/uk` and `messages/en`.
  - If `lib/i18n/__tests__/scope-size.test.ts` fails for `[id]/dm/show`, raise `lib/i18n/test/route-budgets.ts` to measured + 0.1 and say so in the commit message. Do not trim keys.
- **Reduced motion** (`useReducedMotion`): no `<canvas>` is mounted, there is no lightning, and the "Animation" toggle is disabled. Thumbnails always render layers statically: no canvas, no ticker.
- **whatsNew:** one entry, `2026-12-16-slide-layers` (DM), covering P6b and P6c (Task 5).
- **Verification per task.** Implementers do NOT run the full suite.
  - `pnpm test:related <touched files>`, or the named test files.
  - `pnpm exec eslint --fix <touched files>`
  - `pnpm cycles`
  - `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`
  - When UI is touched: `pnpm test:run lib/__tests__/{file-size,props-budget,raw-controls-baseline,ui-scale,ui-layers}.test.ts`
  - The controller runs `pnpm test:changed main` plus the ratchets once at phase end. There are no per-task reviews: one final Opus review at phase end.
- **Tests.** DOM tests start with `// @vitest-environment happy-dom` and live in sibling `__tests__/`. Canvas tests use `lib/utils/canvas/__tests__/recording-canvas.ts` (`recordingContext`, `stubCanvasContexts`).

## Reused (searched first)

- **Weather sims:** `WEATHER_EFFECTS.{fog,rain,snow,embers}`, `particleCount`, `createDrift` (the base for `smoke`), `FLASH_SEC`/`nextFlashIn` from `components/fx/weather/storm.ts` (flash timing), and the `use-weather-canvas.ts` pattern (ResizeObserver, `fitCanvas`, `subscribe({fps:30})`).
- **Canvas:** `fitCanvas` (`lib/utils/canvas/canvas-size.ts`), `subscribe` (`lib/utils/canvas/ticker.ts`), `recording-canvas` test helpers, and the `components/fx/auras/__tests__/budget.test.ts` pattern.
- **Layer utils:**
  - `bucketOf`, `withPreview`, `applyLayerAction`, `duplicateLayer` and `LAYER_KEYS` (`draft-layers.ts`);
  - `resizeBox`, `round4`, `imageRect`, `hitLayer`, `toImagePoint` (`geometry.ts`);
  - `layerBudget`/`violationAfter`, `layerPoints`, `newLayerId`, `publicSlideFace`, `clamp`.
- **Editor:** `useCanvasTools`, `useCanvasGestures` (`usePointerDrag`, `pending` chaining pattern), `useSlideUndo.run`, `toolBlocked`, `selectionFrame`, `SelectionHandles`, `TextShapeEditor` (the anchored-popover pattern), `InkStyleBar` (the style-bar pattern), `CanvasToolPalette`.
- **UI:** `HudToolTile`, `HudToolbar`, `HudSegmented` (intensity and cover properties), `SelectField`, `useElementSize`, `useReducedMotion`, `OptimizedImage`, `SlideThumb`, `SlideFace`, `ImageRectFrame`, `SlideLayers`.
- **New, because nothing like it exists:**
  - the zone geometry and clip-path;
  - the slide fx manager (diff, budget, zone clip);
  - `smoke`;
  - the flash scheduler;
  - the CSS atmosphere and reveal renderers;
  - the zone gestures and effect picker;
  - the zone and effect icons.

## Planner rulings

- Ruling: Zone clipping on the canvas traces the path on the context (`beginPath`/`rect`/`ellipse`/`lineTo` + `clip`), not a `Path2D` object — happy-dom has no `Path2D`, the recording context makes clipping testable, and the pixels are identical — cost if wrong: none.
- Ruling: fx defines its own `ZoneSource`, structurally equal to `Zone` (normalised 0..1), and `ParticleKind` — ui-layers forbids fx → `@/types/show*` — cost if wrong: one trivial mapping in `effect-map.ts`.
- Ruling: A zoned sim is created at the zone's bounding-box size and drawn translated into it — the particle count then scales with zone area through the existing `particleCount`, and no particles are spent outside the clip — cost if wrong: puffs wrap at bbox edges, hidden by the clip anyway.
- Ruling: Intensity 1/2/3 scales the particle count ×0.5/×1/×1.6, and the opacity of CSS layers (darkness, tone, lightning) as .35/.55/.75 — the spec gives no numbers — cost if wrong: retune constants after the live check.
- Ruling: The 600-particle cap scales every effect's count down proportionally (`Math.floor(n * 600 / total)`), even below a sim's `minParticles` — the budget wins over density — cost if wrong: many stacked effects look sparse.
- Ruling: FX mode is `live | frame | static`. The editor without "Animation" and the crossfade `under`/`ending` slides get `frame` (one painted frame, no ticker). Reduced motion and thumbnails get `static` (no canvas; only darkness, the fog/smoke tone and masks) — this is spec §4 — cost if wrong: none.
- Ruling: Lightning renders at the `SlideFace` outer level (full frame, bucket 8), only in `live`, on a local random 6–14 s schedule. Its zone is ignored: the picker never stores one, and the schema accepts one leniently. `strike` → P6d — this is spec §4 — cost if wrong: none.
- Ruling: `bucketOf` stays unchanged (lightning sorts in bucket 4 for list ordering; the renderer pulls it out) — avoids touching `moveLayerInBucket` semantics — cost if wrong: none visible.
- Ruling: The 600 ms reveal exit fade is deferred to P6d with the overlay exit fade — in P6c a mask disappears only through a deck edit; toggles arrive in P6d — cost if wrong: an abrupt removal in the editor only.
- Ruling: The reveal `dark` fill uses `--palette-art-shadow` (the spec's `--stage-shadow` does not exist). On the editor canvas, masks render at 70% opacity so the DM sees what is covered — cost if wrong: the DM uses player view to judge exact opacity.
- Ruling: Polygon zones move as a whole; there is no vertex editing (redraw instead). Rect and ellipse zones get corner handles through `resizeBox` — YAGNI — cost if wrong: one extra redraw.
- Ruling: An effect's `kind` is fixed after creation (no `kind` in `LayerPatch`) — keeps the `LAYER_KEYS` contract — cost if wrong: delete and re-add.
- Ruling: With the effect tool, a click without drag (`!info.active`) or a drag smaller than 0.01 creates a whole-slide effect (no zone). The reveal tool ignores such clicks — the spec allows zoneless effects but names no gesture for them — cost if wrong: none.
- Ruling: The effect picker is an anchored popover of 7 `HudToolTile`s with hotkeys `1`–`7` (`Digit1..7` while open); Esc cancels — owner icon rule — cost if wrong: none.
- Ruling: The "Animation" toggle uses hotkey `KeyM`. Its state is per editor session (not saved), off by default, and disabled with a hint under reduced motion — the spec names no key, and M does not collide with V/P/L/A/R/O/T/E/I/Z/H — cost if wrong: rename a key.
- Ruling: The tool palette becomes two columns (`flex-row flex-wrap` inside the existing `w-24` column) — 11 tools + 1 toggle at 40 px do not fit one column at 1024×768 — cost if wrong: a palette reflow, checked live.
- Ruling: Zone gesture logic goes in `lib/hooks/show/canvas/zone-gestures.ts` (pure) and the zone state in `useZoneTools.ts` — keeps `useLayerEditing.ts` (450) and `layer-gestures.ts` (391) under 500 — cost if wrong: one more hook file.
- Ruling: Thumbnails show the slide's **opening state** (`publicSlideFace(slide)`, i.e. `auto` layers) through `SlideLayers` in `static` mode. Only the editor filmstrip and `ShowDeckStrip` opt in through a new optional `SlideThumb` prop `layers: { fit }`; `ShowNowCard` and `ScenarioShowDock` stay plain — this is spec §7 ("thumbnails render statically") — cost if wrong: one ResizeObserver per layered thumbnail.
- Ruling: `OptimizedImage` gets an optional `onNaturalSize(size)` callback — thumbnails need the natural aspect, and a second fetch would cost egress — cost if wrong: none.
- Ruling: `useSlideFx` lives at `components/fx/slide-fx/use-slide-fx.ts`, like `use-weather-canvas.ts` — `lib/hooks` cannot import `components/fx` — cost if wrong: none.
- Ruling: `smoke` lives in `components/fx/slide-fx/smoke.ts`, not in `weather/` — battle does not use it — cost if wrong: none.
- Ruling: In the budget test, rain/snow/embers draw no gradients after the first frame and nothing draws any `shadowBlur`. Fog/smoke may draw at most one radial gradient per puff (puffs ≤ 16) — `createDrift` already does this in battle — cost if wrong: fog cost on weak GPUs; covered by the 1920 Performance check.
- Ruling: Layer-list groups go by bucket, top first: reveals (6), drawings (5), effects (4), overlays (3), atmosphere (2, darkness) — reordering stays inside a bucket (spec §4) — cost if wrong: none.
- Ruling: An effect's default name is the effect name ("Rain"), not "Effect N"; a reveal's is "Hidden zone {n}" — reads better in the list — cost if wrong: none.
- Ruling: One whatsNew entry `2026-12-16-slide-layers` covers P6b and P6c — P6b ruled no entry of its own — cost if wrong: none.

## Review Focus

1. **Polygon zones at the edges.**
   - Expected:
     - 3 points minimum;
     - the 32nd point auto-closes;
     - a click within 10 px of the first vertex, a double-click or Enter closes;
     - Esc or a slide change cancels without dispatching;
     - fewer than 3 points never creates a layer.
   - Test owner: Task 4 (`zone-gestures`, `useZoneTools`).
2. **Budget under abuse:** 24 full-slide rain layers at intensity 3 on a 1920×1080 frame.
   - Expected: total particles ≤ 600. Resize keeps the sims of unchanged ids (no re-randomising of untouched effects on `set`).
   - Test owner: Task 2 (`slide-fx`).
3. **No canvas where there must be none.**
   - Expected:
     - reduced motion → no `<canvas>` in `SlideFace`;
     - a filmstrip of layered thumbnails → no `<canvas>`, no ticker subscription;
     - no lightning flash in `static`/`frame`;
     - unmounting or crossfading out leaves zero ticker subscribers.
   - Test owners: Tasks 2 and 3, Task 5 (thumbs).
4. **Lenient read of the new types.**
   - Expected:
     - `{type:'effect', kind:'hail'}`, a poly with 2 points, or an intensity of 4 is dropped with `console.warn` and the slide stays;
     - valid effect/reveal layers survive `readSlides` (P6b dropped them);
     - a manual effect is absent from `publicSlideFace`.
   - Test owner: Task 1.
5. **Selection and editing of zone layers.**
   - Expected:
     - a click inside a reveal zone selects it above drawings;
     - dragging moves the zone in one undo entry;
     - corner handles resize rect/ellipse zones;
     - Delete removes the selected zone layer, not the slide;
     - a whole-slide effect is selectable only from the list.
   - Test owner: Task 4.

---

## Task 1: Schema widening, zone utils, hit tests, preview

**Files:**
- Modify: `lib/constants/show.ts` (add `EFFECT_KINDS`, `REVEAL_COVERS`, `EFFECT_INTENSITIES`, `ZONE_SHAPES`, `ZONE_MIN_SPAN = 0.01`).
- Modify: `types/show-layers.ts` (derive `EffectKind`/cover/intensity from the constants; add `ZoneShape`).
- Modify: `lib/schemas/show-layers.ts` (zone schema, plus the `effect` and `reveal` members of the discriminated union).
- Create: `lib/utils/show/layers/zones.ts`.
- Modify: `lib/utils/show/layers/geometry.ts` (`hitLayer` order: reveal zones → drawings → effect zones → images).
- Modify: `lib/utils/show/layers/draft-layers.ts` (`LayerPreview` adds `moveZone`; `withPreview` applies it).
- Modify: `lib/utils/show/layers/tools.ts` (add `zoneEffect: 'KeyZ'`, `zoneReveal: 'KeyH'`, `ZONE_TOOLS`, `ANIMATE_KEY = 'KeyM'`).
- Test: `lib/utils/show/layers/__tests__/zones.test.ts` (new), plus extend `geometry.test.ts`, `draft-layers.test.ts`, `visibility.test.ts`, `lib/schemas/__tests__/show-layers.test.ts` and `lib/schemas/__tests__/show.test.ts`.

**Interfaces (produced):**
```ts
// lib/constants/show.ts
export const EFFECT_KINDS = ['fog','rain','snow','embers','smoke','darkness','lightning'] as const;
export const REVEAL_COVERS = ['dark','fog'] as const;
export const EFFECT_INTENSITIES = [1, 2, 3] as const;
export const ZONE_SHAPES = ['rect','ellipse','poly'] as const;
export const ZONE_MIN_SPAN = 0.01;
// types/show-layers.ts
export type EffectKind = (typeof EFFECT_KINDS)[number];
export type RevealCover = (typeof REVEAL_COVERS)[number];
export type EffectIntensity = (typeof EFFECT_INTENSITIES)[number];
export type ZoneShape = (typeof ZONE_SHAPES)[number];
// SlideLayer union members keep their shape; use the aliases above.
// zones.ts (pure)
export function zoneBounds(zone: Zone): Box;                                   // poly → bbox of pts
export function hitZone(zone: Zone, p: [number, number]): boolean;             // rect inBox, ellipse eq ≤ 1, poly ray-cast
export function translateZone(zone: Zone, dx: number, dy: number): Zone;       // clamps so bbox stays within 0..1, round4
export function zoneClipPath(zone: Zone): string;                              // CSS clip-path in % of the frame
export const layerZone = (l: SlideLayer): Zone | undefined;                    // effect/reveal zone, else undefined
// zones.ts imports only clamp/round4 (simplify.ts) — never geometry.ts (geometry imports zones)
// geometry.ts (additions; they need resizeBox)
export function resizeZone(zone: Zone, handle: Handle, to: [number, number], opts: { square: boolean; aspect: number }): Zone; // poly → unchanged
export function zoneFromDrag(shape: 'rect' | 'ellipse', a: [number, number], b: [number, number],
  opts: { square: boolean; aspect: number }): Zone | null;                     // null when w or h < ZONE_MIN_SPAN
// draft-layers.ts
export type LayerPreview = /* existing */ | { kind: 'moveZone'; layerId: string; zone: Zone };
// tools.ts
export type CanvasToolId = /* existing */ | 'zoneEffect' | 'zoneReveal';
export const ZONE_TOOLS: ReadonlySet<CanvasToolId>;   // zoneEffect, zoneReveal
export const ANIMATE_KEY = 'KeyM';
```

**Non-obvious code:**
```ts
// zones.ts — CSS clip-path; percentages are of the ImageRectFrame
const pct = (v: number) => `${round4(v * 100)}%`;
export function zoneClipPath(zone: Zone): string {
    if (zone.shape === 'poly') {
        const pairs: string[] = [];
        for (let i = 0; i < zone.pts.length; i += 2) pairs.push(`${pct(zone.pts[i])} ${pct(zone.pts[i + 1])}`);
        return `polygon(${pairs.join(', ')})`;
    }
    const { x, y, w, h } = zone.box;
    return zone.shape === 'rect'
        ? `inset(${pct(y)} ${pct(1 - x - w)} ${pct(1 - y - h)} ${pct(x)})`
        : `ellipse(${pct(w / 2)} ${pct(h / 2)} at ${pct(x + w / 2)} ${pct(y + h / 2)})`;
}
```
`zoneFromDrag` reuses `resizeBox` the way `inkShape` does for rect/ellipse (`{x:a0,y:a1,w:0,h:0}` + corner handle toward `b`).

```ts
// show-layers.ts — added members
const zoneSchema = z.union([
    z.object({ shape: z.enum(['rect', 'ellipse']), box }),
    z.object({ shape: z.literal('poly'), pts: pts(3, POLY_POINTS_MAX) }),
]);
const intensity = z.union([z.literal(1), z.literal(2), z.literal(3)]);
// effect: { ...layerBase, type: literal('effect'), kind: z.enum(EFFECT_KINDS), zone: zoneSchema.optional(), intensity }
// reveal: { ...layerBase, type: literal('reveal'), zone: zoneSchema, cover: z.enum(REVEAL_COVERS) }
```

- [ ] **Step 1: Failing tests**
  - `zones.test.ts`:
    - `zoneClipPath` for rect `{x:.1,y:.2,w:.3,h:.4}` → `inset(20% 60% 40% 10%)`;
    - ellipse → `ellipse(15% 20% at 25% 40%)`;
    - the poly triangle → `polygon(0% 0%, 100% 0%, 50% 100%)`;
    - `hitZone`: inside/outside for each shape, including the concave poly notch;
    - `translateZone` clamps a rect at the right edge and shifts a poly while keeping its bbox in 0..1;
    - (in `geometry.test.ts`) `zoneFromDrag` returns null for a 0.005 drag, and a square-in-px box with `square` and aspect 16/9; `resizeZone` on a poly returns it unchanged.
  - `geometry.test.ts`: `hitLayer` returns the reveal over a drawing at the same point, and a zoned effect under drawings but over images. A zoneless effect is never hit.
  - `draft-layers.test.ts`:
    - `withPreview(moveZone)` replaces the zone of an effect/reveal only;
    - `layerUpdate {zone}` on a reveal applies, and `{appear}` on a reveal is ignored;
    - `duplicateLayer(effect)` gets a new id.
  - `visibility.test.ts`: a manual effect is stripped and an auto reveal stays (without `name`).
  - Schemas:
    - effect without a zone is valid;
    - `kind:'hail'` fails;
    - intensity 4 fails;
    - a 2-point poly fails;
    - a 33-point poly fails;
    - reveal without a zone fails;
    - `readSlides` keeps a valid effect and reveal and drops only the bad one (`console.warn` spied);
    - a text slide with an effect layer fails with `show.validation.imageOnly`.
- [ ] **Step 2:** Run `pnpm test:run lib/utils/show/layers lib/schemas` → FAIL.
- [ ] **Step 3:** Implement. `geometry.ts` imports `hitZone`/`layerZone` from `zones.ts`, and `zones.ts` never imports `geometry.ts`. Keep `geometry.ts` < 360 lines.
- [ ] **Step 4:** Tests pass, then run `pnpm cycles`, eslint and tsc.
- [ ] **Step 5:** Commit `feat(show): effect and reveal layers in schema, zone geometry`.

## Task 2: Slide fx renderer (`components/fx/slide-fx`)

**Files:**
- Create: `components/fx/slide-fx/types.ts`, `smoke.ts`, `zone-path.ts`, `slide-fx.ts`, `use-slide-fx.ts`, `use-flash-schedule.ts`.
- Test: `components/fx/slide-fx/__tests__/{slide-fx,zone-path,budget,use-slide-fx,use-flash-schedule}.test.ts(x)`.
- Modify: `docs/architecture/ui-layers.md` (the fx row lists `slide-fx/*`).

There are no imports from `@/types/show*`, `components/show` or `lib/constants/show`.

**Interfaces (produced):**
```ts
// types.ts
export type ParticleKind = 'fog' | 'rain' | 'snow' | 'embers' | 'smoke';
export type ZoneSource = { shape: 'rect' | 'ellipse'; box: { x: number; y: number; w: number; h: number } }
                       | { shape: 'poly'; pts: number[] };                     // normalised 0..1 of the canvas
export interface SlideFxEffect { id: string; kind: ParticleKind; zone?: ZoneSource; intensity: 1 | 2 | 3 }
export const SLIDE_FX_MAX_PARTICLES = 600;
export const SLIDE_FX_MAX_DPR = 1.5;
export const INTENSITY_SCALE = { 1: 0.5, 2: 1, 3: 1.6 } as const;
// smoke.ts
export const smoke: WeatherEffect;      // createDrift: vy -18, vx 6, grey-brown puffs, band [0.35, 1], density 16, max 14, min 6
// zone-path.ts
export function zoneBox(zone: ZoneSource | undefined): { x: number; y: number; w: number; h: number }; // undefined → 0,0,1,1
export function traceZone(g: CanvasRenderingContext2D, zone: ZoneSource, px: { width: number; height: number },
  origin: { x: number; y: number }): void;   // beginPath + rect/ellipse/moveTo-lineTo-closePath in px, minus origin
// slide-fx.ts
export const SLIDE_EFFECTS: Record<ParticleKind, WeatherEffect>; // fog, rain, snow, embers from WEATHER_EFFECTS + smoke
export function allocateParticles(effects: readonly SlideFxEffect[], size: { width: number; height: number },
  density: number): Map<string, number>;     // per-id count, sum ≤ SLIDE_FX_MAX_PARTICLES
export interface SlideFx {
  set(effects: readonly SlideFxEffect[]): void;     // diff by id; same id+kind+intensity+zone keeps its sim
  resize(box: { width: number; height: number }): void; // rebuilds sims at the new size (counts re-allocated)
  draw(dt: number): void;                            // clear, then per effect: save, translate, clip, step(dt), draw, restore
  particles(): number;                               // sum of allocated counts (tests and budget)
  destroy(): void;
}
export function createSlideFx(canvas: HTMLCanvasElement, opts: { density: number; rand?: () => number }): SlideFx;
// use-slide-fx.ts
export function useSlideFx(canvas: HTMLCanvasElement | null, effects: readonly SlideFxEffect[],
  opts: { running: boolean; density: number }): void;
// use-flash-schedule.ts
export function useFlashSchedule(enabled: boolean, rand?: () => number): number; // flash counter; next flash in nextFlashIn(rand) s
```

**Non-obvious code:**
```ts
// slide-fx.ts — allocation: zone bbox area drives the count; a global cap scales everything down
export function allocateParticles(effects, size, density) {
    const raw = effects.map((e) => {
        const b = zoneBox(e.zone);
        const box = { width: size.width * b.w, height: size.height * b.h };
        return [e.id, particleCount(box, SLIDE_EFFECTS[e.kind], density * INTENSITY_SCALE[e.intensity])] as const;
    });
    const total = raw.reduce((s, [, n]) => s + n, 0);
    const k = total > SLIDE_FX_MAX_PARTICLES ? SLIDE_FX_MAX_PARTICLES / total : 1;
    return new Map(raw.map(([id, n]) => [id, Math.floor(n * k)]));
}
```
- Inside `draw`, a zoned entry: `g.save(); g.translate(bx, by); traceZone(g, zone, size, {x: bx, y: by}); g.clip(); sim.step(dt); sim.draw(g); g.restore();`. A whole-slide entry skips the translate and the clip.
- Each entry's sim is created with `create({width: bw, height: bh}, count, rand)`.
- Sim identity key: `${kind}|${intensity}|${JSON.stringify(zone ?? null)}`.

`useSlideFx`:
- Follow `use-weather-canvas.ts` (ResizeObserver → `fitCanvas(canvas, w, h, min(dpr, SLIDE_FX_MAX_DPR))` + `setTransform` + `fx.resize`).
- `fx.set(effects)` runs in its own effect keyed by a stable JSON of the effects, so a new array identity with the same content does not reset the sims.
- With `running`, it uses `subscribe((_, dt) => fx.draw(Math.min(dt, .1)), { fps: 30 })`.
- Without `running`, it draws one frame (`fx.draw(0)`) after each resize/set and never subscribes.
- Cleanup: unsubscribe, disconnect, `fx.destroy()`.

`useFlashSchedule`:
- `setTimeout(nextFlashIn(rand) * 1000)` increments the counter, then reschedules.
- Disabled means no timer.
- Cleanup clears the timer.

- [ ] **Step 1: Failing tests**
  - `zone-path`: rect/ellipse/poly trace calls on the recording context (`rect`, `ellipse`, `moveTo`/`lineTo`/`closePath`) with origin-subtracted px; `zoneBox(undefined)` is the full box.
  - `slide-fx`:
    - `allocateParticles` gives 24 full-slide rain layers at intensity 3 on 1920×1080 a sum ≤ 600;
    - a zone of a quarter of the area gives ~¼ of the full-slide count;
    - `set` with the same id+params keeps the sim (spy on `SLIDE_EFFECTS.rain.create`: called once across two `set`s);
    - a changed intensity recreates it;
    - a removed id frees it;
    - `draw` with a zoned effect calls `save`, `translate`, `clip`, `restore` in order;
    - a whole-slide effect calls no `clip`.
  - `budget.test.ts` (auras pattern, 120 frames per `ParticleKind`):
    - no `shadowBlur > 0`;
    - rain/snow/embers record no gradient calls after frame 1;
    - fog/smoke record ≤ 16 `createRadialGradient` per frame.
  - `use-slide-fx.test.tsx`:
    - `running:false` → the ticker `subscribe` is not called (spy on `@/lib/utils/canvas/ticker`) and one `clearRect` happens;
    - `running:true` → subscribed once;
    - unmount → unsubscribed;
    - re-render with an equal-content new array → `create` is not called again.
  - `use-flash-schedule.test.tsx` (fake timers, `rand = () => 0`): no flash before 6 s, counter 1 at 6 s, counter 0 forever when disabled.
- [ ] **Step 2:** Run `pnpm test:run components/fx/slide-fx` → FAIL.
- [ ] **Step 3:** Implement. `use-slide-fx.test` spies on the ticker without `vi.mock`, so it is not forced to `isolated`: use `vi.spyOn(ticker, 'subscribe')` on the namespace import.
- [ ] **Step 4:** Tests pass. Also run `pnpm test:run components/fx/weather lib/__tests__/ui-layers.test.ts`, `pnpm cycles`, eslint and tsc.
- [ ] **Step 5:** Commit `feat(fx): slide fx renderer with zones, smoke and a 600-particle budget`.

## Task 3: Stage rendering (buckets 2, 4, 6, 8) and FX modes in `SlideFace`

**Files:**
- Create: `components/show/face/layers/effect-map.ts`, `FxCanvas.tsx`, `CssAtmosphere.tsx` (exports `DarknessLayer`, `StaticTone`, `LightningFlash`), `RevealMasks.tsx`.
- Modify:
  - `components/show/face/layers/SlideLayers.tsx` (`motion` grows; stack order 2 → 3 → 4 → 5 → 6);
  - `components/show/face/SlideFace.tsx` (optional `running`, FX-mode derivation, lightning at the outer level, `edit.animate`);
  - `components/show/stage/ShowStage.tsx` (`running={role === 'top'}`);
  - `components/show/face/show-stage.css` (`.show-fx-darkness`, `.show-fx-tone--fog`, `.show-fx-tone--smoke`, `.show-reveal--dark`, `.show-reveal--fog`, `.show-fx-flash`);
  - `app/motion.css` (`@keyframes motion-lightning`, `.motion-lightning` 450 ms; inside the existing reduced-motion block → `animation: none; opacity: 0`).
- Test:
  - `components/show/face/layers/__tests__/{RevealMasks,FxCanvas,CssAtmosphere,effect-map}.test.tsx` (new);
  - extend `SlideLayers.test.tsx` and `components/show/face/__tests__/SlideFace*.test.tsx`.

**Interfaces:**
- Consumes (Task 1): `zoneClipPath`, `layerZone`, `bucketOf`, `EffectKind`, `RevealCover`.
- Consumes (Task 2): `useSlideFx`, `useFlashSchedule`, `SlideFxEffect`, `ParticleKind`, `ZoneSource`.
- Produces:
```ts
// effect-map.ts
export type FxMode = 'live' | 'frame' | 'static';
export const PARTICLE_OF: Partial<Record<EffectKind, ParticleKind>>; // fog rain snow embers smoke
export function particleEffects(layers: readonly SlideLayer[]): SlideFxEffect[]; // effect layers with a particle kind; zone copied as ZoneSource
export const CSS_OPACITY = { 1: 0.35, 2: 0.55, 3: 0.75 } as const;
export function fxModeOf(o: { reduced: boolean; variant: 'stage' | 'canvas'; running: boolean; animate: boolean }): FxMode;
//   reduced → 'static'; stage → running ? 'live' : 'frame'; canvas → animate ? 'live' : 'frame'
// SlideLayers
motion: { appear: boolean; fx: FxMode; density: number; editing: boolean }  // editing → reveal masks at 70% opacity
// SlideFace (new optional prop; SlideFaceEdit gains `animate: boolean`)
running?: boolean   // default true
// FxCanvas
export function FxCanvas({ effects, view }: { effects: SlideFxEffect[]; view: { mode: 'live' | 'frame'; density: number } }): JSX.Element
// CssAtmosphere
export function DarknessLayer({ layer }: { layer: EffectLayer }): JSX.Element            // clip-path from zone, opacity CSS_OPACITY
export function StaticTone({ layer }: { layer: EffectLayer }): JSX.Element | null       // fog/smoke only; others null
export function LightningFlash({ intensity }: { intensity: 1 | 2 | 3 }): JSX.Element | null // useFlashSchedule(true); key = counter
// RevealMasks
export function RevealMasks({ layers, editing }: { layers: RevealLayer[]; editing: boolean }): JSX.Element
```
**Render order** inside `ImageRectFrame`, via `SlideLayers`:
1. darkness `DarknessLayer`s (bucket 2);
2. overlays;
3. particles: `fx === 'static'` → `StaticTone` per fog/smoke layer, else one `<FxCanvas>` when `particleEffects(layers).length > 0` (bucket 4);
4. `DrawingSvg`;
5. `RevealMasks` (bucket 6).

In `SlideFace`, after the Ken Burns wrapper and before the caption: when `fx === 'live'` and a visible `lightning` layer exists, `<LightningFlash intensity={max intensity}/>` covers the whole slide (`absolute inset-0 pointer-events-none`). `density` is 1 on the stage and 0.5 on the canvas.

`FxCanvas` renders `<canvas data-slide-fx className="pointer-events-none absolute inset-0 size-full" />`, holds the element in state (`useState<HTMLCanvasElement | null>` via a ref callback), and calls `useSlideFx(el, effects, { running: view.mode === 'live', density })`.

- [ ] **Step 1: Failing tests**
  - `RevealMasks`:
    - each zone shape produces `style.clipPath` equal to `zoneClipPath(zone)`;
    - the `dark` and `fog` classes apply;
    - `editing` adds `opacity-70`.
  - `effect-map`:
    - `fxModeOf` truth table (reduced wins everywhere);
    - `particleEffects` skips darkness/lightning and copies the zone.
  - `FxCanvas` / `SlideLayers`:
    - `fx:'static'` → no `canvas`, and fog/smoke render `.show-fx-tone--*` with a clip-path;
    - `fx:'frame'` → one `canvas[data-slide-fx]`;
    - no particle layers → no canvas;
    - DOM order: darkness before overlay before canvas before drawing svg before masks.
  - `CssAtmosphere`: darkness opacity follows intensity, with a clip-path only when there is a zone. `LightningFlash` renders nothing before the first scheduled flash (fake timers) and a `.motion-lightning` element after it.
  - `SlideFace`:
    - with `useReducedMotion` → true (spy the hook module export as existing SlideFace tests do), there is no `canvas` and no lightning;
    - stage + `running={false}` → canvas present (frame), no lightning;
    - canvas variant with `edit.animate=false` → no lightning.
- [ ] **Step 2:** Run `pnpm test:run components/show/face` → FAIL.
- [ ] **Step 3:** Implement. Existing callers of `SlideLayers` pass the new `motion` fields. `SlideCanvas.tsx` (non-edit canvas) keeps working through the defaults (`animate` false → `frame`). `ShowStage` passes `running`. CSS:
  - `.show-fx-darkness`: a radial vignette over a base dim of `--palette-art-shadow` via `color-mix`.
  - `.show-fx-tone--fog`: a soft linear+radial ivory-grey gradient.
  - `.show-fx-tone--smoke`: a darker brown-grey gradient rising from the bottom.
  - `.show-reveal--dark`: `background: var(--palette-art-shadow)`.
  - `.show-reveal--fog`: an opaque layered grey gradient.
  - `.show-fx-flash`: `background: color-mix(in srgb, var(--stage-ink) 70%, transparent)`, animated by `motion-lightning`.
  - All of it works in tavern and parchment because it builds on palette vars.
- [ ] **Step 4:** Tests pass. Run `pnpm test:related` on the touched files, the UI ratchets, eslint and tsc.
- [ ] **Step 5:** Commit `feat(show): render effects, darkness, reveal masks and lightning on slides`.

## Task 4: Editor zone tools, effect picker, "Animation" toggle, icons

**Files:**
- Create:
  - `components/hud/icons/show/ZoneIcons.tsx`: `ZoneEffectToolIcon`, `ZoneRevealToolIcon`, `ZoneRectIcon`, `ZoneEllipseIcon`, `ZonePolyIcon`, `AnimateIcon`.
  - `components/hud/icons/show/EffectIcons.tsx`: `FogEffectIcon`, `RainEffectIcon`, `SnowEffectIcon`, `EmbersEffectIcon`, `SmokeEffectIcon`, `DarknessEffectIcon`, `LightningEffectIcon`, plus `EFFECT_ICONS: Record<EffectKind, PaletteIcon>`.
- Modify: `components/hud/icons/show/index.ts`.
- Create: `lib/hooks/show/canvas/zone-gestures.ts` (pure) and `lib/hooks/show/canvas/useZoneTools.ts`.
- Create: `components/show/editor/canvas/ZoneStyleBar.tsx`, `ZoneDraft.tsx` and `EffectPicker.tsx`.
- Modify:
  - `lib/hooks/show/canvas/useCanvasGestures.ts`: zone drag/poly branches;
  - `layer-gestures.ts`: `toolBlocked` for zone tools, `startEdit`/`editNext`/`editAction`/`previewOf`/`selectionFrame` for zone layers; move zone branches into `zone-gestures.ts` if the file would pass 470 lines;
  - `useLayerEditing.ts`: compose `useZoneTools`, `ALL_TOOLS` plus the zone tools, keys `KeyM` and `Digit1..7`, `actions.addEffect`/`addReveal`; extract `onKey` into `lib/hooks/show/canvas/canvas-keys.ts` if the file would pass 480 lines;
  - `useCanvasTools.ts` (no change expected);
  - `lib/hooks/show/index.ts` (barrel);
  - `components/show/editor/canvas/CanvasToolPalette.tsx`: two-column wrap, the two new tools, a divider, then the "Animation" `HudToolTile`;
  - `LayerEditSurface.tsx`: cursors, `<ZoneDraft/>`, `<EffectPicker/>`;
  - `CanvasEditor.tsx`: `ZONE_TOOLS.has(tool)` → `<ZoneStyleBar/>`; pass `animate` into `SlideFace` `edit`;
  - `messages/{uk,en}/showEditor.json`.
- Test:
  - `lib/hooks/show/canvas/__tests__/{zone-gestures,useZoneTools}.test.ts(x)`;
  - extend `useLayerEditing` tests (or `layer-gestures` tests where they exist);
  - extend `components/show/editor/canvas/__tests__/{CanvasToolPalette,CanvasEditor}.test.tsx`;
  - add `EffectPicker.test.tsx` and `components/hud/icons/show/__tests__` (the icons render).

**Interfaces:**
- Consumes (Task 1): `zoneFromDrag`, `translateZone`, `resizeZone`, `zoneBounds`, `hitZone`, `layerZone`, `ZONE_TOOLS`, `ANIMATE_KEY`, `moveZone` preview.
- Consumes (Task 3): `SlideFaceEdit.animate`.
- Produces:
```ts
// zone-gestures.ts
export const POLY_CLOSE_PX = 10;
export type ZoneDraftState =
  | { kind: 'drag'; shape: 'rect' | 'ellipse'; from: Point; to: Point; square: boolean }
  | { kind: 'poly'; pts: number[]; cursor: Point | null };
export function dragZone(d: Extract<ZoneDraftState, { kind: 'drag' }>, aspect: number): Zone | null;
export function polyAdd(pts: number[], p: Point, closeTol: number): { pts: number[]; closed: boolean };
//   closes when ≥3 pts and p is within closeTol of pts[0], or when pts reach POLY_POINTS_MAX
export function polyZone(pts: number[]): Zone | null;   // null when < 3 points
export function effectLayer(kind: EffectKind, zone: Zone | undefined): SlideLayer; // start auto, intensity 2; lightning drops zone
export function revealLayer(zone: Zone): SlideLayer;                                // start auto, cover 'dark'
// useZoneTools.ts
export interface ZoneTools {
  shape: ZoneShape; setShape(s: ZoneShape): void;
  draft: ZoneDraftState | null; setDraft(d: ZoneDraftState | null): void;
  picker: { at: Point; zone?: Zone } | null; openPicker(p: { at: Point; zone?: Zone } | null): void;
  animate: boolean; toggleAnimate(): void; canAnimate: boolean;          // canAnimate = !reduced motion
  reset(): void;                                                         // clears draft and picker
}
export function useZoneTools(slideId: string | null): ZoneTools;         // draft/picker reset on slide change
// LayerEditing (additions)
zones: ZoneTools;
actions: { /* existing */ addEffect(kind: EffectKind): void; };          // uses zones.picker, one undo entry, selects the new layer
face: { /* existing */ animate: boolean };
```

**Gesture rules (`useCanvasGestures`):**
- **`zoneEffect` / `zoneReveal` with the rect or ellipse shape.**
  - Drag start sets `draft {kind:'drag'}` and move updates it.
  - On end, with `info.active` and a non-null `dragZone`:
    - effect → `openPicker({ at: bbox centre, zone })`;
    - reveal → `addLayer(revealLayer(zone))`.
  - On end without a usable drag: effect → `openPicker({ at: p })` (whole slide); reveal → nothing.
- **Poly shape.**
  - Each click (`!info.active`) adds a point with `polyAdd(..., POLY_CLOSE_PX / frame.width)`. `hover` updates `cursor`.
  - When closed, it continues as the rect/ellipse end above with `polyZone(pts)`.
  - Double-click or Enter (in `onKey`) closes when ≥ 3 points.
  - Esc, a tool change or a slide change cancels: `zones.reset()`.
- **Budget.** Before a zone layer is added: `toolBlocked` (no free layer → `notify('layers')`) and `budget.violationAfter([layerAdd])` (poly points).
- **Select tool.**
  - `hitLayer` now returns zone layers.
  - `startEdit` takes a zone as `orig` (`'shape' in orig`).
  - `editNext` → `translateZone`/`resizeZone`, preview `moveZone`, commit `layerUpdate {zone}`. That is one dispatch on pointerup, so one undo entry.
  - `selectionFrame` for a zone gives `zoneBounds` with corner handles for rect/ellipse and none for poly.

**Keys (`onKey`, no modifiers):**
- `KeyZ`/`KeyH` select the tools.
- `KeyM` → `toggleAnimate` when `canAnimate`.
- While the picker is open, `Digit1..7` → `addEffect(EFFECT_KINDS[n-1])`; Esc closes the picker first. Ctrl/Cmd+Z stays undo.

**`EffectPicker`:**
- Anchored like `TextShapeEditor` at `picker.at`, flipped to stay inside the frame.
- `HudToolbar` of 7 `HudToolTile`s: `icon=EFFECT_ICONS[k]`, `label={{name: te('effects.<k>.name'), hint: te('effects.<k>.hint'), hotkey: String(i+1)}}`.
- `onPointerDown` stops propagation; Esc closes.

**`ZoneStyleBar`:** 3 `HudToolTile`s (rect/ellipse/poly, active = `zones.shape`), following the `InkStyleBar` layout.

**`ZoneDraft`:** an SVG `viewBox 0 0 1 1`, `preserveAspectRatio="none"`, with a dashed `hud-accent` outline of the drag box/ellipse, or the poly polyline plus the cursor segment and a dot on the first vertex.

**Palette:**
- Tools: select, pen, line, arrow, rect, ellipse, text, eraser, overlay, zoneEffect, zoneReveal.
- Then a divider (`hud-rule`), then the "Animation" tile:
  - `active = animate`;
  - `disabled = !canAnimate`, `disabledHint = te('tools.animate.reduced')`;
  - `hotkey: 'M'`;
  - icon `AnimateIcon`.

**i18n (`showEditor`, both locales):**
- `tools.zoneEffect.{name,hint}`, `tools.zoneReveal.{name,hint}`, `tools.animate.{name,hint,reduced}`;
- `zones.{label,rect,ellipse,poly}.{name,hint}` (the label is a plain string);
- `effects.{fog,rain,snow,embers,smoke,darkness,lightning}.{name,hint}`;
- `effectPicker.label`.

- [ ] **Step 1: Failing tests**
  - `zone-gestures`:
    - `polyAdd` closes at the first vertex within tolerance and only with ≥ 3 points;
    - it auto-closes at 32;
    - `polyZone` returns null below 3 points;
    - `effectLayer('lightning', zone)` has no zone;
    - `effectLayer('rain', undefined)` is a whole-slide effect with intensity 2, `start:'auto'`;
    - `dragZone` returns null below `ZONE_MIN_SPAN`.
  - `useZoneTools`: a slide change clears `draft`/`picker`; `toggleAnimate` is a no-op when reduced (mock `useReducedMotion` → spy).
  - `useLayerEditing` (renderHook, the existing harness):
    - the zone tool drag dispatches nothing until a pick, and `addEffect('fog')` dispatches one `layerAdd` and selects it;
    - a reveal drag dispatches one `layerAdd` reveal;
    - a click with the reveal tool dispatches nothing;
    - with 24 layers the zone tools are in `blocked`;
    - `KeyM` toggles `face.animate`;
    - `Digit3` with the picker open adds `snow`;
    - Delete with a reveal selected dispatches `layerRemove`, not the slide delete (`defaultPrevented`);
    - a zone move commits a single `layerUpdate {zone}`.
  - `CanvasToolPalette`:
    - 11 tools plus the "Animation" tile;
    - the tooltip of `zoneEffect` shows hint and `kbd` `Z`;
    - the "Animation" tile is disabled with the `reduced` hint under reduced motion.
  - `EffectPicker`: 7 tiles with `kbd` 1–7; a click calls `addEffect(kind)`.
  - Icons: each exported icon renders an `svg`.
- [ ] **Step 2:** Run `pnpm test:run lib/hooks/show/canvas components/show/editor/canvas components/hud/icons/show` → FAIL.
- [ ] **Step 3:** Implement. Check `wc -l` on `useLayerEditing.ts`, `layer-gestures.ts` and `useCanvasGestures.ts` and split as stated above before the commit.
- [ ] **Step 4:** Tests pass. Run the UI ratchets (file-size, props-budget, raw-controls, ui-scale, ui-layers), `pnpm cycles`, eslint and tsc.
- [ ] **Step 5:** Commit `feat(show): zone tools, effect picker and animation toggle in the slide editor`.

## Task 5: Inspector, static thumbnails, whatsNew, docs

**Files:**
- Modify:
  - `components/show/editor/inspector/LayerList.tsx`: all four types; groups by bucket; default names;
  - `LayerRow.tsx`: icon by type (`EFFECT_ICONS[kind]`, `ZoneRevealToolIcon`);
  - `LayerProps.tsx`: effect intensity, reveal cover and the hint. Keep under ~150 lines; split to `EffectProps.tsx` only if needed, since the inspector folder has 9 files.
- Modify: `components/common/entity/OptimizedImage.tsx` (optional `onNaturalSize`).
- Create: `components/show/face/layers/ThumbLayers.tsx`.
- Modify:
  - `components/show/SlideThumb.tsx` (optional `layers?: { fit: 'contain' | 'cover' }`, and its `slide` Pick widens to `layers`);
  - `components/show/editor/workspace/SlideFilmstripThumb.tsx` (`layers={{ fit: 'contain' }}`);
  - `components/show/stage/ShowDeckStrip.tsx` (the slide grid thumbs: `layers={{ fit: 'cover' }}`).
- Modify: `messages/{uk,en}/showEditor.json`, `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`.
- Docs: `docs/architecture/show.md` (P6c paragraph: render buckets, FX modes, budget, reveal honesty per §2/§8.1, the zone tools), `docs/STATUS.md` (P6c state).
- Test:
  - extend `components/show/editor/inspector/__tests__/LayerList*.test.tsx` and `LayerProps*.test.tsx`;
  - `components/show/__tests__/SlideThumb.test.tsx`;
  - `components/show/face/layers/__tests__/ThumbLayers.test.tsx`;
  - the whatsNew i18n tests (existing).

**Interfaces:**
- Consumes: `bucketOf`, `publicSlideFace`, `imageRect`, `SlideLayers` (`motion.fx:'static'`), `EFFECT_ICONS`, `ZoneRevealToolIcon`, `HudSegmented`, `useElementSize`.
- Produces:
```ts
// LayerList groups (top first)
const GROUPS = [
  { bucket: 6, title: 'groupReveals' }, { bucket: 5, title: 'groupDrawings' }, { bucket: 4, title: 'groupEffects' },
  { bucket: 3, title: 'groupOverlays' }, { bucket: 2, title: 'groupAtmosphere' },
] as const;
// default label: effect → te(`effects.${kind}.name`); reveal → te('layers.defaultName.reveal', { n })
// LayerProps
//   effect: HudSegmented id=`fx-int-${id}` label=te('layers.intensity') options 1/2/3 → te('layers.intensityOptions.{low,mid,high}')
//           → actions.update(id, { intensity })
//   reveal: HudSegmented cover dark|fog → te('layers.coverOptions.{dark,fog}'); below it <p className="text-sm text-hud-muted">{te('layers.revealHint')}</p>
// OptimizedImage
onNaturalSize?(size: { width: number; height: number }): void;   // from next/image onLoad naturalWidth/Height
// ThumbLayers
export function ThumbLayers({ slide, fit, natural }: { slide: Slide; fit: 'contain' | 'cover'; natural: Size | null }): JSX.Element | null;
//   renders absolute inset-0 box; useElementSize; null until natural is known; imageRect(size, natural, fit, slide.focus);
//   <ImageRectFrame><SlideLayers layers={publicSlideFace(slide).layers ?? []} aspect motion={{ appear:false, fx:'static', density:0, editing:false }}/></ImageRectFrame>
```
**`SlideThumb` with `layers`, an image, and a slide carrying layers:**
- It renders `<span className={cn('relative block overflow-hidden', className)}>` around `OptimizedImage` (`className="size-full object-<fit>"`, `onNaturalSize` → state) and `<ThumbLayers slide fit natural/>`.
- Without the prop, or with no layers, it renders exactly as today.

**i18n (`showEditor`, both locales):**
- `layers.{groupReveals,groupEffects,groupAtmosphere,intensity,cover,revealHint}`;
- `layers.intensityOptions.{low,mid,high}`, `layers.coverOptions.{dark,fog}`;
- `layers.defaultName.reveal`.
- `revealHint` (en): "Players can still find the hidden part in the page data. Put real secrets in a separate overlay started manually: it is not sent until you show it."

**whatsNew:**
- `{ id: '2026-12-16-slide-layers', date: '2026-12-16', audience: 'dm', href: '/help/dm-scenario-show' }` goes first in `CORE_WHATS_NEW`.
- `whatsNew.2026-12-16-slide-layers.{title,body}` in both locales.
  - en title: "Drawings, overlays and effects on slides".
  - en body: draw and place portraits on image slides; add fog, rain, snow, embers, smoke, darkness or lightning to the whole slide or a zone; cover parts of the picture with hidden zones; and press M in the editor to preview the animation.

- [ ] **Step 1: Failing tests**
  - `LayerList`:
    - groups render in the order reveals, drawings, effects, overlays, atmosphere;
    - an effect row is labelled with the effect name and has its icon;
    - up/down inside the effects group calls `move` with the bucket index.
  - `LayerProps`:
    - intensity change → `update(id, {intensity: 3})`;
    - cover change → `update(id, {cover: 'fog'})`;
    - the reveal hint is shown.
  - `SlideThumb`:
    - no `layers` prop → same markup as before (no wrapper span);
    - with `layers` and a slide carrying a manual effect plus an auto reveal → after the image `load` (fire `load` with a stubbed `naturalWidth/Height`) a reveal mask exists, the manual layer is absent, and there is no `canvas`.
  - `ThumbLayers`: fog renders a `.show-fx-tone--fog` and never a canvas.
  - whatsNew: the existing catalog/i18n tests pass with the new id in both locales.
- [ ] **Step 2:** Run `pnpm test:run components/show/editor/inspector components/show/__tests__/SlideThumb.test.tsx components/show/face/layers lib/onboarding` → FAIL.
- [ ] **Step 3:** Implement, then update `show.md` and `STATUS.md`. The docs are in Ukrainian; match the language.
- [ ] **Step 4:** Tests pass. Run `pnpm test:run lib/i18n/__tests__/scope-size.test.ts` (raise the budget per Global Constraints if needed), the UI ratchets, `pnpm cycles`, eslint and tsc.
- [ ] **Step 5:** Commit `feat(show): effect and reveal layers in the inspector, static layered thumbnails, whatsNew`.

---

## Execution notes for the controller

- **Dispatch batches** (Sonnet implementers): `T1+T2`, then `T3`, then `T4`, then `T5`.
  - T1 and T2 are independent and can be one dispatch.
  - T3 needs T1 and T2. T4 needs T1 and T3. T5 needs T1, T3 and T4 (icons).
- **Phase end:**
  - `pnpm test:changed main`;
  - `pnpm test:ratchets`;
  - `pnpm lint:dirs --changed main`;
  - `pnpm cycles`;
  - tsc.
  - Then one final Opus review and one fix wave. The full `pnpm test:run` is not required in P6c: battle is untouched (spec §7: full runs in P6b and the end of P6d).

## Live check (P6c)

Run later by a Sonnet subagent.
- **Build and serve:** `VERCEL=1 pnpm exec next build`, then `pnpm exec next start -p 3000`, not dev.
- **Account:** the DM of campaign Demo-adventure (`cmxaxee54000jeynzkmiiavx0`).
- **Deck:** create a throwaway deck "P6c live check" with 3 image slides. **Delete it at the end.** Leave the user's decks untouched.

1. **Zone tools.**
   - Z with a rect drag opens the picker with 7 icon tiles (tooltips with name, hint and kbd 1–7); pick Rain → a layer appears, selected.
   - Z with a single click → the picker → Fog on the whole slide.
   - Z with a poly (5 clicks, close on the first vertex) → Embers.
   - H with an ellipse → reveal dark. H with a poly → reveal, switched to fog in the inspector.
   - Darkness with a zone; Lightning.
   - Move and resize a zone, then undo and redo.
   - Delete with a zone selected removes the layer, not the slide.
2. **Editor animation.**
   - Static frame by default: particles visible but not moving, no lightning.
   - M or the "Animation" tile → moving, gold active state; M again → it stops.
3. **Stage at 1920×1080.**
   - Open the show from the slide.
   - DevTools Performance for 10 s: steady ~30 fps paints for the fx canvas, no long tasks > 50 ms from fx, and CPU sane.
   - Lightning flashes every 6–14 s.
   - Crossfade to the next slide: no stutter, and the old canvas goes away.
4. **Reduced motion** (DevTools Rendering → emulate `prefers-reduced-motion: reduce`):
   - no `<canvas>` in the slide (Elements);
   - darkness, the fog/smoke tone and the masks remain;
   - no lightning or Ken Burns;
   - the editor "Animation" tile is disabled with its hint.
5. **Reveal masks.**
   - On the stage, auto reveals cover their zones exactly at 1280 and 1920, and with `fit: cover` + focus and Ken Burns (the mask stays pinned).
   - In the editor they render at 70% opacity.
   - The inspector reveal hint is shown.
   - Player view (P) shows opaque masks.
   - A manual effect is not in the `/show` response (Network).
6. **Thumbnails.**
   - The filmstrip and the stage deck strip show drawings, masks and the static fog tone.
   - There is no `<canvas>` inside any thumbnail (Elements search `canvas`).
   - Filmstrip scrolling stays smooth.
7. **Themes and locales:** tavern and parchment, uk and en. Check the tool tooltips, the effect names, the layer groups, the whatsNew entry, and that there are no raw i18n keys.
8. **390 px:** the Layers tab lists the effect and reveal rows, and the toggles and delete work. There are no canvas tools.
9. **Cleanup:** delete the throwaway deck and confirm it is gone from the deck list.
