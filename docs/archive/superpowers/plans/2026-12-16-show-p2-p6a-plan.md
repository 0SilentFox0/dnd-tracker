# Show P2 (host console) + P6a (slide tools) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pin the editor's "+ add slide" tile, give the DM a real host console on `/show` (P2), then ship per-slide tools: duplicate, replace image, start from here, copy to deck, hide, DM notes, fit/focus, Ken Burns, caption style (P6a).

**Architecture:** P2 is layout only: no change to the data model, API, Pusher or `ShowCommand`. P6a adds optional fields to the `Slide` JSON (no migration). It makes `show-command` skip hidden slides, adds a scrub in `toClientShow` so `notes`/`hidden` never reach any client, adds one new DM route (`copy-slides`), and adds editor UI in new subfolders.

**Tech Stack:** Next.js 16 App Router, React 19, TanStack Query, Zod, Prisma, Pusher, Vitest (happy-dom), next-intl, `@dnd-kit` (already in).

**Specs:**
- Master plan: `docs/archive/superpowers/plans/2026-12-16-show-redesign-plan.md`. This plan covers P2 and the "Сигнатури" list.
- D-C: `docs/archive/superpowers/specs/2026-11-26-show-and-scenario-wide-redesign.md`, §1.4–1.5 and B1/B2.
- P6 spec: `docs/archive/superpowers/specs/2026-12-16-slide-tools-layers-design.md`. Relevant parts: §1.1, §1.4 (no layer actions), §2, §4 items 1 and 9, §5 "Дії P6a", §6 (notes in `ShowNowCard`), §7 P6a.
- Owner decisions: `.superpowers/sdd/2026-12-16-show-redesign-plan/p6-decisions.md`.
- Ledger: `.superpowers/sdd/2026-12-16-show-redesign-plan/{progress,final-review}.md`. Parked for P2: M2 (DiceRoller `bg-black`, ShowBattleCall glow) and I2 (fullscreen target).

## Global Constraints

- Work only in `/Users/silentfox/Work/dnd-tracker-show` on branch `feat/show-redesign`. Check `git branch --show-current` in the same command as each commit. Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Read `CLAUDE.md`, `.claude/rules/components.md`, `docs/architecture/show.md` and `docs/architecture/ui-layers.md` before touching show UI.
- Layering:
  - Components never import `@/lib/api/*` and never `fetch`. Logic goes in hooks (`lib/hooks/show`, barrel `index.ts`).
  - Routes stay thin: `parseBody`, `requireDM`/`withDM`, `loadOwned`.
- `ScenarioShowDock` shares `ShowTransport`, `ShowDeckStrip` and `ShowButton`. Every new prop on them is optional, and their default rendering stays the same.
- Taste: restrained, gold (`hud-accent`) only for meaning: the current slide, the primary action, active/pressed states. No `bg-black/*`, `text-white`, `text-amber-*`, `from-black/*`, `animate-pulse`, `blur`. Controls use `rounded-lg`, panels `rounded-xl`.
- Ratchets:
  - file-size: 500 lines; `show-command.ts` is at 429.
  - props-budget: ≤ ~7 props; group them into objects.
  - raw-controls: use `HudButton`/`HudIconButton`/`Button`, never a raw `<button>`.
  - ui-scale: no `text-[Npx]`; the stage type scale lives in `show-stage.css`.
  - Also: i18n (no Cyrillic in code), cyrillic-comments, cycles (`pnpm cycles`), ui-layers.
- Folder limit is ~10 component files, so new files go only in new subfolders: `components/show/stage/rail/`, `components/show/editor/inspector/`, `components/show/editor/menu/`.
- i18n: new keys in both `messages/uk/show.json` and `messages/en/show.json` (namespace `show`, no new namespace). Tests check keys.
- Comments: minimal, English only.
- Verification per task (implementers do NOT run the full suite):
  - `pnpm test:related <touched files>`
  - `pnpm exec eslint --fix <touched files>`
  - `pnpm cycles`
  - `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`
  - Ratchet checks when touching UI: `pnpm test:run lib/__tests__/{file-size,props-budget,raw-controls-baseline,ui-scale}.test.ts`.
  - The controller runs the full `pnpm test:run` once at the end.
- DOM tests start with `// @vitest-environment happy-dom` and live in sibling `__tests__/`. Confirm dialogs render inside `ConfirmProvider` (`components/ui/__tests__/render-with-confirm.tsx`).

## Reused (searched first)

- **UI kit:**
  - `HudButton`, `HudIconButton`, `HudSegmented`, `HudToggleChip`, `HudPill` from `components/hud`.
  - `Button`, `SwitchField`, `Textarea`, `SideSheet`, `Disclosure`, `ResponsiveDialog`, `FileButton`/`HiddenFileInput`, `Checkbox`, `SelectField`, `Slider` from `components/ui`.
  - `ActionsMenu`, `ActionsMenuItem` (`components/common/entity`), `EmptyState`.
- **Show:** `SlideThumb`, `SlideFace`, `SlideCaption`, `ShowStage`, `ShowWorldControls`, `SoundboardPanel`, `FullscreenButton`, `PlayerStageChrome`, `SlideFilmstrip(Thumb)`, `SlideInspector`, `SlideDialog`, `AddSlidesMenu`.
- **Hooks:**
  - From `lib/hooks/common`: `useMediaQuery`, `useCoarsePointer`, `useReducedMotion`, `createStorageValue` + `useStorageValue`, `useScrollIntoViewOnChange`, `useConfirm`, `useNotify`, `usePlayerView`, `useIdle`.
  - From `lib/hooks/show`: `useShowKeys(control, extraKeys)`, `useShowControl`, `useDeck`/`useDecks`/`useDeckMutations`, `useDeckEditor` (upload pipeline), `useDeckWorkspace`.
- **Server:** `loadOwnedDeck`, `saveDeckRecord` (CAS on `updatedAt`), `persistSlideImages`, `urlsUsedElsewhere`, `refreshShownDeck`, `withDM`, `parseBody`, `errorResponse`, `API_ERRORS`.
- **Pure helpers:** `clamp`, `newSlideId`, `removedSlideUrls`, `takeWithinLimit`.
- **New, because nothing like it exists:**
  - `useShowHostMode`.
  - Rail components: `ShowNowCard`, `ShowControlRail`, `ShowControlBar`.
  - Pure helpers: `slide-nav.ts` (hidden-aware stepping), `same-slide.ts` (merges two diverged copies), `slide-look.ts` (look defaults/normalisation).
  - The `copy-slides` route.
  - Inspector and menu components.

## Review Focus

1. **Every slide after the current one is hidden, or every slide is hidden.** Expected:
   - Next does nothing (no error), and the Next button is disabled.
   - `nextImageUrl` is null.
   - `open` without `slideId` on an all-hidden deck still opens slide 0.

   Test owner: Task 4 (`show-command`, `slide-nav`).
