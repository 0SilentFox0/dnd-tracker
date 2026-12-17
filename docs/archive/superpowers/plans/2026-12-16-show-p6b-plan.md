# Show P6b (layer model, canvas editor, drawing, overlays) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A DM can draw (pen, line, arrow, rect, ellipse, text) on an image slide, place overlay images (upload or campaign content), and manage them as layers with undo. Players see only layers that are switched on. Battle weather sims move to `components/fx/weather` with no change in behaviour.

**Architecture:**
- Layers live in the slide JSON (`slide_decks.slides`, no migration). Coordinates are normalised to the drawn image rectangle (0..1), so layers stay pinned under letterbox, `fit`/`focus` and Ken Burns.
- Validation is strict on write and lenient on read: a bad layer is dropped, the slide stays.
- The player boundary is `publicSlideFace` inside `toClientShow`. In P6b there is no live state yet, so only `start: 'auto'` layers reach clients. `manual` layers exist only in the editor until P6d adds toggles.
- The editor keeps transient gesture state locally and dispatches once on `pointerup`. Slide-snapshot undo uses the existing `useUndoStack`.
- Every palette, style and row action is an icon tile with a tooltip, using the battle `ToolTile` pattern. That pattern is generalised into a core `HudToolTile`.

**Tech Stack:** Next.js 16 App Router, React 19, TanStack Query, Zod 4, Prisma, Vitest (happy-dom), next-intl, SVG.

**Spec:** `docs/archive/superpowers/specs/2026-12-16-slide-tools-layers-design.md`.
- In scope: §1.2–1.4 (layer types `drawing` and `image` only), §2, §4 (render buckets 1, 3, 5, the frame, geometry, appear), §5 (palette, Layers tab, undo, media search) and §7 "P6b".
- Out of scope: `effect`/`reveal` (P6c) and live state, Pusher deltas and ephemeral ink (P6d). The model must leave room for them; see the rulings.

## Global Constraints

- Work only in `/Users/silentfox/Work/dnd-tracker-show` on branch `feat/show-redesign`. Check `git branch --show-current` in the same command as each commit. Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Read `CLAUDE.md`, `.claude/rules/components.md`, `docs/architecture/show.md` and `docs/architecture/ui-layers.md` before touching show UI.
- Layering:
  - Components never import `@/lib/api/*` and never `fetch`. Logic goes in hooks (`lib/hooks/show`, barrel `index.ts`; new hooks live in `lib/hooks/show/canvas/` and are re-exported from the barrel).
  - Routes stay thin: `parseBody`, `requireDM`, `loadOwned`.
  - `lib/**` never imports `components/**`.
  - `components/fx` imports no domain components (`ui-layers/zone`).
- `ScenarioShowDock`, `ShowDeckStrip` and `SlideThumb` get only optional props. Their default rendering stays the same.
- Taste:
  - Restrained. Gold (`hud-accent`) only for meaning: the active tool, the selection, the primary action.
  - No `bg-black/*`, `text-white`, `text-amber-*`, `from-black/*`, `animate-pulse`, `blur` in new code (the existing `HudToolbar` keeps its own classes).
  - Controls use `rounded-lg`, panels `rounded-xl`.
  - No hex in TSX: ink colours are CSS vars `--ink-*` in `show-stage.css`.
- **Icons, not text (owner rule, carries into P6c/P6d):**
  - Every canvas tool, ink style, and layer-row action/toggle is an icon tile.
  - The tile is `HudToolTile` (Task 4): `hud-tool-cell`, `hud-frame-lit` when active, `aria-label` = name, and a 280 ms tooltip `name — hint` plus `<kbd>` hotkey.
  - Icons are custom SVGs in the battle palette style (24 viewBox, stroke 1.6, round caps, `fillOpacity .12–.14` body). Layer-row actions may use lucide icons inside the same tile.
- Ratchets:
  - file-size: 500 lines (`show-command.ts` 408, `deck-draft.ts` 166: layer logic goes into `layers/draft-layers.ts`).
  - props-budget: ≤ 7 props; group them into objects.
  - raw-controls: `HudButton`/`HudIconButton`/`Button` only. The drawing surface is a `div`/`svg` with pointer handlers, never a `<button>`.
  - ui-scale: no `text-[Npx]`; stage text sizes go in `show-stage.css`.
  - Also: i18n (no Cyrillic in code), cyrillic-comments, cycles, ui-layers, clamp-inline.
- Folders hold ~10 component files, so new files go only in new subfolders: `components/show/face/layers/`, `components/show/editor/{canvas,overlay}/`, `components/hud/tool/`, `components/hud/icons/show/`, `components/fx/weather/`, `lib/utils/show/layers/`, `lib/hooks/show/canvas/`.
- i18n:
  - Editor-only keys go in namespace `showEditor` (`messages/{uk,en}/showEditor.json`): `tools`, `ink`, `layers`, `overlay`, `budget`, `textTool`.
  - Stage and validation keys go in `show` (`show.validation.*`). Both locales, every key.
- **whatsNew: no P6b entry.** P6b and P6c merge consecutively, so P6c's entry covers both (spec §7 risks).
- Comments: minimal, English only.
- Verification per task (implementers do NOT run the full suite):
  - `pnpm test:related <touched files>`
  - `pnpm exec eslint --fix <touched files>`
  - `pnpm cycles`
  - `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`
  - When touching UI: `pnpm test:run lib/__tests__/{file-size,props-budget,raw-controls-baseline,ui-scale,ui-layers}.test.ts`
  - The controller runs the full `pnpm test:run` once at the end. It is mandatory here, because the weather move touches battle.
- DOM tests start with `// @vitest-environment happy-dom` and live in sibling `__tests__/`. Tooltip tests follow `components/battle/dm/tools/__tests__/tool-tile.test.tsx` (focus the button, `findAllByText` the hint, read `kbd`).

## Reused (searched first)

- **Hooks:**
  - `usePointerDrag` (`lib/hooks/common`): gesture sessions with capture and threshold.
  - `useUndoStack<T>`: snapshot undo, `limit`.
  - `useElementSize`, `useReducedMotion`, `useDebouncedValue`, `useNotify`, `useMediaQuery`.
  - `useSlideUpload` (WebP ≤ 2560, signed upload) via `useDeckEditor.upload`.
  - `useDeckEditorKeys`, which already skips `defaultPrevented`.
- **UI:**
  - `HudToolbar`, `HudButton`, `HudIconButton`, `HudSegmented`.
  - `HudTabs` (`components/hud/form`), `ResponsiveDialog`, `SelectField`, `Input`, `FileButton`.
  - `Tooltip*` (`components/ui/tooltip`), `ActionsMenu`, `SearchInput`, `OptimizedImage`, `EmptyState`.
- **Battle pattern, generalised:**
  - `ToolTile` (`components/battle/dm/tools/ToolTile.tsx`) becomes a thin adapter over the new core `HudToolTile`.
  - `GroupSvg` from `components/hud/icons/battle/palette/PaletteGroupIcons.tsx` is extracted as the shared `PaletteSvg`.
  - The layout follows `MapToolPalette` (vertical column of compact tiles).
- **Server:**
  - `searchScenarioMentions`/`mentions-handler.ts` is the template for media search.
  - Also reused: `persistSlideImages`, `urlsUsedElsewhere`, `removedSlideUrls`, `slideImageUrls`, `appendCopies`/`cloneSlide`, `publishShow`'s `isRestricted` signal path, `ACTIVE_CHARACTER`.
- **Pure helpers:** `clamp`, `newSlideId`, `imageSizeOf` (`lib/utils/common/image-decode`), `isImageSlide`/`lookOf` (`slide-look.ts`).
- **Weather:** `WEATHER_EFFECTS`, `particleCount`, the sims and `useWeatherCanvas` move as-is.
- **New, because nothing like it exists:**
  - Image-rect geometry, RDP simplification, layer schema and budget, the visibility filter, draft layer actions.
  - SVG/overlay renderers, the canvas editor, layer list, overlay picker, media-search route.
  - `HudToolTile` and the canvas tool icons.

## Rulings (decisions this plan had to make)

1. **Types now, schema later.**
   - `types/show-layers.ts` declares the full §1.2 union, including `effect`/`reveal`.
   - The P6b Zod schema accepts only `drawing` and `image`. Renderers and the editor ignore the other two (`return null`).
   - Why: P6c then only widens the schema and the UI, with no type churn.
   - Cost of error: a P6c layer read by a P6b build is dropped on read and then lost on the next save. This is acceptable because P6b and P6c ship together.
2. **Default layer names are not stored.** "Drawing N" / "Overlay N" are computed at display time (`showEditor.layers.defaultName.*`); `name` is stored only after a rename.
   - Why: stored defaults would freeze one locale into data.
   - Cost: none.
3. **The public face strips `name` and `src.ref`.**
   - Why: a layer name ("Traitor reveal") and a content id are DM-only information.
   - Cost: none (render needs neither).
