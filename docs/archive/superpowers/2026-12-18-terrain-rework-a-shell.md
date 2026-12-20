# Terrain rework A — каркас редактора: план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** зробити спільний каркас `TerrainEditor` придатним до роботи: суцільний фон, ізоляція від клавіш і демонтажу сторінкою, pan/zoom, коло пензля, hover для інструментів, справжнє превʼю генератора, «Нова карта».

**Architecture:** чиста математика вікна в `lib/utils/terrain/viewport.ts`; стан вікна й жести — хук `lib/hooks/terrain/useTerrainViewport.ts`; полотно, курсор, оверлей і плитки зуму — новий компонент `components/terrain/editor/TerrainCanvas.tsx`; завантаження текстур/штампів/дахів винесено з редактора в `lib/utils/canvas/terrain/assets.ts` (його ж бере превʼю генератора). Хост редактора світу/локації — провайдер на рівні сторінки світу.

**Tech Stack:** Next.js 16, React 19, TS strict, WebGL2 (наявний `createTerrainRenderer`), Vitest (happy-dom для компонентів), next-intl.

**Spec:** `docs/archive/superpowers/2026-12-18-terrain-rework-design.md` (частина A), аудит `docs/archive/superpowers/2026-12-18-terrain-rework-audit.md`.

## Global Constraints

- Панелі, тулбари, оверлеї редактора — лише суцільні фони (`bg-hud-page`, `bg-hud-panel`/`ds-panel`, `bg-hud-inset`); жодних `bg-*/NN`, `backdrop-*`, `bg-transparent` на поверхнях.
- UI — HUD-кіт/DS (`HudToolTile`, `HudButton`, `Button`, `useConfirm`); радіуси, шкала тексту й кольори — за `.claude/rules/components.md`.
- Тексти — ключі в обох `messages/{uk,en}/terrain.json` (і `world.json` для A6); кирилиця в коді заборонена; нові коментарі лише англійською й лише «чому».
- Файли ≤ 500 рядків (`lib/__tests__/file-size.test.ts`); імпорти через `@/…`; компоненти не імпортують `@/lib/api/*`.
- Тести — по одному процесу: `pnpm test:related <files>`; повний прогін лише в кінці плану. Лінт: `pnpm exec eslint --fix <files>`.
- Кожне завдання з видимою зміною закривається браузерною перевіркою контролера (Sonnet-сабагент, `next start` на :3000 зі свіжим `NODE_OPTIONS=--max-old-space-size=8192 pnpm build:local`; скріни в `/Users/silentfox/Work/terrain-src/audit-2026-12-18/steps/A<N>-*.png`). Виконавці білд/сервер не запускають.
- Нічого не пушити; комміти в `feat/terrain-painter`.

## Review Focus

1. Клавіша під час набору в полі редактора (назва, seed, пошук у Select-порталі) — символ вводиться, редактор і сторінка не реагують на нього як на хоткей → тест у Task 5.
2. Зум/панорама під час незавершеного мазка (колесо або пробіл посеред штриха) — мазок завершується коректно, не малює «стрибок» між точками → тест у Task 3 (pan не починається, поки є активний штрих; колесо не перериває штрих).
3. Зміна розміру вікна браузера — полотно перебудовує backing-розмір, вигляд лишається вписаним, координати пензля не зсуваються → тест у Task 1 (`fitViewport` для нового розміру) і перевірка в Task 3.
4. Скасування з незбереженими змінями й закриття редактора після збереження — підтвердження лише в першому випадку; після save+bake редактор закривається без діалогу → тест у Task 5.
5. Оверлей режиму (бій: сітка, стіни) при зумі 300 % і панорамі — збігається з полотном піксель-у-піксель → тест у Task 3 (стиль трансформації оверлею) і перевірка в браузері.

---

### Task 1: Математика вікна