2. **`notes` must not leak through any channel:** cover slide (`setCover` on a slide with notes), the trail fallback for an audience slide, the Pusher `publishShow` payload, and the DM's own HTTP response. Test owner: Task 4 (`player-view`, `player-view-guarantee`).
3. **Copy into a deck that has 99 slides, copying 3:** 400 with no partial write. Also a `fromDeckId` from another campaign: 404. Test owner: Task 5 (handler test).
4. **The rail is scrolled to the top, then 5 files are dropped or a duplicate is made:** the last new slide gets selected and scrolled into view, and the pinned add tile stays visible. A remote reset (revision bump) must NOT steal the selection. Test owner: Task 1.
5. **DM presses End in clean mode or in fullscreen:** the confirm dialog is visible and works (document fullscreen keeps portals). `ScenarioShowDock` renders exactly as before. Test owner: Task 3 (page-client test) and the existing `scenario-show-dock.test.tsx`.

---

## Task 1: Pinned "+ add slide" tile and auto-select of new slides (editor)

**Files:**
- Modify: `components/show/editor/workspace/SlideFilmstrip.tsx`. Move the `add` slot out of the `<ol>`.
- Modify: `lib/hooks/show/useDeckWorkspace.ts`. Auto-select newly added slides.
- Test: `components/show/editor/workspace/__tests__/SlideFilmstrip.test.tsx`, `lib/hooks/show/__tests__/useDeckWorkspace.test.tsx`

**Interfaces:**
- Produces: the `SlideFilmstrip` props are unchanged. `useDeckWorkspace` gets new behaviour but keeps the same return shape. Task 7's `duplicate` relies on this auto-select.

**Decisions:**
- **Layout.** The root stays as it is: `flex h-full min-h-0 flex-col` (vertical) or `flex items-start` (horizontal).
  - The scrolling `<ol>` keeps `flex-1 min-h-0 overflow-y-auto` (vertical) or `flex-1 min-w-0 overflow-x-auto` (horizontal).
  - The add slot becomes a sibling `<div data-tour="show.add" className={vertical ? 'shrink-0 pt-2' : 'w-40 shrink-0 pl-2'}>` after the `DndContext`. It is outside `SortableContext`, so it is not sortable.
  - In the vertical variant it pins to the bottom edge of the rail. In the horizontal one it pins to the end edge.
- **Dropping files.** `SlideDropZone` wraps the whole workspace, so drops on the tile keep working unchanged. `AddSlidesMenu` itself has no drop handlers. Do not add any.
- **Auto-select in `useDeckWorkspace`.**
  - Keep a `prevIds` ref (a `Set` of ids) and a `prevRevision` ref.
  - In an effect on `[slides, revision]`: if `revision` did not change and some ids in `slides` are not in `prevIds`, call `setChosen(<the last such id in array order>)`. Then update both refs.
  - This covers upload, drop, URL, text, generate, puzzle and duplicate (Task 7). The undo re-add already selects.
  - It does not fire on mount or on reset/save, because those bump the revision.
- **Scroll.** `useScrollIntoViewOnChange(selectedId)` is already attached to the selected thumb, so a selection change scrolls the new thumb into view (`block: 'nearest'`). Reuse it, add nothing new.

- [ ] **Step 1: Failing tests**
  - `SlideFilmstrip.test`, "add slot is outside the scrolling list":
    - `screen.getByRole('list', { name: 'show.workspace.filmstrip' })` does not contain `add-slot`.
    - `add-slot` is inside the `[data-tour="show.add"]` element.
    - Run it for both orientations. Update the existing test "add slot after the thumbs", which asserts the last `li`.
  - `SlideFilmstrip.test`, "selecting a new slide scrolls it into view":
    - Stub `Element.prototype.scrollIntoView = vi.fn()` (restore it in `afterEach`).
    - Rerender with an extra slide that is now `selectedId`, then expect `scrollIntoView` to have been called on that thumb.
  - `useDeckWorkspace.test`:
    1. `dispatch({type:'add', slides:[a,b]})` makes `selectedId === b.id`.
    2. A reset with a revision bump that adds an id leaves the selection unchanged.
    3. The initial mount selects index 0 (unchanged).
- [ ] **Step 2:** Implement and run `pnpm test:related components/show/editor/workspace/SlideFilmstrip.tsx lib/hooks/show/useDeckWorkspace.ts`. Then run eslint and tsc.
- [ ] **Step 3:** Commit `fix(show): pin add-slide tile outside the rail scroll; select new slides`.

---

## Task 2: P2 primitives: host mode, transport `lg`, strip `grid`, DS cleanup

**Files:**
- Create: `lib/hooks/show/useShowHostMode.ts` and add it to the barrel `lib/hooks/show/index.ts`.
- Modify:
  - `components/show/stage/ShowTransport.tsx` (`size`)
  - `components/show/stage/ShowDeckStrip.tsx` (`orientation`, tokens)
  - `components/show/stage/show-ui.tsx` (tokens)
  - `components/show/stage/ShowBattleCall.tsx` (no glow)
  - `components/dice/DiceRoller.tsx` (tokens)
- Test:
  - `lib/hooks/show/__tests__/useShowHostMode.test.tsx`
  - `components/show/stage/__tests__/ShowTransport.test.tsx` (new)
  - `components/show/__tests__/ShowDeckStrip.test.tsx`
  - `components/show/stage/__tests__/ShowBattleCall.test.tsx`

**Interfaces (produced, consumed by Task 3):**
```ts
export type ShowHostMode = 'host' | 'clean';
export function useShowHostMode(): { mode: ShowHostMode; set(m: ShowHostMode): void; toggle(): void };
// store: createStorageValue<ShowHostMode>('show-host-mode', 'host', codec) — codec parses only 'clean'|'host', else 'host'; useStorageValue(store, 'host')
ShowTransport({ campaignId, show, control, size?: 'sm' | 'lg' })          // default 'sm' = today's markup
ShowDeckStrip({ campaignId, show, control, sceneId?, orientation?: 'row' | 'grid' }) // default 'row'
```

**Decisions:**
- **`ShowTransport size="lg"`, layout.** One row, `flex flex-wrap items-center gap-2`:
  - Prev: `Button variant="outline"`, icon only plus `aria-label`.
  - Counter: `text-sm tabular-nums text-hud-muted`.
  - Next: `Button size="lg"` (gold primary) with the label `t('transport.next')` and `ChevronRight`.
  - Curtain: `HudToggleChip`, `aria-pressed={!!show?.curtain}`, label `t('transport.curtain')`.
  - End: `Button variant="destructive" className="ml-auto"`, through the existing confirm.
  - Below the row: a keys hint `<p>` with `<kbd>` elements for ← → B H P. Hidden when `useCoarsePointer()`. New key: `show.rail.keys` (an ICU string with tags, or plain text).