4. **The Pusher size guard moves up from P6d to P6b.** If the serialised client state is over `SHOW_EVENT_INLINE_MAX = 8000`, `publishShow` sends `{campaignId, seq}` only.
   - Why: a heavy drawing would otherwise exceed Pusher's 10 KB limit and the publish would fail.
   - Cost: one extra GET per change for heavy slides.
5. **Undo clears on slide change and on a reset/conflict adopt, not on save.**
   - `useDeckEditor` exposes a new `epoch` counter bumped only in `adopt()`. The existing `revision` also bumps on save.
   - Why: Ctrl+S then Ctrl+Z must still undo.
   - Cost: one more field on the editor.
6. **Ken Burns stays on the existing wrapper.** `ImageRectFrame` sits inside it, next to the image, so the frame and the image scale together.
   - Pointer mapping uses the frame's `getBoundingClientRect()`, which includes the transform, so drawing during Ken Burns stays correct.
   - Why: this is the same visual result with a smaller change than animating the frame.
7. **`natural` size comes from the `next/image` `onLoad`.** Only the aspect ratio is needed, and the optimised variant keeps it.
   - Why not `useImageSize`: it would fetch the raw URL a second time (egress).
8. **Filmstrip, deck strip and thumbnails show no layers in P6b.** P6c's "static thumbnail render" covers them.
   - Cost: for one phase, thumbnails lack drawings.
9. **The exit animation of overlays (keep mounted, 300 ms fade) is deferred to P6d.** In P6b layers only disappear through a deck edit. Appear classes run only on `variant: 'stage'`, not on the editor canvas.
10. **One undo entry for a new drawing layer.** If no drawing layer is selected, the first shape creates a new layer via `layerAdd` with `shapes: [shape]` (one dispatch, one undo entry), and that layer becomes selected. Esc deselects, and the next shape then starts a new layer, as the spec says.
11. **`HudToolTile` is a core HUD component in `components/hud/tool/`.**
    - `ToolTile` (battle) keeps its props and delegates to it.
    - `.hud-tool-cell` and `.hud-frame-lit` CSS move from `components/battle/hud/battle-hud.css` to `components/hud/tool/hud-tool.css`. `HudToolTile.tsx` imports that file, and the battle page-client imports it too.
    - Why: `ui-layers` forbids show → battle imports, and these classes exist only on battle pages today.
    - Cost of error: CSS order can shift on the battle page. This is covered by the live check of the battle palette.
12. **The eraser erases only drawing shapes, never overlays.** A drag across several shapes erases them all in one undo entry (`run(...actions)`).
13. **Layer-row toggles use tiles.**
    - The spec's `HudSegmented` "Auto | Manual" becomes one `HudToolTile` that toggles start (lucide `Play` = auto, `Hand` = manual; tooltip name+hint), following the owner's icon rule.
    - `appear` is a property select (`SelectField`), not a tool.
14. **Content-overlay "Refresh from source"** uses the same route with `?ref=<type>:<id>` (`lookupShowMedia`). No second endpoint.
15. **Safari's PNG-with-alpha fallback** is accepted. `resizeImageToBlob` falls back to JPEG there, so transparency is lost on Safari only.

## Review Focus

1. **A legacy or forward deck with one malformed layer.** Examples: a P6c `effect` layer, odd-length `pts`, a 6000-point stroke written by hand.
   - Expected: `readSlides` keeps the slide and all its other layers, and logs `console.warn`. Saving that deck again succeeds without the bad layer.
   - Test owner: Task 1.
2. **A `manual` overlay's URL, any layer's `name` and `src.ref` must not reach any client.** That covers `toClientShow` (DM HTTP and Pusher), `playerShowView`, `cover.slide` and the trail fallback.
   - Test owner: Task 2 (`player-view`, `player-view-guarantee`).
3. **Removing an upload overlay (layer or whole slide) and saving.**
   - Expected: the file is queued for removal unless another deck uses it or it is on the currently shown slide.
   - A `content` URL is never removed.
   - A mirrored foreign overlay URL is rewritten in the saved slide.
   - Test owner: Task 2 (`deck-files`, deck-store images, handler).
4. **Budgets reached in the editor.**
   - A 3000-point pen stroke is stored as ≤ 512 points.
   - At 3990 slide points, the next stroke is refused with a toast, never a 400.
   - With 24 layers, the overlay and new-drawing tools are disabled, with a tooltip hint.
   - A deck over 3 MB disables Save with a visible warning.
   - A shown slide whose state is over 8000 bytes publishes a signal only.
   - Test owner: Tasks 1, 2 and 5.
5. **Undo and keys across contexts.**
   - Draw on slide A, select B: Ctrl+Z does nothing on B.
   - Save, then Ctrl+Z: still undoes the last stroke.
   - A 409 adopt clears the stack.
   - With a shape selected, Delete removes the shape and **not the slide**.
   - Typing "p" in the text-tool input does not switch the tool.
   - Test owner: Task 5.

---

## Task 1: Layer types, constants, pure geometry/RDP/budget/ids, schema with lenient read

**Files:**
- Create: `types/show-layers.ts`
- Create: `lib/utils/show/layers/{geometry,simplify,budget,ids,tools}.ts`
- Create: `lib/schemas/show-layers.ts`
- Modify: `types/show.ts`, adding `layers?: SlideLayer[]` to `Slide` (`import type` from `./show-layers`).
- Modify: `lib/constants/show.ts`
- Modify: `lib/schemas/show.ts`: base object split, `layers`, `imageOnly` covers `layers`, lenient `readSlides`. `imageUrlSchema` moves to `show-layers.ts` to avoid a cycle, and `show.ts` imports it.
- Modify: `messages/{uk,en}/show.json`, adding `validation.{duplicateLayerId,layerPoints,layersTooLarge}`.
- Test: `lib/utils/show/layers/__tests__/{geometry,simplify,budget,ids}.test.ts`, `lib/schemas/__tests__/show-layers.test.ts`, `lib/schemas/__tests__/show.test.ts` (extend).

**Interfaces (produced):**
```ts
// types/show-layers.ts — exactly spec §1.2, plus:
export type ShapeKind = DrawShape['kind'];
export type ShowMediaOption = { type: OverlayRefType; id: string; label: string; imageUrl: string };
export type LayerPatch = Partial<{ name: string | null; start: LayerStart; box: Box; appear: Appear; src: OverlaySource;
  zone: Zone; intensity: 1 | 2 | 3; cover: 'dark' | 'fog' }>;            // null/'' name deletes
export type ShapePatch = Partial<{ pts: number[]; box: Box; at: [number, number]; text: string;
  size: InkWidth; color: InkColor; width: InkWidth }>;
```
`INK_COLORS`, `INK_WIDTHS` (`['s','m','l']`), `APPEARS`, `OVERLAY_REF_TYPES`, `INK_WIDTH_FRACTION = { s: .003, m: .006, l: .012 }` and `TEXT_SIZE_FRACTION = { s: .025, m: .04, l: .06 }` go into `lib/constants/show.ts`. The types derive from them with `(typeof X)[number]`.

The constants also get the §1.3 table plus:
- `LAYER_NAME_MAX = 40`
- `LAYER_TEXT_MAX = 80`
- `POLY_POINTS_MAX = 32`
- `INK_SIMPLIFY_EPS = 0.0015`
- `SLIDE_UNDO_LIMIT = 50`
- `SHOW_EVENT_INLINE_MAX = 8000`
- `SHOW_MEDIA_TAKE = 12`

```ts
// geometry.ts
export interface Size { width: number; height: number }
export interface Rect { left: number; top: number; width: number; height: number }
export const round4 = (v: number) => Math.round(v * 1e4) / 1e4;
export function imageRect(box: Size, natural: Size, fit: 'contain' | 'cover', focus?: { x: number; y: number }): Rect | null;
export function toImagePoint(client: { x: number; y: number }, frame: Rect): [number, number]; // clamped 0..1, round4
export function shapeBounds(shape: DrawShape, aspect: number): Box;      // aspect = natural.width / natural.height
export function hitShape(shape: DrawShape, p: [number, number], aspect: number, tol: number): boolean;
export function hitLayer(layers: SlideLayer[], p: [number, number], aspect: number, tol: number):
  { layerId: string; shapeId?: string } | null;                         // top-most first: drawing (5) over image (3)
export function translateShape(shape: DrawShape, dx: number, dy: number): DrawShape; // clamped, round4
export type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'p0' | 'p1';
export function resizeBox(box: Box, handle: Handle, to: [number, number], opts: { square: boolean; aspect: number }): Box;
export function initialOverlayBox(imageAspect: number, overlayAspect: number | null): Box; // w .3, centred, square-in-px when null
export function arrowHead(x1: number, y1: number, x2: number, y2: number, len: number): number[]; // 3 points, flat
// simplify.ts
export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number;
export function simplifyStroke(pts: number[], eps?: number, max?: number): number[];
// budget.ts
export function layerPoints(layers: readonly SlideLayer[]): number;      // strokes pts/2 + line/arrow 2 + poly zones
export const layersBytes = (layers: readonly SlideLayer[]) => JSON.stringify(layers).length;
export interface LayerBudget { layers: number; points: number; bytes: number;
  canAddLayer: boolean; canAddPoints(n: number): boolean; canAddShape(layerId: string): boolean }
export function layerBudget(slide: Slide): LayerBudget;
export const deckBytes = (draft: { slides: Slide[] }) => JSON.stringify(draft.slides).length;
// ids.ts
export const newLayerId: () => string;   // 'l' + 10 base36 chars from crypto.getRandomValues → matches /^[A-Za-z0-9_-]{6,40}$/
export const newShapeId: () => string;   // 's' + 10 chars
export function reidLayers(layers: SlideLayer[] | undefined): SlideLayer[] | undefined; // new ids for layers and shapes
// tools.ts
export type CanvasToolId = 'select' | 'pen' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'text' | 'eraser' | 'overlay';
// P6c appends 'zoneEffect' (KeyZ), 'zoneReveal' (KeyH)
export const CANVAS_TOOL_KEYS: Record<CanvasToolId, string> = { select: 'KeyV', pen: 'KeyP', line: 'KeyL', arrow: 'KeyA',
  rect: 'KeyR', ellipse: 'KeyO', text: 'KeyT', eraser: 'KeyE', overlay: 'KeyI' };
export const toolForCode = (code: string): CanvasToolId | null;
export const hotkeyLabel = (code: string) => code.replace(/^Key/, '');
export const DRAW_TOOLS: ReadonlySet<CanvasToolId>;   // pen line arrow rect ellipse text — show InkStyleBar
// lib/schemas/show-layers.ts
export const imageUrlSchema; export const slideLayerSchema; export const slideLayersSchema;
```