**Files:**
- Create: `lib/utils/terrain/viewport.ts`
- Test: `lib/utils/terrain/__tests__/viewport.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // zoom = backing px per scene unit — the same unit as TerrainView.zoom used by renderer.draw
  export interface Viewport { x: number; y: number; zoom: number }
  export interface Size { w: number; h: number }
  export interface ZoomLimits { min: number; max: number }
  export function fitViewport(scene: Size, canvas: Size, pad?: number): Viewport;       // pad default 0.96, centred
  export function zoomLimits(fit: Viewport, dpr: number): ZoomLimits;                   // min = min(fit.zoom, dpr) * 0.5, max = 4 * dpr
  export function zoomAt(v: Viewport, anchor: { x: number; y: number }, factor: number, limits: ZoomLimits): Viewport; // anchor in backing px; scene point under anchor stays put
  export function panBy(v: Viewport, dx: number, dy: number): Viewport;                 // dx, dy in backing px
  export function clampViewport(v: Viewport, scene: Size, canvas: Size): Viewport;      // scene centre stays inside canvas
  export function toScene(v: Viewport, p: { x: number; y: number }): { x: number; y: number };
  export function toBacking(v: Viewport, p: { x: number; y: number }): { x: number; y: number };
  ```

- [ ] **Step 1: Write failing tests** — cases:
  - `fitViewport({w:2000,h:1000},{w:1000,h:1000})` → `zoom = 0.48`, scene centred: `toBacking(v,{x:1000,y:500})` ≈ `{x:500,y:500}`.
  - `fitViewport` for a tall scene fits by height.
  - `zoomAt` with factor 2 around anchor `{x:300,y:200}`: `toScene` of the anchor before == after (±1e-9); zoom doubles.
  - `zoomAt` clamps to `limits.max` / `limits.min`.
  - `panBy(v, 10, -5)` → `toScene(v', {x:10,y:-5})` == `toScene(v, {x:0,y:0})`.
  - `clampViewport` pulls a viewport whose scene centre is 5000 px off-canvas back so the centre is on the canvas edge.
  - `toScene(toBacking(p)) == p`.