- **`ShowTransport` disabled logic** stays the same in both sizes. Task 4 changes it to `slide-nav`.
- **`ShowDeckStrip orientation="grid"`.** The `<ol>` becomes `grid grid-cols-3 gap-2` with no horizontal scroll, and thumbs fill the width (`w-full`). The scroll-into-view becomes `block: 'nearest', inline: 'nearest'`.
- **DS fixes in `ShowDeckStrip`:**
  - Cover star `text-amber-300` → `text-hud-accent-fg`.
  - Hover title gradient `from-black/80 … text-white` → `bg-[var(--palette-art-shadow)]/80 text-[var(--stage-ink)]`. If the `/80` opacity form does not work on a CSS var, use `color-mix`.
  - Badge icons `text-white` → `text-[var(--stage-ink)]`.
- **`show-ui.tsx`.** `ShowButton` `rounded-sm` → `rounded-lg`. `SHOW_TONE` keeps its `--show-*` fallbacks, because `ScenarioShowDock` sets them. Nothing else changes.
- **`ShowBattleCall`.** Delete the pulsing blurred `<span>`. The link gets `ds-panel` + `border-2 border-hud-accent` instead of `bg-black`, plus `ds-interactive`.
- **`DiceRoller` (M2).** `bg-black/70|85` → `ds-panel`/`bg-hud-panel`, and `hover:bg-white/10` → `hover:bg-hud-panel-2`. It has a single consumer, `PlayerStageChrome`.
- **New i18n keys:** `show.transport.nextLabel` (if the existing `transport.next` is only an aria phrase, reuse it), `show.rail.keys`.

- [ ] **Step 1: Failing tests.**
  - `useShowHostMode`:
    - Defaults to `host`.
    - `toggle()` gives `clean` and persists `localStorage['show-host-mode']`.
    - A garbage value in storage reads as `host`.
  - `ShowTransport`:
    - `size="lg"` renders a Next button with visible text and an End button that opens a confirm.
    - The curtain has `aria-pressed="true"` when `show.curtain`.
    - The keys hint is absent when `useCoarsePointer` returns true (mock `matchMedia('(pointer: coarse)')`).
    - Default size has no visible "Next" text (`ScenarioShowDock` parity).
  - `ShowDeckStrip`: `orientation="grid"` renders the list with the `grid` class, and the default stays `overflow-x-auto`.
  - `ShowBattleCall`: no element has the `animate-pulse` class.
- [ ] **Step 2:** Implement. Run `pnpm test:related` on the touched files plus `components/scenario/play/ScenarioShowDock.tsx`, then eslint and tsc. `FullscreenButton` already has a ui-scale entry, so leave it alone.
- [ ] **Step 3:** Commit `feat(show): host-mode hook, large transport, grid deck strip, DS tokens`.

---

## Task 3: P2 host console: `ShowNowCard`, `ShowControlRail`, `ShowControlBar`, page composition

**Files:**
- Create:
  - `components/show/stage/rail/ShowNowCard.tsx`
  - `components/show/stage/rail/ShowControlRail.tsx`
  - `components/show/stage/rail/ShowControlBar.tsx`
  - `components/show/stage/rail/show-console.css`
- Delete: `components/show/stage/ShowControlPanel.tsx`
- Modify:
  - `app/(app)/campaigns/[id]/show/page-client.tsx`
  - `components/show/stage/chrome/PlayerStageChrome.tsx` (optional `hostMode`)
  - `lib/onboarding/whats-new.ts` (text only, see Decision)
  - `messages/{uk,en}/show.json`, `messages/{uk,en}/whatsNew.json`
- Test:
  - `components/show/stage/rail/__tests__/{ShowNowCard,ShowControlRail,ShowControlBar}.test.tsx`
  - `app/(app)/campaigns/[id]/show/__tests__/page-client.test.tsx`
  - `app/(app)/campaigns/[id]/show/__tests__/player-view-guarantee.test.tsx`

**Interfaces:**
```ts
ShowNowCard({ show, deck }: { show: ShowState | null; deck: SlideDeck | null })
ShowControlRail({ campaignId, show, control, layout }: { …; layout: 'rail' | 'sheet' })
ShowControlBar({ campaignId, show, control, compact, onOpenPanel }:
  { …; compact?: boolean; onOpenPanel?: () => void })
PlayerStageChrome({ campaignId, isDM, playerView, hostMode? }: { …; hostMode?: { mode: ShowHostMode; toggle(): void } })
```
- Consumes: Task 2 (`useShowHostMode`, `ShowTransport size`, `ShowDeckStrip orientation`).
- Produces: `ShowNowCard`. Task 7 adds `notes` and the hidden badge to it.

**Layout decisions:**
- **≥1280, DM (`effectiveDM`), `mode === 'host'`.** The page is a grid: `grid-cols-[minmax(0,1fr)_380px] min-[1600px]:grid-cols-[minmax(0,1fr)_420px] min-[2200px]:grid-cols-[minmax(0,1fr)_480px]`.
  - The left column is the stage host (unchanged), and `ShowControlBar` sits under it.
  - The right column is `<aside data-show-console className="ds-panel rounded-xl sticky top-…">` containing `ShowControlRail layout="rail"`, with its own scroll.
- **`ShowControlRail` sections, in order:**
  1. `ShowNowCard`.
  2. `Disclosure` "World map" containing `ShowWorldControls`, `defaultOpen` when `show.world`.
  3. `Disclosure` "Sounds" containing `SoundboardPanel`.
  - In `layout="sheet"`, `ShowDeckStrip orientation="grid"` is inserted after `ShowNowCard`, because the sheet replaces the bar's filmstrip.
- **`ShowControlBar` (full):** `ShowDeckStrip orientation="row"` (deck select plus filmstrip) above `ShowTransport size="lg"`, inside `<div data-show-console className="ds-panel rounded-xl p-3">`.
  - `compact` is used below 1280: a sticky bottom bar (`sticky bottom-0 z-20`) with `ShowTransport` (default size) and a `Button variant="outline"` labelled "Console" that calls `onOpenPanel`.
  - Tap targets are ≥ 40px. Use `size="default"`, not `sm`.
- **Below 1280:** `SideSheet` (title `show.rail.title`) contains `ShowControlRail layout="sheet"`. State is `useState(false)` in the page.
- **`mode === 'clean'`:** no rail and no bar; only the stage. Keys still work, because `useShowKeys` stays active.
- **Toggling clean/host:**
  - The H key goes through `useShowKeys(control, { KeyH: hostMode.toggle })`. Check for conflicts: B is curtain, P is player view (`usePlayerViewKey`), N is not bound here.
  - A button in `PlayerStageChrome`: when `isDM && hostMode`, render a `HudIconButton` (`PanelRight` / `PanelRightClose`, aria `show.rail.hide`/`show.rail.show`) next to `PlayerViewToggle`. It auto-hides with the existing idle chrome.
- **Fullscreen (resolves I2).** Keep document fullscreen and do not pass `target`.
  - `show-console.css`: `:root:fullscreen [data-show-console] { display: none; }`. The stage gets the whole screen, and portaled dialogs (End confirm, puzzle notify) stay visible.
  - Also add `:root:fullscreen [data-show-layout] { grid-template-columns: minmax(0,1fr); }`.