**Non-obvious code:**

```ts
// geometry.ts — object-position semantics: offset = (container - image) * pct
export function imageRect(box: Size, natural: Size, fit: 'contain' | 'cover', focus = { x: 0.5, y: 0.5 }): Rect | null {
    if (!box.width || !box.height || !natural.width || !natural.height) return null;
    const s = (fit === 'cover' ? Math.max : Math.min)(box.width / natural.width, box.height / natural.height);
    const width = natural.width * s;
    const height = natural.height * s;
    const f = fit === 'cover' ? focus : { x: 0.5, y: 0.5 };
    return { left: (box.width - width) * f.x, top: (box.height - height) * f.y, width, height };
}

export const toImagePoint = (c: { x: number; y: number }, f: Rect): [number, number] => [
    round4(clamp((c.x - f.left) / f.width, 0, 1)),
    round4(clamp((c.y - f.top) / f.height, 0, 1)),
];
```
Hit tests measure in width units: scale every y by `1 / aspect` before `segDist`.
- `tol` is in width units; the surface passes `8px / frame.width`.
- A stroke or line hits when the distance to any segment is ≤ `tol + INK_WIDTH_FRACTION[width] / 2`.
- Rect, ellipse and overlay hit inside the box.
- Text hits inside `at` + (`text.length × size × 0.55`, `size × 1.2`).

```ts
// simplify.ts — iterative RDP; escalate eps until the cap fits
function rdp(pts: number[], eps: number): number[] {
    const n = pts.length / 2;
    const keep = new Uint8Array(n);
    keep[0] = keep[n - 1] = 1;
    const stack: [number, number][] = [[0, n - 1]];
    while (stack.length) {
        const [a, b] = stack.pop()!;
        let far = -1;
        let dmax = eps;
        for (let i = a + 1; i < b; i++) {
            const d = segDist(pts[2 * i], pts[2 * i + 1], pts[2 * a], pts[2 * a + 1], pts[2 * b], pts[2 * b + 1]);
            if (d > dmax) { dmax = d; far = i; }
        }
        if (far !== -1) { keep[far] = 1; stack.push([a, far], [far, b]); }
    }
    return pts.filter((_, i) => keep[i >> 1] === 1);
}

export function simplifyStroke(pts: number[], eps = INK_SIMPLIFY_EPS, max = STROKE_POINTS_MAX): number[] {
    if (pts.length <= 4) return pts.map(round4);
    let out = rdp(pts, eps);
    for (let e = eps * 2; out.length / 2 > max; e *= 2) out = rdp(pts, e);
    return out.map(round4);
}
```
`segDist` clamps the projection `t` to `[0,1]`. With a zero-length segment it returns the point distance.

```ts
// show-layers.ts — schema; line/arrow are two literal objects (no enum discriminator)
const unit = z.number().min(0).max(1).transform(round4);
const coord = z.number().min(-0.5).max(1.5).transform(round4);
const span = z.number().min(0.005).max(2).transform(round4);
const box = z.object({ x: coord, y: coord, w: span, h: span });
const pts = (minPts: number, maxPts: number) =>
    z.array(unit).min(minPts * 2).max(maxPts * 2).refine((a) => a.length % 2 === 0, 'show.validation.layerPoints');
// shapes: stroke pts(2, STROKE_POINTS_MAX); line/arrow z.tuple([unit,unit,unit,unit]); rect/ellipse box;
// text { at: z.tuple([unit,unit]), text: z.string().trim().min(1).max(LAYER_TEXT_MAX), size: z.enum(INK_WIDTHS) }
// drawing { shapes: z.array(shape).max(DRAW_SHAPES_MAX) } + refine unique shape ids → 'show.validation.duplicateLayerId'
// image { src: union(upload {url: imageUrlSchema}, content {url, ref:{type: z.enum(OVERLAY_REF_TYPES), id: 1..64}}), box, appear: z.enum(APPEARS) }
export const slideLayersSchema = z.array(slideLayerSchema).max(SLIDE_LAYERS_MAX).superRefine((layers, ctx) => {
    if (new Set(layers.map((l) => l.id)).size !== layers.length)
        ctx.addIssue({ code: 'custom', message: 'show.validation.duplicateLayerId' });
    if (layerPoints(layers) > SLIDE_POINTS_MAX) ctx.addIssue({ code: 'custom', message: 'show.validation.layerPoints' });
    if (layersBytes(layers) > SLIDE_LAYERS_BYTES) ctx.addIssue({ code: 'custom', message: 'show.validation.layersTooLarge' });
});
```

```ts
// show.ts — zod 4 cannot .extend a refined object: keep the raw object and apply the rules twice
const slideObject = z.object({ /* current fields */ });
const withSlideRules = <S extends z.ZodType<Slide>>(s: S) => s.refine(/* existing 5 refines; imageOnly adds s.layers === undefined */);
const slideSchema = withSlideRules(slideObject.extend({ layers: slideLayersSchema.optional() }));
const slideBaseSchema = withSlideRules(slideObject);

function readSlide(raw: unknown): Slide | null {
    if (!isRecord(raw)) return null;
    const { layers, ...rest } = raw;
    const base = slideBaseSchema.safeParse(rest);
    if (!base.success) return null;
    if (!Array.isArray(layers) || !isImageSlide(base.data)) return base.data;
    const kept: SlideLayer[] = [];
    for (const item of layers) {
        const r = slideLayerSchema.safeParse(item);
        if (r.success && slideLayersSchema.safeParse([...kept, r.data]).success) kept.push(r.data);
        else console.warn('show: dropped invalid layer', isRecord(item) ? item.id : undefined);
    }
    return kept.length ? { ...base.data, layers: kept } : base.data;
}
// readSlides: json.flatMap(readSlide) → then the existing slidesSchema deck-level check
```

- [ ] **Step 1: Failing tests**
  - `geometry`:
    - contain 1600×900 in a 1000×1000 box → `{left 0, top 218.75, width 1000, height 562.5}`.
    - cover with focus `{x:0, y:.5}` → `left 0`. Focus `{x:1}` → `left = box.width - width`.
    - Zero sizes → `null`.
    - `toImagePoint` round-trips a point inside, and clamps outside to 0/1.
    - `hitLayer`: a drawing shape is returned over an overlay at the same point. A point 2px off a thin line hits; 20px off does not.
    - `resizeBox` with `square` keeps a square in px (uses `aspect`).
    - `translateShape` clamps.
    - `initialOverlayBox(16/9, null)` is centred and has `w .3`.
  - `simplify`:
    - 100 collinear points → 2 points.
    - A zig-zag keeps its corners.
    - A 3000-point noisy stroke → ≤ 512 points.
    - Output values have ≤ 4 decimals.
  - `budget`: `layerPoints` counts strokes/2 + lines 2; `canAddLayer` is false at 24; `canAddPoints` is false past 4000; `deckBytes` equals the JSON length.
  - `ids`: format regex; `reidLayers` changes every layer and shape id and keeps the content.
  - `show-layers` schema:
    - Each limit is rejected at max+1 (layers 25, shapes 201, stroke 513 points, text 81 chars, name 41, total points 4001, bytes > 48 KB, duplicate layer id, odd `pts`).
    - Numbers are rounded to 4 decimals.
    - A `content` source without `ref` is rejected.
    - The `effect` type is rejected (P6b).
  - `show` schema:
    - `layers` on a text or puzzle slide → `imageOnly`.
    - `readSlides` keeps the slide and drops only the bad layer (fixtures: a P6c `effect` layer, odd `pts`), and `console.warn` is called (`vi.spyOn`).
    - A deck over `DECK_BYTES_MAX` → `deckTooLarge` (existing).