- [ ] **Step 2:** `pnpm test:run lib/utils/terrain/__tests__/viewport.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement**

  ```ts
  export function fitViewport(scene: Size, canvas: Size, pad = 0.96): Viewport {
      const zoom = Math.min(canvas.w / scene.w, canvas.h / scene.h) * pad;
      return { zoom, x: scene.w / 2 - canvas.w / 2 / zoom, y: scene.h / 2 - canvas.h / 2 / zoom };
  }
  export const toScene = (v: Viewport, p: { x: number; y: number }) => ({ x: v.x + p.x / v.zoom, y: v.y + p.y / v.zoom });
  export const toBacking = (v: Viewport, p: { x: number; y: number }) => ({ x: (p.x - v.x) * v.zoom, y: (p.y - v.y) * v.zoom });
  export function zoomAt(v: Viewport, anchor: { x: number; y: number }, factor: number, limits: ZoomLimits): Viewport {
      const zoom = clamp(v.zoom * factor, limits.min, limits.max);
      const s = toScene(v, anchor);
      return { zoom, x: s.x - anchor.x / zoom, y: s.y - anchor.y / zoom };
  }
  ```
  `clamp` from `@/lib/utils/common/clamp`. `clampViewport`: compute the backing position of the scene centre and clamp it to `[0, canvas.w] × [0, canvas.h]`.
- [ ] **Step 4:** run the test → PASS.
- [ ] **Step 5:** `git commit -m "feat(terrain): viewport math for editor pan/zoom"`

### Task 2: Винести завантаження асетів і полотно з `TerrainEditor` (рефактор без зміни поведінки)

**Files:**
- Create: `lib/utils/canvas/terrain/assets.ts`, `components/terrain/editor/TerrainCanvas.tsx`
- Modify: `components/terrain/editor/TerrainEditor.tsx` (asset effect at ~lines 148–220 and the canvas block at ~lines 433–466 move out)
- Test: `lib/utils/canvas/terrain/__tests__/assets.test.ts`; existing `components/terrain/editor/__tests__/TerrainEditor.test.tsx` must stay green unchanged

**Interfaces:**
- Produces:
  ```ts
  // assets.ts
  export interface TerrainAssetCache { textures: Set<string>; stamps: Map<string, TexImageSource>; roofs: Map<string, TexImageSource>; loader: RetryingLoader<TexImageSource> }
  export function createTerrainAssetCache(): TerrainAssetCache;
  /** Uploads missing textures, stamps and roofs for `scene` into `renderer`; returns false when cancelled midway. */
  export function loadTerrainAssets(renderer: TerrainRenderer, scene: TerrainScene, cache: TerrainAssetCache, cancelled: () => boolean): Promise<boolean>;
  // TerrainCanvas.tsx — renders the workspace: <canvas>, mode overlay, children slot for cursor/zoom tiles (filled in Tasks 3–4)
  export function TerrainCanvas(props: { canvasRef: RefObject<HTMLCanvasElement | null>; size: Size; pointer: CanvasPointer; overlay?: ReactNode }): JSX.Element;
  export interface CanvasPointer { down(p: TerrainPoint): void; move(p: TerrainPoint): void; up(p: TerrainPoint): void }
  ```
  `RetryingLoader` is the return type of `createRetryingLoader` (`@/lib/utils/common/retrying-loader`; export the type there if it is not exported).
- Logic of the moved effect is unchanged (textures per `getMaterial(id).look[style].texture`, stamps via `stampImage`, roofs via `loadRoofImages`, then `setScene`, `setStamps`, `setBuildings(buildingInstances(...))`).

- [ ] **Step 1:** test for `loadTerrainAssets` with a stub renderer and a stub loader: second call for the same scene uploads no textures again; `cancelled()` returning true after textures stops before `setStamps`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** move the code; `TerrainEditor` calls `loadTerrainAssets` inside its effect and renders `<TerrainCanvas …/>`; remove `uploadedTextures`/`stampImages`/`roofImages` refs from the editor.
- [ ] **Step 4:** `pnpm test:related components/terrain/editor/TerrainEditor.tsx lib/utils/canvas/terrain/assets.ts` → PASS; `wc -l components/terrain/editor/TerrainEditor.tsx` < 430.
- [ ] **Step 5:** commit `refactor(terrain): extract asset loading and canvas from TerrainEditor`.
- **Browser check (controller):** world editor opens and renders as before (pair with `11-prod-world-color.jpg`).

### Task 3: Суцільний фон, pan/zoom, оверлей у вікні

**Files:**
- Create: `lib/hooks/terrain/useTerrainViewport.ts`, `components/terrain/editor/ZoomControls.tsx`
- Modify: `components/terrain/editor/TerrainEditor.tsx` (`bg-hud-bg` → `bg-hud-page`; header/asides `bg-hud-panel`; `redraw` draws with the viewport), `components/terrain/editor/TerrainCanvas.tsx`, `lib/hooks/terrain/index.ts`, `messages/{uk,en}/terrain.json` (`editor.zoom.{in,out,fit,actual}`)
- Test: `lib/hooks/terrain/__tests__/useTerrainViewport.test.tsx`, extend `components/terrain/editor/__tests__/TerrainEditor.test.tsx`

**Interfaces:**
- Consumes: Task 1 (`Viewport`, `fitViewport`, `zoomAt`, `panBy`, `clampViewport`, `toScene`, `zoomLimits`), Task 2 (`TerrainCanvas`).
- Produces:
  ```ts
  export function useTerrainViewport(args: { canvasRef: RefObject<HTMLCanvasElement | null>; scene: Size; onChange(v: Viewport): void }): {
      view: Viewport;
      cssScale: number;                              // CSS px per scene unit = view.zoom / dpr
      fit(): void; actual(): void; zoomBy(factor: number): void;
      toScenePoint(e: { clientX: number; clientY: number }): TerrainPoint;
      gestures: { onWheel(e: WheelEvent): void; panStart(e: PointerEvent): boolean; panMove(e: PointerEvent): boolean; panEnd(e: PointerEvent): boolean };
      spaceHeld: boolean;
  };
  ```

Decisions:
- Canvas CSS fills the workspace (`absolute inset-0`); a `ResizeObserver` sets backing size = CSS × `devicePixelRatio`, long side capped at 3072; on resize keep the current scene centre and zoom-relative fit (`fitViewport` when the user has not zoomed yet).
- Wheel: `zoomAt(view, anchor, 2 ** (-deltaY / 500), limits)`, `preventDefault` (listener registered with `{ passive: false }`). `0` → fit, `1` → 100 % (`zoom = dpr`).
- Pan: middle button, or left button while Space is held; pan never starts while a stroke is active (`panStart` returns false), and Space during a stroke is ignored until `up`.
- `redraw` uses `renderer.draw(view)` instead of `zoom = canvas.width / scene.w`.
- Mode overlay (`mount.overlay`) is wrapped in a box of `scene.w × scene.h` CSS px with `transform: translate(${-view.x*cssScale}px, ${-view.y*cssScale}px) scale(${cssScale})`, `transform-origin: 0 0` — scene-unit SVG keeps lining up.
- `ZoomControls`: `HudToolTile`s `+`, `−`, «вписати», label `NN %` (`Math.round(view.zoom / dpr * 100)`), bottom-right of the workspace on a `bg-hud-panel` plate with `rounded-xl`.
- Workspace background `bg-hud-inset`; area outside the scene stays that colour (shader already returns transparent outside UV).

- [ ] **Step 1:** hook tests (happy-dom, stub canvas with `getBoundingClientRect` 1000×500, `devicePixelRatio = 2`): initial view = `fitViewport`; wheel `deltaY=-500` doubles zoom around the pointer; `panStart` with `button: 1` returns true and `panMove` shifts `x`; `panStart` returns false while `strokeActive` is set; key `0` restores fit, `1` sets zoom = 2.
- [ ] **Step 2:** editor test: the overlay root has class `bg-hud-page` and no class matching `/bg-hud-bg|\/\d+|backdrop-/`; `stubRenderer.draw` receives the fit viewport; clicking «+» increases the label.
- [ ] **Step 3:** run → FAIL.
- [ ] **Step 4:** implement; `toScenePoint` replaces the old `pointAt`.
- [ ] **Step 5:** run related tests → PASS; commit `feat(terrain): solid editor surface and pan/zoom`.
- **Browser check:** world editor at fit / 300 % / panned; page not visible through the editor; battle editor grid overlay aligned at 300 %.

### Task 4: Коло пензля й hover для інструментів

**Files:**
- Create: `components/terrain/editor/BrushCursor.tsx`
- Modify: `lib/hooks/terrain/useTerrainEditor.ts` (`TerrainToolDef.onHover?`, `pointer.hover`), `components/terrain/editor/TerrainCanvas.tsx`
- Test: `lib/hooks/terrain/__tests__/useTerrainEditor.test.tsx`, `components/terrain/editor/__tests__/TerrainEditor.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  // useTerrainEditor.ts
  export interface TerrainToolDef { /* existing fields */ onHover?: (point: TerrainPoint | null, api: TerrainEditorApi) => void }
  // returned pointer gains: hover(p: TerrainPoint | null): void   — null on pointerleave
  ```
- Decision: hover is a separate callback, **not** a new `TerrainPointerPhase` — `FxTool` dabs on every phase except `up` and the wall tool keys off `phase === 'up'`, so a new phase would paint on hover.

- [ ] **Step 1:** tests: `pointer.hover(p)` with an extra tool active calls its `onHover(p, api)` and never `onPointer`; with a core tool it is a no-op for masks (mask tiles unchanged); `hover(null)` forwards null.
- [ ] **Step 2:** editor test: moving the pointer without buttons over the canvas shows `[data-brush-cursor]` with width = `brush.size * cssScale` px for `material`/`eraser`/`stamp`; hidden for extra tools; hidden on `pointerleave`; canvas has `cursor-none` while the circle is shown.
- [ ] **Step 3:** run → FAIL; implement (`BrushCursor` = absolutely positioned circle, 1 px `border-hud-text` + 1 px dark outline via `box-shadow`, dashed for `eraser`); `onPointerMove` calls `pointer.move` when `e.buttons` else `pointer.hover`.
- [ ] **Step 4:** run → PASS; commit `feat(terrain): brush cursor and hover callback for tools`.
- **Browser check:** circle size matches the painted dab at 100 % and 300 % (pair screenshot of a dab with the cursor over it).

### Task 5: Ізоляція клавіш, фокус, підтвердження скасування

**Files:**
- Create: `lib/hooks/terrain/useEditorKeys.ts`
- Modify: `components/terrain/editor/TerrainEditor.tsx` (move the keydown effect into the hook; overlay `tabIndex={-1}`, focus on mount, restore on unmount; Cancel → confirm), `messages/{uk,en}/terrain.json` (`editor.discard.{title,body,confirm}`)
- Test: `lib/hooks/terrain/__tests__/useEditorKeys.test.tsx`, `components/terrain/editor/__tests__/TerrainEditor.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export function useEditorKeys(args: {
      rootRef: RefObject<HTMLElement | null>;
      handle(e: KeyboardEvent): boolean; // editor hotkeys (undo/redo, tools, [ ] , 0/1 zoom); true = consumed
  }): void;
  ```
- Decisions:
  - One `window` keydown listener in the **capture** phase. If the target is a text-entry control (`isTyping` from `@/lib/utils/world/is-typing`) or lies inside an open listbox/menu (`closest('[role=listbox],[role=menu]')`) → return untouched (typing must work, also in Select portals). Otherwise call `handle(e)` and then `e.stopPropagation()` for every key, so page listeners (`useViewHotkeys`, `useMapDrawing`, `MapWorkbench`, `ArtStampsLayer`) never see keys while the editor is open.
  - Overlay root gets focus on open (the canvas is not focusable, so without it `e.target` is `body` and the page's `closest('[role=dialog]')` filter does not fire).
  - Cancel: if `editor.dirty` → `useConfirm()` with `editor.discard.*`; confirmed → `onClose()`; not dirty → close at once. Escape triggers the same Cancel path. Close after save+bake stays without a dialog.

- [ ] **Step 1:** hook tests: a bubble-phase `window` listener registered by the test does not receive `KeyH` dispatched on `document.body` while the hook is mounted; it does receive it after unmount; a keydown with target `<input type=text>` inside the root reaches the input's own listener and the hook's `handle` is not called; `Ctrl+Z` calls `handle` once.
- [ ] **Step 2:** editor tests: after a paint stroke, Cancel shows the confirm dialog and `onClose` waits for confirmation; without edits Cancel closes immediately; overlay is `document.activeElement` after mount.
- [ ] **Step 3:** run → FAIL; implement.
- [ ] **Step 4:** run related tests → PASS; commit `fix(terrain): isolate editor keys from the page and confirm discarding edits`.
- **Browser check:** world editor open → `H`, `B`, `G`, `T`, `L` do not change the page; `H` with the buildings tool in a location works; typing a seed in the generator dialog works; Cancel after a stroke asks.

### Task 6: Хост редактора світу/локації на рівні сторінки

**Files:**
- Create: `lib/hooks/terrain-location/TerrainEntryHost.tsx` (provider + hook; lives in hooks because it owns flow state), `components/terrain/location/TerrainEntryOutlet.tsx`
- Modify: `app/(app)/campaigns/[id]/dm/world/page-client.tsx` (wrap with provider, render outlet), `components/world/editor/maps/WorldMapSettings.tsx`, `components/world/editor/maps/NewWorldMapDialog.tsx` (drop local `useTerrainEntryFlow` + `TerrainEntryEditor`, call the host), `lib/hooks/terrain-location/index.ts`
- Test: `lib/hooks/terrain-location/__tests__/TerrainEntryHost.test.tsx`; update `components/world/editor/maps/__tests__/NewWorldMapDialog.test.tsx` and the `page-client` test where they assert the local editor

**Interfaces:**
- Consumes: `useTerrainEntryFlow` (`lib/hooks/terrain-location/useTerrainEntryFlow.ts`), `TerrainEntryEditor`.
- Produces:
  ```ts
  type EntryArgs = Parameters<typeof useTerrainEntryFlow>[0];
  export function TerrainEntryHostProvider({ children }: { children: ReactNode }): JSX.Element;
  export function useTerrainEntryHost(): { start(args: EntryArgs, kind: 'paint' | 'generate'): void; active: boolean };
  ```
- Decisions: the provider keeps `{ key, args, kind } | null`; `TerrainEntryOutlet` renders a keyed `EntrySession` that calls `useTerrainEntryFlow(args)`, runs `open(kind)` once on mount, renders `<TerrainEntryEditor entry={…}/>`, and calls `end()` when the flow returns to closed (`!flow.editorProps && !flow.dialog.open` after having been open). `args.onClosed` is forwarded unchanged. The outlet sits outside `EditorFrame`, so closing panels or switching the view mode never unmounts it. `start` while `active` is ignored.

- [ ] **Step 1:** tests: `start(args,'paint')` mounts one session and the panel that called it can unmount without unmounting the session (render provider + a toggled child); after the flow closes `active` is false; a second `start` while active is ignored.
- [ ] **Step 2:** run → FAIL; implement; migrate both callers.
- [ ] **Step 3:** `pnpm test:related` for the touched files → PASS; commit `fix(world): host the terrain editor at page level`.
- **Browser check:** open location editor from a marker → close the settings panel / switch view via the page toolbar is impossible (overlay covers it); editor survives a React Query refetch (edit a marker name in another tab → Pusher refresh) without closing.

### Task 7: Превʼю генератора — справжній рендер

**Files:**
- Create: `lib/utils/canvas/terrain/preview.ts`
- Modify: `components/terrain/shared/GenerateTerrainDialog.tsx` (async preview), `components/terrain/world/GenerateWorldDialog.tsx` (`edge: 768`), `components/terrain/location/GenerateLocationDialog.tsx`
- Test: `lib/utils/canvas/terrain/__tests__/preview.test.ts`, `components/terrain/shared/__tests__/GenerateTerrainDialog.test.tsx` (create if missing)

**Interfaces:**
- Consumes: Task 2 (`createTerrainAssetCache`, `loadTerrainAssets`), `createTerrainRenderer`, `renderer.uploadMasks`, `renderer.readPixels`.
- Produces:
  ```ts
  /** Renders `scene` with the real renderer on an offscreen canvas; falls back to `fallback` without WebGL2. */
  export function renderTerrainPreview(scene: TerrainScene, masks: MaskSet, fallback: (s: TerrainScene, m: MaskSet) => ImageData): Promise<ImageData>;
  ```
  Dialog prop becomes `preview: { edge: number; fallback: (scene, masks) => ImageData }`; the existing flat renderers (`renderWorldPreview`, `renderLocationPreview`) become the fallbacks.
- Decisions: one module-level asset cache shared by previews (textures load once per session); the renderer is disposed after each preview; a spinner (`LoadingState variant="inline"` if available, else the existing busy text) shows while rendering; stale results are dropped (existing `cancelled` flag).
- Measure: log once via `performance.now()` in the browser check (not in code) how long «Відкрити в редакторі» takes for world and city; if > 1.5 s, the Open button shows the busy state until the editor mounts.

- [ ] **Step 1:** tests: with `createTerrainRenderer` mocked to null → returns `fallback(...)`; with a stub renderer → `readPixels(edgeW, edgeH)` result is returned and `dispose` called; dialog shows the busy state until the promise resolves and ignores a result that arrives after the seed changed.
- [ ] **Step 2:** run → FAIL; implement.
- [ ] **Step 3:** run → PASS; commit `feat(terrain): generator preview uses the real renderer`.
- **Browser check:** world and city dialogs — preview vs. opened editor at the same seed (side-by-side screenshot), timing noted in the step report.

### Task 8: «Нова карта» у списку карт світу

**Files:**
- Modify: `components/world/editor/page/EditorFrame.tsx` (`MapTree footer`), `messages/{uk,en}/world.json` (`tree.newMap` if absent — reuse `newMap.title` when it reads right)
- Test: `components/world/nav/__tests__/MapTree.test.tsx` or the `page-client` test

- Decision: footer = `HudButton` with a `Plus` icon, hidden in hero-eyes mode (`eyes.asHeroId`); click → `editor.dialogs.create.set(true)` (the same `NewWorldMapDialog` the empty state opens).

- [ ] **Step 1:** test: with ≥ 1 map the tree shows «Нова карта»; clicking opens the create dialog; not rendered in eyes mode.
- [ ] **Step 2:** run → FAIL; implement; run → PASS; commit `feat(world): new map entry in the maps list`.
- **Browser check:** maps list shows the button; dialog opens; cancel leaves no map.

### Task 10: Розкладка редактора за референсом власника

Референс: `/Users/silentfox/Work/terrain-src/audit-2026-12-18/owner-editor-ref.png` («приблизно так»). Виконується після хвилі виправлень фінального рев'ю, до закриття (Task 9).

**Files:**
- Modify: `components/terrain/editor/TerrainToolbar.tsx`, `components/terrain/editor/MaterialPalette.tsx`, `components/terrain/editor/TerrainEditor.tsx` (header, left aside, canvas frame), `components/terrain/editor/BrushOptions.tsx`
- Create: `components/terrain/editor/PanelSection.tsx` (collapsible section: icon + title + chevron)
- Test: existing `components/terrain/editor/__tests__/{TerrainEditor,MaterialPalette}.test.tsx`

Decisions:
- Header: tools as `HudToolTile variant="full"` (icon above, label below, active = gold frame `hud-frame-lit`), hotkey in the tooltip; separator; undo/redo; right side «Скасувати» (`Button variant="outline"`) and «Зберегти» (primary gold `Button` with `Save` icon).
- Left aside (`w-72`, `bg-hud-panel`): `PanelSection`s — «Матеріали» (open by default), then mode sections from `mount.panels`, then brush options. Sections remember open state per session (component state only).
- Material palette: 3-column grid of tiles — texture thumbnail (`material.look[style].texture` via `next/image` `fill`, `object-cover`, `rounded-lg`) with the palette colour as fallback, name under it (`text-xs`, truncate); active tile = gold frame; disabled-by-limit = `DISABLED_CLASS`.
- Canvas area: frame `rounded-xl border border-hud-accent/…` is forbidden (translucent) — use a solid `border-hud-edge` 1 px + inner `ring-1 ring-hud-accent-2` style from existing tokens; no ornaments, no background images (owner rule: no decorative backgrounds — the castle art in the reference is left out).
- Everything on solid surfaces; both palettes (tavern/parchment) checked.

- [ ] **Step 1:** tests: palette renders 3-col tiles with an `<img>` per material having a texture; active tile has `aria-pressed=true`; toolbar tiles render their labels; Save button has the icon; sections toggle with `aria-expanded`.
- [ ] **Step 2:** implement; run the touched test files; commit `feat(terrain): editor layout per owner reference`.
- **Browser check:** world, location and battle editors next to `owner-editor-ref.png` (one screenshot each, `steps/A10-*`), tavern + parchment palette.

### Task 9: Закриття частини A

- [ ] Full `pnpm test:run` once (no other heavy process running), `pnpm exec tsc --noEmit`, `pnpm cycles`.
- [ ] Final review (Opus) of the A diff; one fix wave; scoped re-review.
- [ ] Docs: `docs/architecture/terrain.md` (viewport, `onHover`, key isolation, entry host, preview), `docs/STATUS.md`; note the `NODE_OPTIONS=--max-old-space-size=8192` build requirement in `.claude/rules/db-deploy.md`.
- [ ] Final browser pass: the scenarios from the spec's «Перевірка A», screenshots in `steps/A9-*`.
- [ ] Handoff for plan B (`docs/archive/superpowers/HANDOFF-terrain-rework-b.md`), new session.