- **`ShowNowCard` content:**
  - Header: `hud-label` "On screen" (`show.rail.now`), then deck title · `i/n`.
  - The current visible slide: `SlideThumb` 16:9 plus title.
  - Badges as `HudPill tone="meta"`: Lock+count when `audience`, Music when `trackId`, "Curtain" (`tone="accent"`) when `show.curtain`.
  - Caption with `line-clamp-2`.
  - "Next" (`show.rail.next`): a small `OptimizedImage`/`SlideThumb` built from `show.nextImageUrl`. When it is null, show the next slide's title from `deck` if there is one (text slide), else "—".
  - Empty state (`!show?.deckId`): `show.rail.noDeck` text plus `ShowDeckStrip` (it already contains the deck `SelectField`).
- **Page data.** `ShowControlRail` calls `useDeck(campaignId, show?.deckId ?? null)` and passes `deck` to `ShowNowCard`. Players never mount the rail, because it renders only when `effectiveDM`.
- **Breakpoint.** `useMediaQuery('(min-width: 1280px)')` in page-client decides the tree (rail vs compact bar + sheet). Everything else is CSS.
- **Hide transition.** `transition-[grid-template-columns] duration-200 motion-reduce:transition-none`.
- **whatsNew (Decision).** The branch is unmerged and already carries `2026-12-16-show-redesign`, so update that entry's `whatsNew.2026-12-16-show-redesign.*` text (both locales) to mention the host console and the H key. No new entry.
- **New i18n keys:** `show.rail.{title,now,next,noDeck,world,sounds,open,hide,show,keys}` (`keys` comes from Task 2).

- [ ] **Step 1: Failing tests.**
  - `ShowNowCard`:
    - Renders the current title and `2/5`.
    - Renders the next preview `img` from `nextImageUrl`.
    - Shows the Lock pill for an audience slide.
    - Shows `show.rail.noDeck` when `show` is null.
  - `ShowControlRail`:
    - `layout="sheet"` contains the deck strip list; `layout="rail"` does not.
    - The Sounds disclosure renders `SoundboardPanel` (mock it).
  - `ShowControlBar`:
    - `compact` renders the "Console" button, which calls `onOpenPanel`.
    - Full mode renders the Next button, disabled on the last slide.
    - End → confirm → `control.send({action:'end'})`.
  - `page-client.test`:
    1. DM at ≥1280 (mock `matchMedia`) renders `[data-show-console]` aside and bar.
    2. DM <1280 renders the compact bar. "Console" opens the sheet.
    3. Pressing H hides the console, and `localStorage` has `clean`.
    4. Player and DM in player view: no `[data-show-console]`.
    5. Remove the references to `ShowControlPanel`.
  - `player-view-guarantee`: assert that no rail/bar markup is rendered for the player.
- [ ] **Step 2:** Implement, then delete `ShowControlPanel.tsx`. Check that `grep -rn ShowControlPanel app components lib` is empty. Run `pnpm test:related` on the new files plus page-client, then eslint, `pnpm cycles`, tsc and the ratchet tests.
- [ ] **Step 3:** Commit `feat(show): host console — rail, bar, clean mode (P2)`.

---

## Task 4: P6a pure core: Slide fields, schema, same-slide, look, draft, hidden-aware navigation, scrub

**Files:**
- Modify: `types/show.ts`, `lib/constants/show.ts`, `lib/schemas/show.ts`, `lib/utils/show/deck-draft.ts`, `lib/utils/show/show-command.ts`, `lib/utils/show/player-view.ts`, `components/show/stage/ShowTransport.tsx` (disabled via `slide-nav`).
- Create: `lib/utils/show/same-slide.ts`, `lib/utils/show/slide-look.ts`, `lib/utils/show/slide-nav.ts`.
- Test:
  - `lib/utils/show/__tests__/{same-slide,slide-look,slide-nav}.test.ts` (new)
  - `deck-draft.test.ts`, `show-command.test.ts`, `player-view.test.ts`, `lib/schemas/__tests__/show.test.ts`
  - `app/(app)/campaigns/[id]/show/__tests__/player-view-guarantee.test.tsx`

**Interfaces (produced):**
```ts
// types/show.ts — Slide gains (all optional)
notes?: string; hidden?: true; fit?: 'cover'; focus?: { x: number; y: number };
kenBurns?: 'in' | 'out' | 'left' | 'right';
captionStyle?: { pos?: 'top' | 'center'; align?: 'start' | 'end'; scrim?: false };
export type SlideKenBurns = NonNullable<Slide['kenBurns']>; export type SlideCaptionStyle = NonNullable<Slide['captionStyle']>;

// lib/constants/show.ts
SLIDE_NOTES_MAX = 2000; DECK_BYTES_MAX = 3 * 1024 * 1024;

// same-slide.ts
export const samePuzzleSpec(a?: PuzzleSpec, b?: PuzzleSpec): boolean   // moved from show-command
export function sameSlideContent(a: Slide | null, b: Slide): boolean    // all fields; focus/captionStyle/puzzle/audience: ref then JSON

// slide-look.ts
export interface SlideLook { fit: 'contain' | 'cover'; focus: { x: number; y: number }; kenBurns: SlideKenBurns | null;
  caption: { pos: 'bottom' | 'top' | 'center'; align: 'start' | 'center' | 'end'; scrim: boolean } }
export function lookOf(slide: Slide): SlideLook;                 // defaults resolved
export function normalizeLook(slide: Slide): Slide;              // strips defaults; drops focus unless fit==='cover'; drops empty captionStyle
export const isImageSlide = (s: Slide) => !s.kind && !!s.imageUrl;

// slide-nav.ts
export function stepIndex(slides: Slide[], at: number, dir: -1 | 1): number;   // nearest !hidden in dir, else `at`
export function firstVisibleIndex(slides: Slide[]): number;                    // first !hidden, else 0 (or -1 if empty)
export function nextVisibleSlide(slides: Slide[], at: number): Slide | null;   // first !hidden after at

// deck-draft.ts
export type SlidePatch = Partial<Pick<Slide, 'title'|'caption'|'text'|'trackId'|'puzzle'|'audience'|'imageUrl'|'notes'|'hidden'|'fit'|'focus'|'kenBurns'|'captionStyle'>>;
export function cloneSlide(slide: Slide): Slide;  // structuredClone + newSlideId(); used by duplicate and server copy
DeckDraftAction |= { type: 'duplicate'; id: string };

// player-view.ts
export function scrubSlide(slide: Slide): Slide;  // drops notes, hidden
```

**Decisions:**
- **Schema (`slideSchema`).**
  - `notes: optionalText(SLIDE_NOTES_MAX)` (`trim`; empty becomes undefined).
  - `hidden: z.literal(true).optional()`, `fit: z.literal('cover').optional()`.
  - `focus: z.object({ x: z.number().min(0).max(1), y: … }).optional()`.
  - `kenBurns: z.enum([...]).optional()`.
  - `captionStyle: z.object({ pos: z.enum(['top','center']).optional(), align: z.enum(['start','end']).optional(), scrim: z.literal(false).optional() }).optional()`.
  - New refine: `(s) => !s.kind || (s.fit === undefined && s.focus === undefined && s.kenBurns === undefined)` → `'show.validation.imageOnly'`.
  - `slidesSchema` gets a refine `JSON.stringify(slides).length <= DECK_BYTES_MAX` → `'show.validation.deckTooLarge'`.
  - Add both messages under `show.validation` in uk and en.