- [ ] **Step 2:** Implement. Run `pnpm test:related lib/schemas/show.ts lib/schemas/show-layers.ts lib/utils/show/layers/*.ts types/show-layers.ts`, then eslint, cycles and tsc.
- [ ] **Step 3:** Commit `feat(show): slide layer model, schema budgets, geometry and stroke simplification (P6b)`.

---

## Task 2: Draft actions, deck files, player visibility, Pusher size guard

**Files:**
- Create: `lib/utils/show/layers/{draft-layers,visibility}.ts`
- Modify: `lib/utils/show/deck-draft.ts`: new actions delegate; `cloneSlide` re-ids layers; `replace`.
- Modify: `lib/utils/show/same-slide.ts`, adding `sameJson(a.layers, b.layers)`.
- Modify: `lib/utils/show/deck-files.ts`: `slideImageUrls` includes upload overlays; new `mapSlideUrls`.
- Modify: `lib/server/show/deck-store.ts`: `persistSlideImages` mirrors every foreign URL from `slideImageUrls`.
- Modify: `lib/server/show/action-service/handlers.ts`: `queueRemoved` compares against `slideImageUrls(remaining)`.
- Modify: `app/api/campaigns/[id]/decks/deck-handlers.ts`: `removeUnusedFiles` keeps `slideImageUrls(show.slide ? [show.slide] : [])`.
- Modify: `lib/utils/show/player-view.ts`: `scrubSlide` → `publicSlideFace`.
- Modify: `lib/server/show/show-store.ts`: size guard in `publishShow`.
- Test:
  - `lib/utils/show/layers/__tests__/{draft-layers,visibility}.test.ts`
  - `lib/utils/show/__tests__/{deck-draft,deck-files,same-slide,player-view}.test.ts`
  - `lib/server/show/__tests__/deck-store-images.test.ts`
  - `lib/server/show/__tests__/show-store-publish.test.ts` (new; mock `pusherServer` the same way as the existing show-store tests)
  - `app/(app)/campaigns/[id]/show/__tests__/player-view-guarantee.test.tsx`
  - `lib/server/show/__tests__/copy-slides.test.ts`

**Interfaces:**
- Consumes: Task 1 types, `newLayerId`, `newShapeId`, `reidLayers`.
- Produces:
```ts
// deck-draft.ts — DeckDraftAction gains:
| { type: 'replace'; slide: Slide }
| { type: 'layerAdd'; slideId: string; layer: SlideLayer }
| { type: 'layerUpdate'; slideId: string; layerId: string; patch: LayerPatch }
| { type: 'layerRemove'; slideId: string; layerId: string }
| { type: 'layerMove'; slideId: string; layerId: string; index: number }   // index within its bucket
| { type: 'shapeAdd'; slideId: string; layerId: string; shape: DrawShape }
| { type: 'shapeUpdate'; slideId: string; layerId: string; shapeId: string; patch: ShapePatch }
| { type: 'shapeRemove'; slideId: string; layerId: string; shapeId: string }
export type LayerAction = Extract<DeckDraftAction, { slideId: string }>;
// draft-layers.ts
export function bucketOf(layer: SlideLayer): number;   // image 3, drawing 5; effect darkness 2 / other 4; reveal 6
export function applyLayerAction(slide: Slide, action: LayerAction): Slide;   // empty layers[] → delete slide.layers
export function moveLayerInBucket(layers: SlideLayer[], id: string, index: number): SlideLayer[];
export function duplicateLayer(layer: SlideLayer): SlideLayer;              // reid + same content
export function withPreview(layers: SlideLayer[], preview: LayerPreview | null): SlideLayer[];
export type LayerPreview =
  | { kind: 'shape'; layerId: string | null; shape: DrawShape }   // being drawn; null = new layer
  | { kind: 'moveShape'; layerId: string; shape: DrawShape }      // replaces shape with same id
  | { kind: 'moveBox'; layerId: string; box: Box }                // overlay move/resize
  | { kind: 'erase'; layerId: string; shapeIds: string[] };
// deck-files.ts
export const slideImageUrls: (slides: Pick<Slide, 'imageUrl' | 'layers'>[]) => string[]; // imageUrl + upload src.url
export function mapSlideUrls(slide: Slide, map: (url: string) => string): Slide;        // imageUrl + upload src.url only
// visibility.ts
export const layerVisible = (l: Pick<SlideLayer, 'id' | 'start'>, flipped: readonly string[] = []) =>
    (l.start === 'auto') !== flipped.includes(l.id);
export function publicSlideFace(slide: Slide, flipped?: readonly string[]): Slide;
```

**Non-obvious code:**
```ts
// draft-layers.ts
export function moveLayerInBucket(layers: SlideLayer[], id: string, index: number): SlideLayer[] {
    const layer = layers.find((l) => l.id === id);
    if (!layer) return layers;
    const b = bucketOf(layer);
    const peers = layers.filter((l) => bucketOf(l) === b);
    const from = peers.indexOf(layer);
    const to = clamp(index, 0, peers.length - 1);
    if (from === to) return layers;
    const reordered = [...peers];
    reordered.splice(from, 1);
    reordered.splice(to, 0, layer);
    let k = 0;
    return layers.map((l) => (bucketOf(l) === b ? reordered[k++] : l));
}

// visibility.ts — P6d passes live.flipped; P6b has none, so only auto layers survive
const publicLayer = (layer: SlideLayer): SlideLayer => {
    const { name: _name, ...rest } = layer;
    return rest.type === 'image' && rest.src.kind === 'content'
        ? { ...rest, src: { kind: 'upload', url: rest.src.url } }   // drop ref; renderer needs only url
        : rest;
};
export function publicSlideFace(slide: Slide, flipped: readonly string[] = []): Slide {
    if (!slide.layers) return slide;
    const { layers, ...rest } = slide;
    const visible = layers.filter((l) => layerVisible(l, flipped)).map(publicLayer);
    return visible.length ? { ...rest, layers: visible } : rest;
}
```
- `scrubSlide(slide)` becomes `publicSlideFace(<without notes/hidden>)`, so `slide`, `cover.slide` and the trail fallback (`publicSlide`) all pass through it.
- `publishShow`: compute `const client = toClientShow(show)`. If `isRestricted(show) || JSON.stringify(client).length > SHOW_EVENT_INLINE_MAX`, send `{campaignId, seq}` only.
- `persistSlideImages`:
  - `foreign` = unique URLs from `slideImageUrls(slides)` that are not in `slideImageUrls(previous)` and not `isHostedOnProjectStorage`.
  - Mirror each URL once. Then `slides.map((s) => mapSlideUrls(s, (u) => mirrored.get(u) ?? u))`.
  - The error `index` is that of the first slide whose `slideImageUrls([s])` contains the URL.
- `rebaseOnSaved` stays image-only: overlay uploads are already project-hosted.

- [ ] **Step 1: Failing tests**
  - `draft-layers`:
    - Every action applies to the right slide and layer, and leaves other slides `===`.
    - `layerRemove` of the last layer deletes `layers`.
    - `layerUpdate {name: ''}` deletes `name`.
    - `moveLayerInBucket` keeps overlays below drawings whatever the index, and clamps.
    - `shapeUpdate` on an unknown id is a no-op (returns the same slide).
    - `withPreview` covers each preview kind, and `layerId: null` appends a temporary drawing layer.
  - `deck-draft`:
    - `duplicate` and `cloneSlide` give new layer and shape ids with equal content.
    - `replace` swaps by id, and is a no-op for an unknown id.
  - `same-slide`: a layer change → `false`; an equal deep clone → `true`.
  - `deck-files`:
    - An upload overlay URL is in `slideImageUrls`; a `content` URL is not.
    - `removedSlideUrls` returns a removed overlay URL.
    - `mapSlideUrls` rewrites only upload sources.
  - `deck-store-images`: a foreign upload-overlay URL is mirrored and rewritten (mock `resolveImageForPersistence` as the existing test does).
  - `player-view` and `player-view-guarantee`:
    - A slide with `auto` image+drawing and a `manual` image with a unique URL `secret-overlay.webp`, a `name: 'Traitor'` and a content `ref`.
    - Serialised `toClientShow`, `playerShowView`, the cover and the trail fallback contain neither `secret-overlay`, nor `Traitor`, nor the manual layer id, nor `"ref"`. The `auto` layers are present.
  - `show-store-publish`: a 9000-byte drawing slide → the trigger payload has no `show`; a small slide → `show` is present.
  - `copy-slides`: copies get new layer ids.
- [ ] **Step 2:** Implement. Run `pnpm test:related` on every modified file, then eslint, cycles and tsc.
- [ ] **Step 3:** Commit `feat(show): layer draft actions, overlay files, public layer filter, Pusher size guard (P6b)`.

> **Batch:** Tasks 1+2 can go to one implementer dispatch, with two commits.

---

## Task 3: Render: frame, drawing SVG, overlays, appear motion

**Files:**
- Create: `components/show/face/layers/{ImageRectFrame,SlideLayers,DrawingSvg,OverlayImage}.tsx`
- Modify: `components/show/face/SlideFace.tsx` (measure, natural size, frame, optional `edit`)
- Modify: `components/show/face/show-stage.css`:
  - `--ink-gold/ember/ivory/shadow/azure` on `.show-stage, .show-ink-scope`.
  - `.show-ink-text` with the same family as `.show-caption-title`.
- Modify: `app/motion.css`, adding `.motion-layer-{fade,slide-left,slide-right,slide-up,zoom}`: 600 ms, `both`, inside the existing reduced-motion guard.
- Test: `components/show/face/layers/__tests__/{DrawingSvg,OverlayImage,SlideLayers}.test.tsx`, `components/show/face/__tests__/SlideFace.test.tsx` (extend)

**Interfaces:**
- Consumes: `imageRect`, `arrowHead`, `withPreview`, `bucketOf`, `INK_WIDTH_FRACTION`, `TEXT_SIZE_FRACTION`.
- Produces:
```ts
export interface SlideFaceEdit {                     // editor only; stage passes nothing
    hidden: ReadonlySet<string>;                    // 👁 preview-off layer ids
    preview: LayerPreview | null;
    surface: ReactNode;                             // LayerEditSurface, rendered inside the frame on top
    onFrame?(rect: Rect | null, natural: Size | null): void;   // the editor needs aspect for hit tests
}
SlideFace({ slide, variant, priority?, caption?, edit?: SlideFaceEdit })
ImageRectFrame({ rect, children }: { rect: Rect; children: ReactNode })   // absolute at rect px, data-image-frame
SlideLayers({ layers, aspect, motion }: { layers: SlideLayer[]; aspect: number; motion: { appear: boolean } })
DrawingSvg({ layers, aspect }: { layers: Extract<SlideLayer, { type: 'drawing' }>[]; aspect: number })
OverlayImage({ layer, appear }: { layer: Extract<SlideLayer, { type: 'image' }>; appear: boolean })
```

**Decisions:**
- **Measuring.** `SlideFace` measures the outer `absolute inset-0 overflow-hidden` div with `useElementSize({ contentBox: true })`. That div is not transformed; the Ken Burns wrapper inside it is.
  - Store `natural` from `Image onLoad` (`naturalWidth/Height`), keyed by `imageUrl`.
  - `rect = imageRect(size, natural, look.fit, look.focus)`. While `rect` is null, render no layers (spec §4).
- **Stack inside the Ken Burns wrapper:** `<Image/>`, then `<ImageRectFrame>` → `<SlideLayers/>` + `edit?.surface`.
  - `SlideLayers` sorts with a stable sort by `bucketOf`.
  - Image layers (bucket 3) are rendered as `OverlayImage`, in array order.
  - All drawing layers are rendered in **one** `DrawingSvg` (bucket 5) above them.
  - `effect`/`reveal` → `null` (P6c).
  - `hidden` and `preview` are applied via `withPreview`, then filtered.
  - The caption stays outside, as now.
- **DrawingSvg:**
  - `viewBox="0 0 1000 {1000/aspect}"`, `className="pointer-events-none absolute inset-0 size-full"`, `preserveAspectRatio="none"`. The frame already has the image's aspect ratio.
  - y coordinates map to `y * 1000 / aspect`.
  - stroke → `<polyline>`; line → `<line>`; arrow → `<line>` + `<polygon points={arrowHead(...)}>`; rect → `<rect>`; ellipse → `<ellipse>`; text → `<text class="show-ink-text">` with `font-size = TEXT_SIZE_FRACTION[size]*1000`.
  - `stroke="var(--ink-{color})"`, `strokeWidth = INK_WIDTH_FRACTION[width]*1000`, round caps and joins, `fill="none"` (text uses `fill`).
  - Each shape has `data-shape-id`.
- **OverlayImage:**
  - An absolute `div` at `left/top/width/height = box*100%`, containing `next/image fill object-contain`.
  - `sizes` = `30vw`. `unoptimized` uses the same rule as the slide image. `alt=""`.
  - Class `motion-layer-${appear}` only when `appear` is true and `layer.appear !== 'none'`.
  - `data-layer-id`.
- **The `appear` flag** = `variant === 'stage' && !reduced`.

- [ ] **Step 1: Failing tests**
  - `DrawingSvg` renders each shape kind with the right element and `var(--ink-*)` stroke. `viewBox` height = 1000/aspect. An arrow has a polygon.
  - `OverlayImage`: box percentages; the `motion-layer-zoom` class only with `appear`; no class for `none`.
  - `SlideLayers`: an image layer that comes later in the array still renders below the drawing SVG (DOM order); `hidden` ids are skipped; the preview shape is rendered; an `effect` layer renders nothing.
  - `SlideFace`:
    - With `next/image` mocked to call `onLoad` with natural 1600×900 and `ResizeObserver` stubbed to 1000×1000, the frame has `top: 218.75px` and contains the layers.
    - Before `onLoad`, no `[data-image-frame]`.
    - Reduced motion → no `motion-layer-*`.
    - A slide without layers renders as before (existing tests stay green).
- [ ] **Step 2:** Implement. Run `pnpm test:related components/show/face/SlideFace.tsx components/show/face/layers/*.tsx` plus the UI ratchets, eslint, cycles and tsc.
- [ ] **Step 3:** Commit `feat(show): render slide layers in an image-rect frame (P6b)`.

---

## Task 4: Core `HudToolTile` and canvas tool icons

**Files:**
- Create: `components/hud/tool/HudToolTile.tsx`, `components/hud/tool/hud-tool.css`
- Create: `components/hud/icons/PaletteSvg.tsx`, which extracts `GroupSvg` from `PaletteGroupIcons.tsx`. Battle icons import it, and their output is unchanged.
- Create: `components/hud/icons/show/{CanvasToolIcons,InkIcons}.tsx` and `components/hud/icons/show/index.ts`
- Modify: `components/hud/index.ts` (export `HudToolTile`)
- Modify: `components/battle/dm/tools/ToolTile.tsx` (delegates; props unchanged)
- Modify: `components/battle/hud/battle-hud.css` (remove the moved rules)
- Modify: `app/(app)/campaigns/[id]/battles/[battleId]/page-client.tsx` (import `hud-tool.css`)
- Modify: `components/hud/icons/battle/palette/PaletteGroupIcons.tsx`
- Test: `components/hud/tool/__tests__/HudToolTile.test.tsx`, `components/hud/icons/show/__tests__/show-icons.test.tsx`. The existing `components/battle/dm/tools/__tests__/tool-tile.test.tsx` and `components/hud/icons/battle/__tests__/palette-icons.test.tsx` must pass unchanged.

**Interfaces (produced):**
```ts
export interface HudToolTileProps {
    label: { name: string; hint: string; hotkey?: string };
    icon: PaletteIcon;                         // ComponentType<GameIconProps>; lucide icons fit too
    onClick(): void;
    state?: { active?: boolean; disabled?: boolean; disabledHint?: string; danger?: boolean };
    compact?: boolean;                         // icon-only (aria-label = name); default false = ToolTile's wide tile
    badge?: number;
    'data-tour'?: string;
}
// icons/show — all `(props: GameIconProps) => JSX`, drawn with PaletteSvg
SelectToolIcon, PenToolIcon, LineToolIcon, ArrowToolIcon, RectToolIcon, EllipseToolIcon, TextToolIcon,
EraserToolIcon, OverlayToolIcon,
InkWidthSIcon, InkWidthMIcon, InkWidthLIcon            // three bars of growing stroke
// P6c adds ZoneEffectToolIcon, ZoneRevealToolIcon in the same file
```

**Decisions:**
- **`HudToolTile` markup.** It is `ToolTile`'s markup moved verbatim: `TooltipProvider delayDuration={280}`; the disabled wrapper `span tabIndex=0`; `TooltipContent` showing `compact ? \`${name} — ${hint}\` : hint` and `<kbd>`.
  - `ToolTile` becomes: `const t = useTranslations('battleDm.tools')`, then `<HudToolTile label={{ name, hint, hotkey }} state={{ active, disabled, disabledHint, danger }} .../>`.
- **`hud-tool.css`** gets, copied verbatim from `battle-hud.css`:
  - `.hud-tool-cell` and its `> svg:first-child`, `:hover` and `.hud-frame-lit` combos;
  - the `.hud-frame-lit` reset (from the shared reset selector) and the `.hud-frame-lit` / `:hover` rules.
  - Remove those rules from `battle-hud.css`, but leave `.hud-frame-lit` in the shared reset selector list of the other frames untouched apart from the moved rule.
- **Icon style.** Each icon is one `PaletteSvg` with a light filled body (`fillOpacity .12–.14`) plus outline, like `DrawGroupIcon`.
  - Pen: a nib. Eraser: a tilted block with a dashed trail. Overlay: a framed picture with a small "+".
  - Select: an arrow cursor. Text: a serif "T". Line, arrow, rect and ellipse: the plain shapes.