- **Decision:** `captionStyle` is not in `imageOnly`. The spec lists only fit/focus/Ken Burns/layers there. A text slide simply ignores it, because `SlideCaption` returns null for text.
- **Decision:** `focus` is kept only when `fit === 'cover'`. `normalizeLook` drops it otherwise. The spec says it "only applies at cover", and storing it dead would make `sameSlideContent` noisy.
- **`patchSlide`.** After the merge it also strips `hidden: false`, `fit: 'contain'` and `kenBurns: null`, then runs `normalizeLook`.
  - A patch with `imageUrl` on a puzzle slide must arrive with `puzzle` (the caller builds it, Task 5). The reducer does not compute sizes.
- **`duplicate`.** Insert `cloneSlide(original)` right after the original. Unknown id → state unchanged.
- **`sameSlide`.** Delete both local copies. `deck-draft.sameDraft` and `show-command.refreshShowSlide` both call `sameSlideContent`. `puzzleKept` imports `samePuzzleSpec`.
- **show-command `hidden`:**
  - `targetIndex`:
    - next/prev: `stepIndex(deck.slides, at, ±1)`.
    - Current not in the deck (`at === -1`): `firstVisibleIndex`.
    - `open` without `slideId`: `firstVisibleIndex` (Decision: start at the first visible slide; if all are hidden, slide 0).
    - `open` with `slideId`: that slide, even if hidden (owner answer 2).
  - `slideAt`: `next = nextVisibleSlide(slides, index)`, and `nextImageUrl = next && !next.audience ? next.imageUrl ?? null : null`.
  - Net size change of `show-command.ts` must be ≤ 0 lines, because the helpers move out.
- **Scrub.**
  - `toClientShow` returns `{ ...client, slide: slide && scrubSlide(slide), cover: cover && { ...cover, slide: scrubSlide(cover.slide) } }`, without `trail`.
  - `playerShowView`'s `publicSlide` composes `scrubSlide` (it drops audience as well).
  - The stored state keeps `notes`. The DM reads notes from the deck (Task 7).
  - Decision: P6b will grow `scrubSlide` into `publicSlideFace`. For now no `layers/visibility.ts`.
- **`ShowTransport`.** `prev` is disabled when `stepIndex(slides, at, -1) === at`, and `next` when `stepIndex(slides, at, 1) === at`. Both sizes.

- [ ] **Step 1: Failing tests.**
  - `same-slide`:
    - Every new field difference returns false: notes, hidden, fit, focus, kenBurns, captionStyle.
    - Equal clones return true.
    - `a === null` returns false.
  - `slide-look`:
    - `lookOf({})` gives the contain/center/bottom/scrim defaults.
    - `normalizeLook` drops focus when fit is absent, and drops `captionStyle: {}`.
  - `slide-nav`:
    - Hidden slides are skipped in both directions.
    - With nothing visible after the current slide, `at` is returned.
    - All hidden gives `firstVisibleIndex === 0`.
  - `deck-draft`:
    - `duplicate` inserts at i+1 with a new id and the same content.
    - A patch with `{hidden:false}` removes the key.
    - A patch with `{fit:'contain'}` removes `fit` and `focus`.
    - `sameDraft` detects a notes change.
  - `show-command`:
    - next/prev skip hidden.
    - next on the last visible slide stays (seq unchanged / no-op per the current semantics).
    - `nextImageUrl` skips a hidden slide.
    - `open {slideId: hidden}` opens it.
    - `open` without slideId opens the first visible.
    - `refreshShowSlide` returns a new state when only `notes` changed. The slide differs, so it publishes. This is acceptable, because the scrub hides it.
  - `player-view`:
    - `toClientShow` drops notes and hidden from `slide` and `cover.slide`.
    - The `playerShowView` trail fallback drops them too.
  - Schema:
    - `notes` longer than 2000 → error.
    - A text slide with `kenBurns` → `imageOnly`.
    - `captionStyle` on an image slide is ok.
    - A deck over 3 MB → `deckTooLarge`.
  - `player-view-guarantee`: the serialized `toClientShow` and `playerShowView` output contains no `"notes"`, no `"hidden"`, and not the image of a hidden next slide.
- [ ] **Step 2:** Implement. Run `pnpm test:related` on the touched files (this includes `show-command.test.ts`), then eslint, `pnpm cycles`, tsc, and `pnpm test:run lib/__tests__/file-size.test.ts`.
- [ ] **Step 3:** Commit `feat(show): slide notes/hidden/look fields, hidden-aware navigation, client scrub (P6a)`.

---

## Task 5: P6a server and hooks: copy-slides route, replace image, start from slide

**Files:**
- Create:
  - `app/api/campaigns/[id]/decks/[deckId]/copy-slides/route.ts`
  - `app/api/campaigns/[id]/decks/[deckId]/copy-slides/copy-slides-handler.ts`
  - `lib/server/show/copy-slides.ts`
  - `lib/hooks/show/useCopySlides.ts` (add it to the barrel)
- Modify:
  - `lib/schemas/show.ts` (`copySlidesSchema`)
  - `lib/api/decks.ts` (`copySlides`)
  - `types/show.ts` (`CopySlidesData`)
  - `lib/hooks/show/useDeckEditor.ts` (`upload.replaceImage`)
- Test:
  - `app/api/campaigns/[id]/decks/[deckId]/copy-slides/__tests__/copy-slides-handler.test.ts`
  - `lib/server/show/__tests__/copy-slides.test.ts`
  - `lib/hooks/show/__tests__/useCopySlides.test.tsx`
  - `lib/hooks/show/__tests__/useDeckEditor.test.tsx`

**Interfaces:**
```ts
export const copySlidesSchema = z.object({ fromDeckId: z.string().min(1).max(64), slideIds: z.array(slideIdSchema).min(1).max(MAX_SLIDES_PER_DECK) });
export interface CopySlidesData { fromDeckId: string; slideIds: string[] }
// lib/server/show/copy-slides.ts (pure-ish, no prisma):
export function appendCopies(target: Slide[], source: Slide[], ids: string[]):
  { ok: true; slides: Slide[] } | { ok: false; message: string };  // order = source order; unknown ids ignored; none found → fail API_ERRORS.SLIDE_NOT_FOUND; >MAX → API_ERRORS.DECK_SLIDES_LIMIT (both exist); bytes > DECK_BYTES_MAX → 'show.validation.deckTooLarge'
// lib/api/decks.ts
export const copySlides = (campaignId: string, deckId: string, data: CopySlidesData) => Promise<SlideDeck>; // POST …/decks/{deckId}/copy-slides
// hook
export function useCopySlides(campaignId: string): { copy(targetDeckId: string, data: CopySlidesData): Promise<boolean>; pending: boolean };
  // invalidates showKeys.decks(campaignId) and showKeys.deck(campaignId, targetDeckId); notify on error via errorMessage
// useDeckEditor upload
replaceImage(id: string, source: File | string): Promise<void>; // File → upload([file]); URL → trimmed; puzzle slide → also patch puzzle {imageWidth,imageHeight} via imageSizeOf+fitWithin
```