- [ ] **Step 1: Failing tests**
  - `HudToolTile`:
    - Compact tile → `getByRole('button', { name })` with empty text content.
    - Focusing it shows `name — hint` and `kbd` = hotkey.
    - `active` → `aria-pressed="true"` and class `hud-frame-lit`.
    - Disabled → `onClick` is not called, and the tooltip shows `disabledHint`.
  - `show-icons`: every export in `icons/show` renders an `svg` with `viewBox 0 0 24 24`, `aria-hidden="true"` and a forwarded `className` (pattern of `palette-icons.test.tsx`), and the export count is 12.
  - The battle `tool-tile.test.tsx` and `palette-icons.test.tsx` stay green.
- [ ] **Step 2:** Implement. Run `pnpm test:related components/hud/tool/HudToolTile.tsx components/battle/dm/tools/ToolTile.tsx components/hud/icons/battle/palette/PaletteGroupIcons.tsx` plus the UI ratchets (`ui-layers` too), eslint, cycles and tsc.
- [ ] **Step 3:** Commit `refactor(hud): core HudToolTile from the battle ToolTile; canvas tool icons (P6b)`.

> **Batch:** Tasks 3+4 are independent and can go to one dispatch, with two commits.

---

## Task 5: Canvas editor: tools, gestures, undo, palette, style bar, text, keys

**Files:**
- Create: `lib/hooks/show/canvas/{useCanvasTools,useSlideUndo,useLayerEditing,layer-gestures}.ts` and export the hooks from the barrel `lib/hooks/show/index.ts`. `layer-gestures.ts` holds pure gesture→action builders, so that the hook stays under ~250 lines.
- Create: `components/show/editor/canvas/{CanvasEditor,CanvasToolPalette,InkStyleBar,LayerEditSurface,SelectionHandles,TextShapeEditor}.tsx`
- Modify:
  - `lib/hooks/show/useDeckEditor.ts`: `epoch` (bumped only in `adopt`); `upload.uploadOverlay`.
  - `components/show/editor/workspace/SlideCanvas.tsx`: optional `edit` (`LayerEditing`); renders `CanvasEditor` when `edit && wide && isImageSlide(slide)`.
  - `components/show/editor/workspace/DeckEditorHeader.tsx`: deck-size warning.
  - `app/(app)/campaigns/[id]/dm/show/[deckId]/page-client.tsx`: `useLayerEditing`, `canSave` checks `deckBytes`.
  - `messages/{uk,en}/showEditor.json`: `tools.*`, `ink.*`, `textTool.*`, `budget.*`.
- Test:
  - `lib/hooks/show/canvas/__tests__/{useSlideUndo,useLayerEditing,layer-gestures,useCanvasTools}.test.ts(x)`
  - `components/show/editor/canvas/__tests__/{CanvasToolPalette,InkStyleBar,CanvasEditor}.test.tsx`
  - `lib/hooks/show/__tests__/useDeckEditor*.test.tsx` (the epoch case)

**Interfaces:**
- Consumes:
  - Tasks 1–2: `toolForCode`, `CANVAS_TOOL_KEYS`, `hotkeyLabel`, `DRAW_TOOLS`, `toImagePoint`, `hitLayer`, `translateShape`, `resizeBox`, `shapeBounds`, `simplifyStroke`, `layerBudget`, `newLayerId`, `newShapeId`, `LayerPreview`, `LayerAction`, `initialOverlayBox`.
  - Task 3: `SlideFaceEdit`. Task 4: `HudToolTile` and the icons.
- Produces (Task 6 uses `actions`, `hidden` and `selection`):
```ts
export interface CanvasTools {
    tool: CanvasToolId; setTool(t: CanvasToolId): void;
    style: { color: InkColor; width: InkWidth }; setStyle(s: Partial<{ color: InkColor; width: InkWidth }>): void;
    selection: { layerId: string; shapeId?: string } | null; select(s: CanvasTools['selection']): void;
}
export function useCanvasTools(slideId: string | null): CanvasTools;          // selection resets on slide change
export interface SlideUndo { run(...actions: DeckDraftAction[]): void; undo(): void; redo(): void; canUndo: boolean; canRedo: boolean }
export function useSlideUndo(editor: { dispatch: Dispatch<DeckDraftAction>; epoch: number }, slide: Slide | null): SlideUndo;
export interface LayerEditing {
    tools: CanvasTools; undo: SlideUndo; budget: LayerBudget | null;
    hidden: ReadonlySet<string>; toggleHidden(layerId: string): void;
    face: SlideFaceEdit;                 // hidden + preview + surface (LayerEditSurface element) + onFrame
    text: { at: [number, number]; shapeId?: string; value: string } | null; commitText(value: string | null): void;
    overlayPicker: { open: boolean; setOpen(o: boolean): void };
    actions: {
        addOverlay(src: OverlaySource, aspect: number | null): void;
        update(layerId: string, patch: LayerPatch): void; remove(layerId: string): void;
        move(layerId: string, index: number): void; duplicate(layerId: string): void;
    };
    onKey(e: React.KeyboardEvent<HTMLElement>): void;
}
export function useLayerEditing(args: {
    editor: { dispatch: Dispatch<DeckDraftAction>; epoch: number }; slide: Slide | null; notify(msg: string): void;
}): LayerEditing;
// useDeckEditor additions
epoch: number; upload.uploadOverlay(file: File): Promise<{ url: string; aspect: number } | null>; // imageSizeOf + upload([file])
CanvasEditor({ slide, edit }: { slide: Slide; edit: LayerEditing })      // palette + frame + style bar + key scope
```

**`useSlideUndo` (the non-obvious part):**
```ts
const stack = useUndoStack<Slide>({ limit: SLIDE_UNDO_LIMIT });
const current = useRef(slide);
useLayoutEffect(() => { current.current = slide; });
useEffect(() => stack.clear(), [slide?.id, editor.epoch]);       // not on save: save bumps revision only
const run = (...actions: DeckDraftAction[]) => {
    if (!current.current || !actions.length) return;
    stack.push(current.current);                                  // one entry per user gesture
    actions.forEach(editor.dispatch);
};
const undo = () => { const s = current.current && stack.undo(current.current); if (s) editor.dispatch({ type: 'replace', slide: s }); };
// redo mirrors undo with stack.redo
```

**Gestures (`useLayerEditing` + `layer-gestures.ts`).**
- `usePointerDrag<HTMLDivElement>({ threshold: 3 })` on `LayerEditSurface`.
- Each point = `toImagePoint({x: e.clientX, y: e.clientY}, surfaceRef.current.getBoundingClientRect())`.
- Transient state lives in refs plus a `preview` state. There is exactly **one `undo.run(...)` per gesture, on `onEnd`**; `cancelled` → no dispatch.

| Tool | onStart / onMove | onEnd |
|---|---|---|
| pen | collect points (skip duplicates), `preview {shape stroke}` | `simplifyStroke` → `budget.canAddPoints(n)`? else `notify(budget.points)`; → `shapeAdd` into the selected drawing layer, or `layerAdd {drawing, start:'auto', shapes:[shape]}` + select it |
| line / arrow | drag start→current; a click without a drag stores a pending start, and the next click commits | `shapeAdd`/`layerAdd` as for pen |
| rect / ellipse | box from start→current; Shift → square in px (`resizeBox` with `square`) | same |
| text | — | set `text = { at, value: '' }` → `TextShapeEditor`; `commitText(v)`: non-empty → add (or `shapeUpdate {text}` when `shapeId`); empty on edit → `shapeRemove`; `null` cancels |
| eraser | `hitLayer` on drawing shapes along the path; `preview {erase}` | `run(...shapeRemove)` for all collected ids |
| select | a `[data-handle]` target → resize; else `hitLayer` → select + move; empty → `select(null)` | `shapeUpdate {pts/box/at}` or `layerUpdate {box}` once |
| overlay | `setTool` opens `overlayPicker` instead of drawing; the tool returns to `select` | — |

- Double-click on a text shape with select → `text = { at, shapeId, value }`.
- `tol` = `8 / frame.width`.
- `aspect` comes from `face.onFrame`.

**Keys (`onKey`).** These are bound on the `CanvasEditor` root (`tabIndex={-1}`, focused on pointer down).
- Ignore when `e.target` is an `input`/`textarea`, or when `chordBlocked(e.nativeEvent)` is true (`lib/hooks/common/shortcut-guard.ts`).
- Ctrl/Cmd+Z → undo; Shift+Ctrl/Cmd+Z → redo. Always `preventDefault`.
- No modifiers and `toolForCode(e.code)` → `setTool`.
- `Escape` → clear the text draft, else select `null`, else tool `select`.
- `Delete`/`Backspace` with a selection → `preventDefault()` + `shapeRemove`/`layerRemove`. The window-level `useDeckEditorKeys` then sees `defaultPrevented` and leaves the slide alone.

**Budget gating.**
- `budget.canAddLayer === false` disables `overlay`, and disables the draw tools when no drawing layer is selected.
- The disabled hint is `showEditor.budget.layers`.