**Decisions:**
- **Handler.** It runs `withDM`, then `parseBody(copySlidesSchema)`, then `loadOwnedDeck(campaignId, deckId)` (target) and `loadOwnedDeck(campaignId, body.fromDeckId)` (source). A deck from another campaign gives 404 through `loadOwned`.
  - Next it calls `appendCopies(readSlides(target.slides), readSlides(source.slides), body.slideIds)` and then `saveDeckRecord(campaignId, deckId, target.updatedAt, target.title, slides)`. `null` → 409 `DECK_CONFLICT`.
  - It returns `toSlideDeck(row)`.
  - `after()` calls `refreshShownDeck(campaignId, await readShowState(campaignId), saved, before)`. Mirror `saveDeckHandler`.
- **Images.** No `persistSlideImages`: the URLs are already in the bucket. Cleanup stays correct through `urlsUsedElsewhere`, which already checks other decks.
- **Decision:** the server allows `fromDeckId === deckId`, which appends clones. The dialog only offers other decks.
- **Decision:** `notes`, `hidden`, `audience`, `trackId` and the look are copied as they are (same campaign).
- **Decision:** the API wrapper lives in `lib/api/decks.ts`, where the deck wrappers already are. The spec says `lib/api/show.ts`.
- **"Start show from here".** There is no new hook. In the editor page, `startShow(slideId?: string)` sends `{action:'open', deckId, slideId}` after the save-if-dirty that already exists. Task 7 wires it.
- **Copy from a dirty editor.** Task 7 calls `editor.save()` first if `dirty` (Decision), so the server copies what the DM sees.

- [ ] **Step 1: Failing tests.**
  - `appendCopies`:
    - Copies keep source order, get new ids and have equal content.
    - Unknown ids are ignored.
    - 99 + 3 → fail with no slides returned.
    - Byte overflow → fail.
  - Handler (mock prisma as the existing `deck-handlers` tests do):
    - Player → 403.
    - Source from another campaign → 404.
    - CAS miss → 409.
    - Success returns the deck with appended slides.
    - `after` was scheduled.
  - `useCopySlides`:
    - Success invalidates both keys and returns true.
    - Error → notify, returns false.
  - `useDeckEditor.replaceImage`:
    - A File on an image slide dispatches `update {imageUrl}`, and title/caption/audience are unchanged.
    - On a puzzle slide it also patches `puzzle.imageWidth/Height`.
- [ ] **Step 2:** Implement. Run `pnpm test:related` on the touched files, then eslint, `pnpm cycles` and tsc.
- [ ] **Step 3:** Commit `feat(show): copy slides between decks, replace slide image (P6a)`.

---

## Task 6: P6a rendering: fit, focus, Ken Burns, caption style in `SlideFace`/`SlideCaption`

**Files:**
- Modify:
  - `components/show/face/SlideFace.tsx`
  - `components/show/face/SlideCaption.tsx`
  - `components/show/face/show-stage.css`
  - `app/motion.css`
- Test: `components/show/face/__tests__/SlideFace.test.tsx`, `components/show/face/__tests__/motion-keyframes.test.ts`

**Interfaces:** the `SlideFace` props are unchanged. It reads `lookOf(slide)` (Task 4). `SlideCaption({ slide, animated })` is unchanged and reads `lookOf(slide).caption`.

**Decisions:**
- **Image.** `className={look.fit === 'cover' ? 'object-cover' : 'object-contain'}`, plus `style={{ objectPosition: \`${focus.x*100}% ${focus.y*100}%\` }}` only when cover.
- **Ken Burns (Decision for P6a).** Wrap the `<Image>` in `<div className="absolute inset-0 overflow-hidden"><div className={cn('absolute inset-0', kb && !reduced && \`motion-kb-${kb}\`)}>…</div></div>`.
  - The wrapper is the whole stage box, not the image rect. P6b replaces it with `ImageRectFrame` when layers need it.
  - It animates in both `stage` and `canvas` (WYSIWYG). `SlideThumb` does not use `SlideFace`, so the filmstrip stays static.
  - Use `useReducedMotion()`, which turns `SlideFace` into a client component (`'use client'`). Check that `ShowStage` and `SlideCanvas` are already client.
- **`app/motion.css` keyframes.** All run `20s ease-in-out infinite alternate`:
  - `motion-kb-in`: scale 1 → 1.06.
  - `motion-kb-out`: 1.06 → 1.
  - `motion-kb-left`: `scale(1.06) translateX(2%)` → `translateX(-2%)`.
  - `motion-kb-right`: the reverse of left.
  - Classes `.motion-kb-{in,out,left,right}`.
  - Inside the existing reduced-motion block: `animation: none !important`.
- **`SlideCaption`.** Classes come from `look.caption`:
  - `pos`: bottom = `bottom-0 pt-16 pb-8`, top = `top-0 pt-8 pb-16`, center = `inset-y-0 flex flex-col justify-center`.
  - `align`: `text-left`/`text-center`/`text-right`. The body `mx-auto` becomes `ml-0`/`mr-0` accordingly.
  - Scrim: `.show-caption` keeps the scrim gradient. Add a `.show-caption--top` gradient direction, `.show-caption--center` (radial or flat 40%), and `.show-caption--plain` (no background, plus text-shadow for legibility). All of it lives in `show-stage.css`, with no hex: use `--palette-art-shadow`/`--stage-*` vars.

- [ ] **Step 1: Failing tests.**
  - `SlideFace`:
    - With `fit:'cover', focus:{x:.2,y:.8}` the img has the `object-cover` class and `object-position: 20% 80%`.
    - Default → `object-contain`, no `object-position`.
    - `kenBurns:'in'` → an element with `motion-kb-in`.
    - Same with `useReducedMotion` mocked true → no `motion-kb-*`.
    - A text slide with `kenBurns` (legacy data) renders `TextSlideView` with no kb wrapper.
  - `SlideCaption`:
    - `captionStyle:{pos:'top',align:'end',scrim:false}` → classes `top-0`, `text-right` and `show-caption--plain`.
    - Default → `bottom-0 text-center`.
  - `motion-keyframes.test`: the four `@keyframes motion-kb-*` exist, and the reduced-motion block names `.motion-kb-in`.
- [ ] **Step 2:** Implement. Run `pnpm test:related components/show/face/SlideFace.tsx components/show/face/SlideCaption.tsx`, then eslint, tsc and the ui-scale ratchet.
- [ ] **Step 3:** Commit `feat(show): slide fit/focus, Ken Burns, caption style rendering (P6a)`.

---

## Task 7: P6a editor and console UI: inspector "Slide" sections, slide menu, copy dialog, hidden marks, notes in `ShowNowCard`

**Files:**
- Create:
  - `components/show/editor/inspector/SlideFieldsSection.tsx`: today's fields (title/caption/text/puzzle/track/audience), moved out of `SlideInspector`.
  - `components/show/editor/inspector/SlideLookSection.tsx`: fit, focus, Ken Burns, caption position/alignment/scrim. Image slides only.
  - `components/show/editor/inspector/FocusPicker.tsx`
  - `components/show/editor/inspector/SlideNotesField.tsx`: the "Hide during show" switch and notes.
  - `components/show/editor/menu/slide-menu-items.ts`
  - `components/show/editor/menu/SlideMenu.tsx`
  - `components/show/editor/menu/CopySlidesDialog.tsx`
- Modify:
  - `components/show/editor/workspace/SlideInspector.tsx`: compose the sections, menu in the header. Target < 200 lines.
  - `components/show/editor/workspace/SlideFilmstripThumb.tsx`: menu and hidden marks.
  - `components/show/editor/workspace/SlideFilmstrip.tsx`: pass the menu actions.
  - `components/show/editor/SlideDialog.tsx`: pass-through of the new actions.
  - `app/(app)/campaigns/[id]/dm/show/[deckId]/page-client.tsx`: `startShow(slideId?)`, copy dialog state, menu actions.
  - `components/show/stage/ShowDeckStrip.tsx`: hidden marks.
  - `components/show/stage/rail/ShowNowCard.tsx`: notes and hidden badge.
  - `lib/onboarding/whats-new.ts`, `messages/{uk,en}/{show,whatsNew}.json`
- Test:
  - `components/show/editor/menu/__tests__/{slide-menu-items,CopySlidesDialog}.test.tsx`
  - `components/show/editor/inspector/__tests__/{SlideLookSection,FocusPicker}.test.tsx`
  - `components/show/editor/workspace/__tests__/{SlideInspector,SlideFilmstrip}.test.tsx`
  - `components/show/__tests__/{SlideDialog,ShowDeckStrip}.test.tsx`
  - `components/show/stage/rail/__tests__/ShowNowCard.test.tsx`

**Interfaces:**
```ts
// slide-menu-items.ts — one source for thumb ⋯ and inspector header ⋯
export interface SlideMenuActions {
  duplicate(id: string): void; replaceImage(id: string): void;  // opens HiddenFileInput / URL prompt owned by SlideMenu
  startFrom(id: string): void; copyTo(id: string): void; toggleHidden(id: string): void; remove(id: string): void;
  move?(id: string, dir: -1 | 1): void;                           // thumb only (keeps today's move items)
}
export function slideMenuItems(slide: Slide, t: ShowT, actions: SlideMenuActions, opts: { vertical?: boolean; first?: boolean; last?: boolean }): ActionsMenuItem[];
SlideMenu({ slide, actions, position? }: { slide: Slide; actions: SlideMenuActions; position?: { vertical: boolean; first: boolean; last: boolean } })
CopySlidesDialog({ campaignId, source, onClose }: { campaignId: string; source: { deckId: string; slides: Slide[]; slideId: string } | null; onClose(): void })
FocusPicker({ slide, value, onChange }: { slide: Slide; value: { x: number; y: number }; onChange(v: { x: number; y: number }): void })
SlideInspector actions: { dispatch; close; menu?: SlideMenuActions }   // optional: dialog on phones gets it too
```
- Consumes: Task 4 (`SlidePatch`, `duplicate`, `lookOf`, `isImageSlide`), Task 5 (`useCopySlides`, `upload.replaceImage`), Task 1 (auto-select after duplicate), Task 3 (`ShowNowCard`).

**Decisions:**
- **Menu items, in order:**
  1. Duplicate (`Copy`).
  2. Replace image… (`ImageUp`). Hidden for text slides.
  3. Start show from here (`Play`).
  4. Copy to deck… (`CopyPlus`).
  5. Hide during show / Show during show (`EyeOff`/`Eye`).
  6. Move up/down (thumb only, unchanged).
  7. Delete (`Trash2`, destructive, `separatorBefore`).
- **Replace image.** `SlideMenu` owns a `HiddenFileInput` (`accept=SLIDE_FILE_ACCEPT`) and calls `upload.replaceImage(id, file)`. Decision: a file only in P6a. URL replacement is not in the menu, because the inspector already accepts edits and the spec's "FileButton/URL" is satisfied by the file path. Note it for the owner.
- **Start from here.** Calls `startShow(id)` in page-client: save if dirty, `open {deckId, slideId}`, `router.push('/show')`.
- **Copy to deck.**
  - `CopySlidesDialog` is a `ResponsiveDialog hud`. It contains a `SelectField` of the other decks (`useDecks`, excluding the current one) and a checklist of the current deck's slides (`Checkbox` + `SlideThumb` 64×36 + title), with the clicked slide pre-checked.
  - The footer submit button is disabled with no deck or no slides selected.
  - On submit: `if (editor.dirty && !(await editor.save())) return;`, then `copy(targetId, { fromDeckId: deck.id, slideIds })`, then notify `show.slideMenu.copied` with the count and close.
  - A target deck that is full shows its `slideCount` in the option label, and the server error surfaces through notify.
- **Hidden marks.**
  - In the filmstrip thumb and `ShowDeckStrip`: `opacity-50` on the thumb plus an `EyeOff` icon `size-3` (`text-[var(--stage-ink)]`) top-left, with aria `show.slideMenu.hiddenMark`.
  - In `ShowDeckStrip` a hidden slide stays clickable (explicit open shows it, per owner answer 2).
- **Inspector layout (Decision).** No tabs in P6a. Sections stack in the "Slide" panel: fields → "Look" (`hud-label`) → "During the show" (hidden switch + notes). `HudTabs` "Slide | Layers" arrives in P6b with the layers tab.
  - Panel variant: live `update` dispatch as today.
  - Dialog variant: commit on "Done" as today.
  - The local `fields` state stays in `SlideFieldsSection`. `SlideLookSection` and `SlideNotesField` dispatch directly. Exception: notes use the same live/"Done" semantics as the other text fields. Decision: notes go through the same `fields` form state, so dialog cancel discards them.
- **`SlideLookSection` controls:**
  - `fit`: `HudSegmented` with `contain` | `cover` (`show.look.fit.*`).
  - `FocusPicker` (only when cover): a 16:9 `SlideThumb` inside a focusable `div` (`tabIndex=0`, `aria-label`) with `onPointerDown` that sets `{x,y}` from `getBoundingClientRect` (clamp 0..1, round to 3 decimals), and a crosshair dot. Decision: arrow keys move the point by 0.05.
  - Ken Burns: `HudSegmented` with `off|in|out|left|right` (icons `Ban`, `ZoomIn`, `ZoomOut`, `MoveLeft`, `MoveRight` plus aria labels).
  - Caption: `HudSegmented` for position (bottom/top/center) and for alignment (start/center/end), plus `SwitchField` "Scrim".
  - Each control dispatches `update {…}`. The reducer normalises defaults away (Task 4).