**UI.**
- `CanvasEditor`:
  - Lays out `flex gap-2`: the `CanvasToolPalette` column (`HudToolbar` vertical, `flex-col`, `--hud-cell: 40px`), and the existing frame wrapper.
  - The width calc in `SlideCanvas` subtracts the palette (`calc(... - 3.5rem)`).
  - `InkStyleBar` shows under the palette when `DRAW_TOOLS.has(tool)`.
- `CanvasToolPalette`: one compact `HudToolTile` per `CanvasToolId`, in the order select, pen, line, arrow, rect, ellipse, text, eraser, overlay.
  - `label = { name: te(\`tools.${id}.name\`), hint: te(\`tools.${id}.hint\`), hotkey: hotkeyLabel(CANVAS_TOOL_KEYS[id]) }`.
  - `active` = the current tool.
- `InkStyleBar`:
  - Five colour tiles. The icon is a swatch component (`PaletteSvg` circle `fill="var(--ink-*)"`), wrapped in `.show-ink-scope`.
  - Three width tiles.
  - Each tile has name+hint, and `active` = the current style.
  - No hotkeys.
- `LayerEditSurface`: `div absolute inset-0 touch-none`, with cursor per tool, the pointer handlers, and `SelectionHandles` (an SVG with the `shapeBounds` box and 4 corner handles, or 2 endpoint handles for line/arrow, each with `data-handle`).
- `TextShapeEditor`: an absolute box at `at` with `Input` (autoFocus, `maxLength={LAYER_TEXT_MAX}`). Enter commits, Esc cancels, blur commits.
- `DeckEditorHeader`: when `deckBytes(draft) > DECK_BYTES_MAX`, show `showEditor.budget.deck` (danger text) next to Save. `page-client` adds `&& deckBytes(draft) <= DECK_BYTES_MAX` to `canSave`.
- **Phone or SlideDialog:** no `CanvasEditor` (SlideCanvas checks `wide`). Spec §5: drawing only at ≥ 1024 px.

- [ ] **Step 1: Failing tests**
  - `useSlideUndo`:
    - `run` pushes one snapshot even for 3 actions.
    - `undo` dispatches `replace` with the previous slide, and `redo` restores it.
    - Changing `slide.id` clears it (`canUndo` false).
    - Bumping `epoch` clears it; a changed `revision` alone does not, because the hook does not see revision.
  - `useLayerEditing` (renderHook with a fake surface `getBoundingClientRect` = 0,0,1000,500, aspect 2):
    - A pen down + 20 moves + up → `dispatch` is called **once** (a `layerAdd` with one stroke shape), and the new layer is selected.
    - A second stroke → one `shapeAdd` into that layer.
    - A select-drag of an overlay → one `layerUpdate {box}`.
    - `pointercancel` → no dispatch.
    - With `budget.points` 3990, a 20-point stroke → no dispatch, and `notify` is called.
  - `onKey`:
    - `KeyP` → pen.
    - `KeyP` with the target an `<input>` → unchanged.
    - `Delete` with a selected shape → `shapeRemove`, and the event is `defaultPrevented`.
    - Ctrl+Z → `replace`.
  - `layer-gestures`: line by two clicks; Shift-rect is a px square; eraser across two shapes → two `shapeRemove` actions in one `run`.
  - `CanvasToolPalette`: **for each of the 9 tools**, a button with `aria-label` = the tool's name renders an `svg`. Focusing it shows `name — hint` and the `kbd` text = the hotkey letter. The active tool has `aria-pressed="true"`.
  - `InkStyleBar`: each colour and width tile has an aria-label, a tooltip name+hint and an svg; a click calls `setStyle`.
  - `CanvasEditor`: Delete while a shape is selected does not call the page's slide remove (render with `useDeckEditorKeys` wired to a spy).
  - `useDeckEditor`: `epoch` increments on a conflict adopt and not on a successful save.
- [ ] **Step 2:** Implement. Run `pnpm test:related lib/hooks/show/canvas/*.ts components/show/editor/canvas/*.tsx components/show/editor/workspace/SlideCanvas.tsx lib/hooks/show/useDeckEditor.ts 'app/(app)/campaigns/[id]/dm/show/[deckId]/page-client.tsx'` plus the UI ratchets, eslint, cycles and tsc.
- [ ] **Step 3:** Commit `feat(show-editor): canvas tools, drawing, selection, undo (P6b)`.

> **No batch:** Task 5 is the largest. Give it a dedicated dispatch.

---

## Task 6: Layers tab, overlay picker, campaign media search

**Files:**
- Create: `lib/server/show/media-search.ts`
- Create: `app/api/campaigns/[id]/show/media/{route,media-handler}.ts`
- Create: `lib/hooks/show/canvas/useShowMediaSearch.ts` (exported from the barrel; the spec put it in `lib/hooks/show/`, the subfolder keeps that folder from growing)
- Create: `components/show/editor/inspector/{LayerList,LayerRow,LayerProps}.tsx`
- Create: `components/show/editor/overlay/OverlayPickerDialog.tsx`
- Modify:
  - `lib/api/show.ts`: `searchShowMedia`.
  - `lib/hooks/show/keys.ts`: `media: (campaignId, q) => ['show-media', campaignId, q] as const`.
  - `components/show/editor/workspace/SlideInspector.tsx`: `HudTabs` "Slide | Layers (n)", with Layers only for image slides; `actions.layers?: LayerEditing`.
  - `components/show/editor/SlideDialog.tsx`: passes `layers` through.
  - `page-client.tsx`: passes `layerEdit` to the inspector, dialog and `OverlayPickerDialog`.
  - `messages/{uk,en}/showEditor.json`: `layers.*`, `overlay.*`.
- Test:
  - `lib/server/show/__tests__/media-search.test.ts`
  - `app/api/campaigns/[id]/show/media/__tests__/media-handler.test.ts`
  - `lib/hooks/show/canvas/__tests__/useShowMediaSearch.test.tsx`
  - `components/show/editor/inspector/__tests__/{LayerList,LayerRow}.test.tsx`
  - `components/show/editor/overlay/__tests__/OverlayPickerDialog.test.tsx`
  - `components/show/editor/workspace/__tests__/SlideInspector.test.tsx` (tabs)

**Interfaces:**
- Consumes: `LayerEditing` (Task 5), `bucketOf`, `layerVisible`, `HudToolTile`, `useDeckEditor().upload.uploadOverlay`, `ShowMediaOption`.
- Produces:
```ts
// lib/server/show/media-search.ts
export async function searchShowMedia(campaignId: string, q: string): Promise<ShowMediaOption[]>;
export async function lookupShowMedia(campaignId: string, ref: { type: OverlayRefType; id: string }): Promise<ShowMediaOption | null>;
// GET /api/campaigns/[id]/show/media?q=…  |  ?ref=<type>:<id>   (requireDM; q trimmed, ≤ 60 chars) → ShowMediaOption[]
// lib/api/show.ts
export const searchShowMedia = (campaignId: string, params: { q: string } | { ref: string }) => campaignGet<ShowMediaOption[]>(…);
// hook
export function useShowMediaSearch(campaignId: string, q: string, enabled: boolean):
  { options: ShowMediaOption[]; loading: boolean; lookup(ref: { type: OverlayRefType; id: string }): Promise<ShowMediaOption | null> };
OverlayPickerDialog({ campaignId, open, onOpenChange, onPick }: {
  campaignId: string; open: boolean; onOpenChange(o: boolean): void;
  onPick: { upload(file: File): Promise<void>; content(o: ShowMediaOption): void } })
LayerList({ slide, edit }: { slide: Slide; edit: LayerEditing })
```

**Decisions:**
- **`searchShowMedia`** follows `searchScenarioMentions`.
  - Run four `findMany` calls in parallel with `where: { campaignId, name: q ? { contains: q, mode: 'insensitive' } : undefined, <img>: { not: null }, NOT: { <img>: '' } }`. Use `take: SHOW_MEDIA_TAKE` and `orderBy name asc`.
  - Characters add `ACTIVE_CHARACTER`.
  - Field map: `character.avatar`, `unit.avatar`, `artifact.icon`, `acquaintance.avatarUrl` → `imageUrl`. Then filter `imageUrl.trim() !== ''`.
  - `lookupShowMedia` = `findFirst({ where: { id, campaignId } })` on the matching model.
- **The handler** is a copy of `mentions-handler.ts`. It parses `ref` with `/^(character|unit|artifact|acquaintance):([\w-]{1,64})$/`; a bad ref → 400 `API_ERRORS.INVALID_QUERY`.
- **The hook:** `useQuery({ queryKey: showKeys.media(campaignId, debounced), queryFn, enabled, staleTime: 60_000 })` with `useDebouncedValue(q, SEARCH_DEBOUNCE_MS)`. `lookup` = `queryClient.fetchQuery` with key `showKeys.media(campaignId, 'ref:'+type+':'+id)`.
- **`OverlayPickerDialog`:** `ResponsiveDialog hud` with `HudTabs` "Upload | Campaign".
  - Upload: `FileButton accept={SLIDE_FILE_ACCEPT}` → `onPick.upload(file)` (the busy state disables the button).
  - Campaign: `SearchInput`, then a grid of `HudButton` cells with `OptimizedImage` 64×64 and a label. Empty → `EmptyState`.
  - In page-client:
    - `upload` → `uploadOverlay(file)`, then `edit.actions.addOverlay({ kind: 'upload', url }, aspect)`.
    - `content` → `addOverlay({ kind: 'content', url: o.imageUrl, ref: { type: o.type, id: o.id } }, null)`.
    - Both close the dialog.
    - `addOverlay` creates `{ id: newLayerId(), type: 'image', start: 'auto', appear: 'fade', box: initialOverlayBox(aspect, overlayAspect) }`, selects it and sets the tool to `select`.