- **`ShowNowCard`.**
  - If the current deck slide has `notes`: a `Disclosure` "DM notes" (`show.rail.notes`, `defaultOpen`), `whitespace-pre-wrap text-sm`.
  - If it is `hidden`: `HudPill tone="meta"` "Hidden".
  - Data comes from `deck.slides.find(id === show.slide.id)`, never from `show.slide`, which is scrubbed.
- **whatsNew.** Add the entry `{ id: '2026-12-16-slide-tools', date: '2026-12-16', audience: 'dm' }` at the top of the shown list, with `whatsNew.2026-12-16-slide-tools.{title,body}` in uk and en. Mirror the shape of the neighbouring entries. No help article; if one exists, add an `href` to `/help/dm-scenario-show`.
- **New i18n keys:**
  - `show.slideMenu.{label,duplicate,replaceImage,startFrom,copyTo,hide,unhide,hiddenMark,copied}`
  - `show.copySlides.{title,deck,slides,submit,none}`
  - `show.look.{title,fit.contain,fit.cover,focus,kenBurns.off|in|out|left|right,captionPos.bottom|top|center,captionAlign.start|center|end,scrim}`
  - `show.during.{title,hidden,hiddenHint,notes,notesHint}`
  - `show.rail.{notes,hidden}`
  - `show.validation.{imageOnly,deckTooLarge}` comes from Task 4.

- [ ] **Step 1: Failing tests.**
  - `slide-menu-items`:
    - A text slide has no "replace image".
    - A hidden slide shows "Show during show".
    - The thumb options include move items with the correct disabled state at first/last.
    - Each item calls its action with the slide id.
  - `CopySlidesDialog`:
    - The current deck is not offered.
    - The clicked slide is pre-checked.
    - Submit with a dirty editor calls save first, then `copy` with the checked ids in deck order.
    - Submit is disabled with nothing checked.
  - `SlideLookSection`:
    - Hidden for text and puzzle slides.
    - Choosing cover dispatches `{fit:'cover'}`, and choosing contain dispatches `{fit: undefined, focus: undefined}`.
    - Ken Burns "off" dispatches `kenBurns: undefined`.
  - `FocusPicker`: a pointerdown at 25%/75% of a mocked rect calls onChange `{x:.25,y:.75}`, and ArrowRight adds 0.05, clamped at 1.
  - `SlideInspector`:
    - Toggling "Hide during show" dispatches `{hidden:true}`.
    - The header menu has Duplicate. Clicking it dispatches `{type:'duplicate'}`.
  - `SlideFilmstrip`: a hidden slide's thumb has the `hiddenMark` label.
  - `ShowDeckStrip`: a hidden slide is dimmed and still sends `open` on click.
  - `ShowNowCard`: deck notes are shown and `show.slide` notes are not needed. Render with a scrubbed `show` and a deck that has notes, and the notes text is present.
- [ ] **Step 2:** Implement. Run `pnpm test:related` on the touched files, then eslint, `pnpm cycles`, tsc and the ratchets (props-budget, raw-controls, ui-scale, file-size). Add or update `data-tour` only if a moved element had one (none expected).
- [ ] **Step 3:** Commit `feat(show): slide menu, copy to deck, look and notes in the inspector (P6a)`.

---

## End of branch (controller)

1. Run the full `pnpm test:run` once. Known pre-existing failure: props-budget `FormPageSkeleton` (on main).
2. Run `/simplify` on the P2 + P6a diff with 1 agent.
3. Docs:
   - **`docs/architecture/show.md`** (Ukrainian): the host console layout (rail/bar/sheet, the H key and clean mode, CSS fullscreen hiding); new `Slide` fields; the `hidden` navigation rules; the `scrubSlide` boundary in `toClientShow` (notes and hidden never leave the server; the DM reads notes from the deck); the `copy-slides` route; the "image-only" look fields; Ken Burns and reduced motion.
   - **`docs/architecture/ui-layers.md`:** only if new kit usage sets a precedent. Expected: no change. The stage type-scale exception is already documented.
   - **`docs/STATUS.md`:** P2 and P6a done (not merged). Next is P6b.
4. Ledger: append to `.superpowers/sdd/2026-12-16-show-redesign-plan/progress.md`.

## Live check (Sonnet subagent, `next start`, real local DB)

Use DM and player accounts (`reference-test-accounts`) at the same time, in separate browser profiles. Run each combination: widths 1280, 1920 and 390; tavern and parchment; uk and en.

**Editor (Task 1):**
- [ ] With 15+ slides the rail scrolls, and the "+ add" tile stays visible at the bottom (≥1024) or the end edge (<1024).
- [ ] Dropping 3 files onto the tile adds them. The last one is selected and scrolled into view.
- [ ] Duplicating a slide near the top scrolls to the copy.

**P2:**
- [ ] DM at 1920: rail on the right ("On screen", next preview, world, sounds), bar under the stage (filmstrip, big Next, Curtain gold when pressed, End separated, with confirm).
- [ ] DM at 1280: same, with a narrower rail. DM at 390: sticky compact bar, "Console" opens a bottom sheet with a grid deck strip.
- [ ] H toggles clean mode, and it persists across reload. The chrome button does the same.
- [ ] Fullscreen hides the console. End's confirm still appears in fullscreen.
- [ ] Player view (P): no console. The player window shows no console markup and the stage syncs over Pusher.
- [ ] `ShowBattleCall` has no glow. The dice panel matches the palette (parchment too).
- [ ] The scenario page dock (`ScenarioShowDock`) looks and works as before.

**P6a:**
- [ ] The slide menu works from both the thumb and the inspector: duplicate, replace image (caption kept), start from here (opens `/show` on that slide), copy to another deck (target shows the copies), hide.
- [ ] A hidden slide is dimmed in the filmstrip and the console strip. Next/Prev skip it for the player. An explicit click in the strip shows it.
- [ ] Notes appear in the DM's `ShowNowCard`. In DevTools → Network on the player and on the DM `/show` page, the `GET /show` and `POST /show` responses and the Pusher frames contain no `notes` and no `hidden`.
- [ ] Cover with focus: the image fills and the focus point stays in frame. Ken Burns moves slowly; with OS reduce motion it is static. Caption top/center/end and scrim off are legible in tavern and parchment.
- [ ] Clean up the test decks and slides.

## Self-review notes

- **Spec coverage:**
  - P2 signatures: Tasks 2 and 3.
  - P6a scope in §7: §1.1 in Task 4; §1.4 `SlidePatch`/`sameSlideContent`/`duplicate` in Task 4; §2 notes/hidden/`nextImageUrl` in Task 4; §4 items 1 and 9 in Task 6; §5 menu, `CopySlidesDialog`, route and inspector "Slide" in Tasks 5 and 7; §6 notes in Task 7.
  - Parked items: M2 and I2 in Tasks 2 and 3.
- **Not in scope:** layers, `layers/visibility.ts`, `HudTabs` "Layers", `deck-files` overlay URLs (P6b+).