- **`LayerList`:**
  - Groups rows by bucket, topmost first: drawings, then overlays. Each group has a small `hud-label` header.
  - Empty → `showEditor.layers.empty`.
  - On a phone (`variant: 'dialog'`) it shows a one-line hint `layers.phoneHint` ("Drawing is available on a wide screen").
- **`LayerRow`:**
  - Type icon (`PenToolIcon`/`OverlayToolIcon`).
  - Name button: clicking it selects the layer (`edit.tools.select`); double-click or F2 opens an inline `Input` (commit on Enter/blur → `update(id, { name })`).
  - Tiles (compact `HudToolTile`, each with name+hint):
    - start toggle (`Play`/`Hand` + `layers.start.{auto,manual}`);
    - preview eye (`Eye`/`EyeOff` → `toggleHidden`; editor-only, not saved);
    - up and down (`ChevronUp`/`ChevronDown`, disabled at the ends of the bucket);
    - `ActionsMenu` ⋯ with duplicate and remove.
  - The selected row gets `hud-accent` text. ArrowUp/ArrowDown with Alt on a focused row → move.
- **`LayerProps`** (under the list, for the selected layer):
  - Image: `appear` as a `SelectField` (6 options). For a content source, a "Refresh from source" tile (`RefreshCw`): `lookup(ref)` → `update(id, { src: { ...src, url: fresh.imageUrl } })`, or `notify(layers.refreshFailed)` when null.
  - Drawing: the shape count (`layers.shapeCount`).
- **Display name:** `name ?? te('layers.defaultName.<type>', { n })`, where `n` is the 1-based index among layers of that type.

- [ ] **Step 1: Failing tests**
  - `media-search` (prisma mocked):
    - Every `where` has `campaignId` and the image filter, and characters use `ACTIVE_CHARACTER`.
    - Rows map to the right `imageUrl` field, and a blank `'  '` URL is filtered out.
    - `take` is 12.
    - `lookupShowMedia` for another campaign → null (the `where` includes `campaignId`).
  - `media-handler`: a player → 403 (`requireDM`); a bad `ref` → 400; `q` is trimmed and sliced to 60.
  - `useShowMediaSearch`: debounces (fake timers) and the key factory is used.
  - `LayerList`:
    - Drawings are listed above overlays whatever the array order.
    - The default names are "Малюнок 1" / "Накладка 1" (real uk intl).
    - Up on the top row of a bucket is disabled.
    - The start toggle calls `update(id, { start: 'manual' })`.
    - The eye calls `toggleHidden`.
    - Rename commits on Enter.
    - **Every row action renders an icon tile with an aria-label and a tooltip name.**
  - `OverlayPickerDialog`: picking a campaign result calls `onPick.content`; the upload path calls `onPick.upload`.
  - `SlideInspector`: an image slide shows both tabs, with the count in the label; a text slide shows no Layers tab.
- [ ] **Step 2:** Implement. Run `pnpm test:related` on the new and modified files, plus the UI ratchets, `lib/__tests__/route-auth-ratchet.test.ts`, eslint, cycles and tsc.
- [ ] **Step 3:** Commit `feat(show-editor): layers tab, overlay picker, campaign media search (P6b)`.

---

## Task 7: Move the weather sims to `components/fx/weather`, then the docs

**Files:**
- `git mv` from `components/battle/map/weather/` to `components/fx/weather/`: `{crypt,drift,embers,fog,index,rain,snow,storm,types,use-weather-canvas}.ts` and `__tests__/effects.test.ts`.
- Keep `components/battle/map/weather/WeatherLayer.tsx`, changing its imports to `@/components/fx/weather` (index) and `@/components/fx/weather/use-weather-canvas`.
- Modify: `components/battle/map/__tests__/WeatherLayer.test.tsx` (only if it imports the moved files).
- Modify: `ratchets/clamp-inline-exempt.json` (path `components/fx/weather/types.ts`).
- Modify: `docs/architecture/show.md`, `docs/architecture/ui-layers.md` (an fx row example `weather/*`), `docs/STATUS.md`.

**Decisions:**
- **No logic edits.** The diff must be renames plus import paths. Check with `git diff -M --stat`: similarity ≥ 95%.
- The `fx` zone may import `@/types/battle-grid` (`WeatherKind`): only components are restricted. P6c adds a neutral `ParticleKind` when show starts consuming the sims.
- **Clamp ratchet.** Rename the entry; the count is unchanged.
  - Run `pnpm test:run lib/__tests__/clamp-inline-baseline.test.ts lib/__tests__/ratchet-growth.test.ts lib/__tests__/ratchet-vs-main.test.ts`.
  - If vs-main reports a "new" file, regenerate with the ratchet's `--write --allow-growth "file move: battle/map/weather -> fx/weather"`.
- **`show.md`.** Add a new "Шари слайда (P6b)" paragraph, in Ukrainian, to match the file. It covers:
  - the layer model and normalised coordinates;
  - the budgets and the lenient read;
  - `publicSlideFace` (only `auto` until P6d; `name`/`ref` stripped);
  - the 8000-byte Pusher guard;
  - the editor (palette ≥ 1024 px, undo epochs, icon tiles via `HudToolTile`);
  - overlay files covered by `slideImageUrls`;
  - the `show/media` route.
- **`STATUS.md`:** mark P6b done and P6c next.

- [ ] **Step 1:** `git mv` the files and fix the imports.
- [ ] **Step 2:** Run `pnpm test:run components/fx/weather components/battle/map/__tests__/WeatherLayer.test.tsx`, then the ratchets above, `ui-layers.test.ts`, cycles and tsc.
- [ ] **Step 3:** Update the docs.
- [ ] **Step 4:** Commit `refactor(fx): move weather sims to components/fx/weather (battle unchanged); docs (P6b)`.
- [ ] **Step 5 (controller, once):**
  - Full `pnpm test:run` (battle is touched). Check first that no other heavy job is running: `ps -Ao pid,pcpu,command -r | grep -E "eslint|vitest|next"`.
  - Then `pnpm lint:dirs --changed main`.

---

## Live check (subagent, Sonnet; `next build && next start`, DM + player windows)

Run each step at 1280, 1920 and 390 px, with the `tavern` and `parchment` palettes, in uk and en.

1. **Drawing.** Open a deck and select an image slide.
   - Use each tool via its icon and via its hotkey (V/P/L/A/R/O/T/E/I).
   - Hover every tile: the tooltip shows `name — hint` and the hotkey.
   - Draw a pen stroke, a line, an arrow, a Shift-square and a text.
   - Switch `fit` to cover and move the focus, then turn Ken Burns on: the drawings stay pinned to the picture.
2. **Overlays.**
   - Upload a transparent PNG (Chrome).
   - Add a campaign portrait via search.
   - Move and resize it with the handles. Set appear to "zoom".
   - "Refresh from source" after changing that character's avatar.
3. **Layers tab.**
   - Rename a layer and reorder within its bucket: an overlay never goes above a drawing.
   - Use the preview eye, duplicate, remove.
   - Set start = manual on the portrait.
4. **Undo.**
   - Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z across 5 gestures.
   - Switch slides: no cross-slide undo.
   - After Ctrl+S, undo still works.
   - With a shape selected, Delete removes the shape, not the slide.
5. **Save and show.**
   - Save, reload: everything persists.
   - Start the show from this slide: the player sees the drawings and the auto overlay appearing with zoom.
   - DevTools → Network on the player: the `/show` response and the Pusher frame contain no manual-portrait URL, no layer names and no `ref`.
6. **409.**
   - Edit the same deck in two tabs and save in A, then in B: the conflict dialog appears.
   - "Discard": B shows A's layers and the undo stack is empty.
   - "Overwrite": B's layers win.
7. **Budgets.**
   - Scribble until the points warning toast appears; there is no 400.
   - Remove an overlay layer and save: the storage object disappears (Supabase bucket listing), unless it is used in another deck.
8. **390 px.**
   - SlideDialog shows the "Slide | Layers" tabs and the list (toggle, eye, delete) with no palette.
   - The phone hint is visible. No horizontal scroll.
9. **Battle regression.**
   - Open a battle with weather rain, snow and storm: the particles look as before.
   - The DM palette tiles look and work as before (`hud-frame-lit` on the active one, tooltips, hotkeys).
10. **Reduced motion** (OS setting): overlays appear instantly, and there is no Ken Burns.
