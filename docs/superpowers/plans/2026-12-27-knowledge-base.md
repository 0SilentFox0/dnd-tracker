# Knowledge Base and Quick Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `/help` into a complete, searchable knowledge base (110 articles, 130 screenshots) with a ⌘K / Ctrl+K search window on every screen.

**Architecture:** The existing help registry (`lib/onboarding/help`, skeleton in TS, texts in `messages/*/help.json`) grows areas, page patterns, keywords, screenshots and key tables. A pure ranking function searches the texts in the browser; they load on first use. One root-level key listener opens a lazily loaded dialog; access to screens comes from the campaign rail already on the page. Playwright captures English screenshots with frame coordinates.

**Tech Stack:** Next.js 16, React 19, next-intl 4, TanStack Query, Radix Dialog, Vitest, Playwright, sharp. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-27-knowledge-base-design.md` (article list: section 6). Author material: `docs/superpowers/specs/assets/knowledge-base/inventory-*.md`.

## Global Constraints

- Branch `feat/knowledge-base`; commit as the configured git user; never push without the owner's explicit "yes".
- Texts in `uk` and `en`; screenshots only from the `en` interface. Address the reader the way existing articles do.
- Do not describe admin pages. Do not list individual skills or spells: describe the card and the detail fields.
- Core code names no system or module (`system-literals` ratchet). System articles live in `systems/<id>/meta.ts`.
- `components/**` and `app/**` never import `@/lib/api/*` or call `fetch`. New comments in English, minimal.
- Slugs of existing articles do not change; `player-reference` is removed and redirects to `/help`.
- Exactly 3 results in the window; `help.json` must not enter any route's initial JS.
- Screenshots: ≤ 80 KB target each, ≤ 12 MB total. Only the demo copy and a fresh local Grim campaign: local Pusher is shared with production.
- **Tests are written with each task but run once, in Task 14** (owner's rule). Until then only `pnpm exec eslint --fix <touched files>` and `pnpm exec tsc --noEmit`. One final Opus review, no per-task reviews.

## Review Focus

1. ⌘K pressed on a Cyrillic layout (`e.key === 'л'`, `e.code === 'KeyK'`) opens the window (Task 4).
2. Esc with the window over an open battle drawer or dialog closes only the window (Task 4).
3. ⌘K inside the scenario rich-text editor opens the window and leaves the text and selection unchanged (Task 4).
4. A query with a different case ending or apostrophe («закляттям», «п’ять» / «п'ять») still finds the article (Task 2).
5. Leaving a campaign for `/profile` removes "Open" for campaign screens instead of linking to the previous campaign (Task 3).

---

## Part A: search on the existing articles

### Task 1: Registry shape

**Files:**
- Modify: `lib/onboarding/types.ts`, `lib/onboarding/help/index.ts`, `lib/utils/rules/systems/meta.ts` (next to `whatsNew`), `messages/{uk,en}/help.json`, `messages/{uk,en}/onboarding.json`, `next.config.*` (`redirects`)
- Create: `lib/onboarding/help/areas/<area>.ts` for the 12 areas; delete `dm.ts`, `player.ts` after moving their articles
- Test: `lib/onboarding/__tests__/help-skeleton.test.ts`

**Produces:**

```ts
export const HELP_AREAS = ['start','campaign','hero','battle','maps','world',
  'libraries','scenario','media','rules','ai','account'] as const;
export type HelpArea = (typeof HELP_AREAS)[number];

export type HelpBlockDef =
  | { kind: 'p' } | { kind: 'list'; count: number } | { kind: 'link'; href: string }
  | { kind: 'shot'; id: string } | { kind: 'keys'; keys: string[] };

export interface HelpArticleDef {
  slug: string; area: HelpArea; audience: OnboardingAudience;
  pages?: string[];                          // '/campaigns/[id]/dm/battles'
  open?: { rail: string } | { href: string };
  related?: string[];
  sections: { blocks: HelpBlockDef[] }[];
}
// SystemMeta: help?: readonly HelpArticleDef[]
export const HELP_ARTICLES: HelpArticleDef[]; // core areas, then SYSTEM_META help
export const getHelpArticle: (slug: string) => HelpArticleDef | undefined;
export const helpSystemOf: (slug: string) => SystemMeta | undefined;
```

- [ ] Move the 28 kept articles to area files, set `area`, `pages`, `open`, `related`; remove `player-reference` and add the redirect `/help/player-reference` → `/help` (permanent).
- [ ] Add `keywords` (comma-separated, both languages) to each article in both JSON files; add `ui.areas.<area>` labels to `onboarding.json`.
- [ ] Extend the skeleton test: node keys are `keywords, sections, summary, title`; `keys` blocks have `i0..iN` matching `keys.length`; `shot` blocks are strings; slugs unique; every `related` slug exists; every `open.rail` is a key of `DM_DASHBOARD_SECTIONS`/`PLAYER_DASHBOARD_SECTIONS` or one of `overview, journal, world, compendium`; `uk` and `en` keep identical shapes.
- [ ] Commit `refactor(help): areas, pages and keywords in the article registry`.

### Task 2: Ranking

**Files:** Create `lib/utils/help/{search,index}.ts`; Test `lib/utils/help/__tests__/search.test.ts`

**Produces:**

```ts
export interface HelpDoc { slug: string; title: string; keywords: string; summary: string;
  headings: string[]; body: string; audience: OnboardingAudience; area: HelpArea; pages: string[] }
export interface HelpHit { slug: string; score: number; snippet: { before: string; match: string; after: string } | null }
export function buildHelpDocs(texts: Record<string, unknown>, articles: HelpArticleDef[]): HelpDoc[];
export function searchHelp(docs: HelpDoc[], query: string, role?: OnboardingRole): HelpHit[]; // sorted, unlimited
export function docsForPath(docs: HelpDoc[], pathname: string, role?: OnboardingRole): HelpDoc[]; // max 3
```

Rules: normalise with `normalizeSearchText`; split on spaces; every word must match some field (word start, or substring for words ≥ 3 letters). Per word take the best field: title 100, keywords 60, summary 30, headings 20, body 5; ×1.5 at a word start. Exact title first. ×1.2 when `audience` is `role` or `all`. Ties keep registry order. No hits → retry with the last 2 letters cut from words ≥ 5 letters. `docsForPath` turns `[x]` into `[^/]+` and prefers the most specific pattern; it falls back to `dm-quickstart` / `player-quickstart`.

- [ ] Write tests: title beats body; two words must both match; «закляттям» finds «закляття»; `п’ять` equals `п'ять`; «fog» finds a Ukrainian article through keywords; role boost breaks a tie; blank query → `[]`; no hits → `[]`; regex characters `(`, `[`, `\` do not throw; snippet surrounds the match; `docsForPath('/campaigns/x/dm/battles')`.
- [ ] Implement; commit `feat(help): ranked search over help articles`.

### Task 3: Texts, campaign context and stores

**Files:**
- Create: `lib/api/help.ts`, `lib/hooks/help/{keys,useHelpTexts,useHelpSearch,useHelpOpen,campaign-nav,search-window,index}.ts`
- Modify: `components/layout/CampaignRailFrame.tsx`, `app/(app)/campaigns/[id]/layout.tsx` (pass `isDM` in `rail`)
- Test: `lib/hooks/help/__tests__/{campaign-nav,useHelpOpen}.test.tsx`

**Produces:**

```ts
// lib/api/help.ts: static import per locale, so only the chosen file loads
export const helpApi = { texts: (l: Locale) => l === 'uk' ? import('@/messages/uk/help.json') : import('@/messages/en/help.json') };
export function useHelpTexts(enabled: boolean): { docs: HelpDoc[]; t: Translator | null; isError: boolean; retry(): void };
export function useHelpSearch(query: string, enabled: boolean): { hits: HelpHit[]; docs: HelpDoc[]; suggested: HelpDoc[]; status: 'loading'|'error'|'ready'; retry(): void };
export function useCampaignNav(): { groups: RailGroup[]; isDM: boolean } | null;
export function usePublishCampaignNav(nav: { groups: RailGroup[]; isDM: boolean }): void; // clears on unmount
export function useHelpOpen(article: HelpArticleDef): string | null; // href or null
export const searchWindow: { open(): void; close(): void; toggle(): void }; export function useSearchWindowOpen(): boolean;
```

Query: `staleTime: Infinity`, key `helpKeys.texts(locale)`. `t` = `createTranslator` over `{ help: texts }`. `useHelpOpen`: `href` → as is; `rail` → the matching `railLeaves(groups)` href, else `null`.

- [ ] Tests: nav is `null` after unmount; `rail: 'maps'` gives `null` when the leaf is missing and the href when present; `href` works without a campaign.
- [ ] Implement; commit `feat(help): lazy help texts and campaign screen links`.

### Task 4: Search window and hotkey

**Files:**
- Create: `components/help/search/{HelpSearchGate,HelpSearchDialog,HelpSearchResults,HelpSearchArticle,HelpSearchButton}.tsx`, `lib/hooks/help/useSearchHotkey.ts`
- Modify: `components/layout/root-document.tsx` (gate inside `ConfirmProvider`), `components/layout/header/HeaderActions.tsx` (button in `primary`), `components/battle/scene/layout/SceneShared.tsx` (button before `BattleSettingsButton`), `messages/{uk,en}/common.json` (`helpSearch.*`)
- Test: `components/help/search/__tests__/HelpSearch.test.tsx`

**Consumes:** Tasks 2–3; `matchesChord(e, 'Mod-k')`, `hotkeyLabel('Mod-k', mac)`.

Decisions:

- `useSearchHotkey` registers one `window` capture listener at root mount, before any panel's own listener. ⌘K: `preventDefault`, `stopImmediatePropagation`, toggle; ignore `e.repeat`. Esc while open: same, close. That is what keeps panels underneath open.
- Gate returns null on `AUTH_SCREENS` and `/dm/print`; it loads the dialog with `next/dynamic` only after the first open.
- Dialog: `Dialog` + `DialogPortal container={document.fullscreenElement ?? undefined}` + `DialogOverlay` + `DialogPrimitive.Content`, all at `z-[110]` (highest in the app is 100). Desktop: top third, `max-w-xl`; phone: full screen. Wrap in `HudPortalClassProvider value={HUD_SURFACE}`; solid background.
- Input `role="combobox"` with `aria-controls`, `aria-expanded`, `aria-activedescendant`; results `role="listbox"`. First hit is active. No debounce: the data is local.
- Views: results ↔ article (`HelpArticleView`), kept in local state and reset on close. In the article: "Back", "Full page" (`/help/<slug>`), "Open screen" when `useHelpOpen` gives an href. Links close the window on click.
- "Show all (N)" → `/help?q=<encoded>`, only when N > 3.

- [ ] Tests: opens from a focused `textarea`; opens with `{ key: 'л', code: 'KeyK' }`; second ⌘K closes; 5 matches show 3 options and "Show all (5)"; ↓ Enter opens the second article inside the window; Esc closes it while a sibling `useEscape(true, spy, { capture: true })` mounted later is not called; no "Open screen" without campaign nav; load error shows "Retry"; a `contenteditable` keeps its content.
- [ ] Implement; commit `feat(help): ⌘K search window on every screen`.

### Task 5: The knowledge base page

**Files:**
- Modify: `app/(app)/help/page.tsx`, `app/(app)/help/[slug]/page.tsx`, `components/onboarding/HelpArticleView.tsx`, `messages/{uk,en}/{common,onboarding}.json` (Довідка → База знань / Knowledge base)
- Create: `components/help/{HelpBrowser,HelpAreaList,HelpArticleFooter,HelpKeys}.tsx`
- Test: `components/help/__tests__/HelpBrowser.test.tsx`, extend `HelpArticleView.test.tsx`

`HelpBrowser` (client) takes server-translated rows `{ slug, area, audience, title, summary, system? }[]`, `initialQuery`, `initialRole: 'all'|'dm'|'player'`. Empty query → articles by area; otherwise the full `useHelpSearch` list. Reads `?q=` once, writes it with `history.replaceState`. `HelpArticleFooter`: "Open", related articles. `HelpKeys`: a two-column table with `hotkeyLabel`. Area cards follow the restrained HUD style: no decorative backgrounds, gold only for meaning.

- [ ] Tests: role filter hides the other role's articles and keeps `all`; `?q=` pre-fills; keys render `⌘K` on Mac and `Ctrl+K` elsewhere.
- [ ] Implement; commit `feat(help): the knowledge base page`.

**Checkpoint A:** `next build && next start`, open in the browser: ⌘K on the dashboard, in a battle, on the world map, in the scenario editor, at phone width. Show the owner before writing 82 articles. Part A may merge to local `main` alone.

### Task 5b: Its own page and sidebar icon (owner's request, 2026-12-28)

The knowledge base leaves the account menu and becomes a section of its own.

**Files:**
- Modify: `app/(app)/help/{layout,page}.tsx`, `app/(app)/help/[slug]/page.tsx`, `components/hud/shell/{SideRail,BottomBar,rail-types}.tsx`, `components/layout/CampaignRailFrame.tsx`, `app/(app)/campaigns/[id]/layout.tsx` (label), `lib/constants/campaign/rail-icons.ts`, `components/layout/account/{profile-menu.ts,AccountShell.tsx}`, `components/layout/game-shell-route.ts`, the links in `components/help/**`
- Create: `app/(app)/campaigns/[id]/help/page.tsx`, `app/(app)/campaigns/[id]/help/[slug]/page.tsx`, shared server views in `components/help/`, `lib/hooks/help/useHelpHref.ts`
- Test: `SideRail`, `BottomBar`, `AccountShell` and `useHelpHref` tests

Decisions:

- Sidebar: an item in the bottom block of `SideRail`, above Settings, for DM and player, with its own `react-icons/gi` icon that no other section uses (not `GiBookshelf`, `GiSpellBook`, `GiRuleBook`, `GiNotebook`, `GiBookAura`). Active on `/campaigns/[id]/help/**`. On phones it is in the "More" sheet of `BottomBar`.
- It is not a `RailGroup` leaf: those are campaign sections, and `open.rail`, `campaignNav` and the dashboard read them.
- `/campaigns/[id]/help` and `/campaigns/[id]/help/[slug]` render the same views as `/help` inside the campaign rail, so the menu and the "Open" buttons stay. `/help/**` keeps working outside a campaign; no redirects between them.
- `useHelpHref(slug?, query?)` gives the campaign address when `useCampaignNav()` is set, otherwise `/help...`. `CampaignNav` gets the campaign id for that. Links inside help (list rows, related, "Full page", "Show all", back link, `link` blocks to `/help/...`) use it.
- `/help` drops `AccountShell` for a full-width layout: search and role filter on top, areas in a responsive grid (1 / 2 / 3 columns), a readable text width in articles. `HelpSettings` stays at the bottom.
- `AccountShell` no longer lists the knowledge base; the profile dropdown keeps its link, the only entry outside a campaign besides ⌘K.
- `docsForPath` finds nothing for the help pages themselves and falls back to the quick start: fine.

- [x] Write the tests: the item is there for both roles and active on a help page; the account menu has no such item; `useHelpHref` in and out of a campaign.
- [x] Implement; commit `feat(help): the knowledge base is its own section with a sidebar icon`.
- [x] Checkpoint: `next build && next start`, look at it with the owner: rail collapsed and expanded, player role, phone, Ukrainian, light theme.

### Task 5c: Area cards with art, like the Rules dashboard (owner's request, 2026-12-28)

The knowledge base home shows one picture card per area, in the look of `/campaigns/[id]/dm/rules`; a card opens the area with its articles.

**Files:**
- Create: `components/hud/ArtCard.tsx` (shared card), `components/help/HelpAreaCard.tsx`, `components/help/HelpAreaView.tsx`, `lib/constants/platform/help-areas.ts` (accent per area), `public/help-art/<id>.webp`
- Modify: `components/rules/builder/{GroupCard,RuleGroupArt,frame}.tsx`, `components/help/{HelpBrowser,HelpAreaList,HelpHomeView,HelpArticlePageView}.tsx`, `lib/utils/help/href.ts`, `messages/{uk,en}/common.json` (`helpSearch.areaHints.*`, article count)
- Test: `ArtCard`, `HelpBrowser` and `href` tests; the existing `GroupCard` tests keep passing

Decisions:

- Art prompts: `docs/superpowers/plans/2026-12-28-help-art-prompts.md`; the owner generates the 12 pictures. Convert to WebP 1600×1200, ≤ 250 KB each. An area without a file shows the accent gradient only, never a broken image and never another section's art.
- Reuse, do not copy: the art with its mask, the frame, the title style and the 44.444% ratio come out of `RuleGroupArt`/`GroupCard`/`frame.ts` into a shared `components/hud` card; Rules and help both use it. `/dm/rules` must look the same afterwards.
- Card: picture on the left, area name, one-line hint (max 2 lines), pill with the number of articles for the chosen role, chevron. Grid 1 / 2 / 3 columns at `md` / `xl`, `HELP_AREAS` order. An area with no articles for the role is hidden.
- Area view is `?area=<id>` on the same page (home and campaign), not a new route: `/help/[slug]` is taken by articles. Real links, so Back, reload and sharing work; an unknown id shows the home. It has a back link, the art in the header, the title, the hint and the area's articles as `HelpRowLink` rows; the role filter keeps working.
- Links go through `useHelpHref`/`HelpLink`, so the campaign sidebar stays. Search is unchanged and wins over `area` while there is a query. The article page's back link leads to its area.
- `HelpSettings` stays at the bottom of the home view only.
- Budgets: `/help` ≤ 376 KB, `/campaigns/[id]/help` ≤ 446 KB. Pictures through `next/image` with `sizes`.

- [ ] Write the tests: a card links to its area and counts articles for the role; `?area=` shows only that area; unknown area falls back; missing art renders the gradient.
- [ ] Implement; commit `feat(help): area cards with art`.
- [ ] Checkpoint: build, look at it with the owner next to `/dm/rules`: dark and light theme, 390 px, 1440 px, player role, Ukrainian, home outside a campaign.

## Part B: screenshots

### Task 6: Capture tool

**Files:**
- Create: `lib/onboarding/help/shots.ts`, `lib/onboarding/help/shots.generated.json`, `scripts/help/{shots,fixtures,capture}.ts`, `components/help/HelpShot.tsx`
- Modify: `package.json` (`help:shots`), `components/onboarding/HelpArticleView.tsx`
- Test: `lib/onboarding/__tests__/help-shots.test.ts`, `components/help/__tests__/HelpShot.test.tsx`

**Produces:**

```ts
export interface ShotDef { id: string; fixture: 'demo' | 'grim'; role: OnboardingRole;
  path: string;                      // '/campaigns/{id}/dm/world'; {battleId} etc. from the fixture
  steps?: ({ click: string } | { press: string } | { waitFor: string } | { hover: string })[];
  target: string | null;             // data-tour value or a CSS selector; null = whole screen
  viewport?: 'desktop' | 'phone' }   // 1440×900 | 390×844
export interface ShotMeta { width: number; height: number; box: { x: number; y: number; w: number; h: number } | null } // percent
```

- `fixtures.ts`: refuses a non-local `DATABASE_URL` through `assertSeedTarget`; uses `ensureDemoCopy`; creates "Help screenshots (Grim)" from template `grim-d100` when missing; signs in with the test accounts from local env. No credentials in the repo.
- `capture.ts`: cookie `NEXT_LOCALE=en`, `reducedMotion: 'reduce'`, wait for fonts and images, read the target box, fail with the shot id if it is missing or outside the frame, `sharp` → WebP quality 80. `pnpm help:shots a b` redoes only those ids.
- `HelpShot`: `<figure>`, `next/image`, frame positioned in percent, click opens a large view.
- [ ] Tests: every `shot` block has a def, a file and metadata; no orphan files or defs; total ≤ 12 MB; frame style uses the percentages.
- [ ] Prove it on three shots: `battle-dm-tools`, `world-toolbar`, `sheet-overview`. Look at the images. Commit `feat(help): screenshot capture and framed figures`.

### Task 6c: Readable articles, sharp screenshots (owner's request, 2026-12-28)

- [x] **Full width and larger text.** The article page (`/help/[slug]`, home and campaign) uses the full content width, like the knowledge base home, instead of `HudPage width="narrow"` (`HelpArticlePageView`). Text goes up from `text-sm` to at least `text-base`/`text-lg`, headings and captions with it (`HelpArticleView`, `HelpShot`). The ⌘K window renders the same `HelpArticleView`: it must still fit there. Look at it at 1440, 1920 and 390 px; if full-width lines are hard to read, keep the container full and place text and shot side by side.
- [x] **Sharp screenshots.** Cause, read from the code: the capture runs at 1x (`scripts/help/capture.ts` sets no `deviceScaleFactor`; whole screen 1440 px, crop 960 px), a Retina screen needs twice that, and the picture is compressed twice (WebP 80, then `next/image` at the only allowed quality 75). Capture at `deviceScaleFactor: 2`, keep `ShotMeta` width/height in CSS pixels so `maxWidth` still works, raise WebP quality, fix `sizes` for the new width and for the zoom, and serve the shots without the second lossy pass (`unoptimized`, or a higher entry in `images.qualities`). Files grow: set a new total limit in `help-shots.test.ts` after measuring and tell the owner the number. Compare one shot with the live screen before re-shooting all 95.
- [x] Re-shoot all: `pnpm help:shots` against a fresh local build. The session is in `.help-shots/auth.json`; if it expired, ask the owner to run `pnpm help:shots --login` (opens ordinary Chrome; this rewritten path was never run end to end).
- [x] Budget: `/campaigns/[id]/help/[slug]` is at 443 of 444 KB.

### Task 6d: Tails

- [x] `?area=maps` by URL says "no articles for this role" although there are none at all.
- [x] "Open screen" is missing on player-character-sheet and player-rule-book for the DM, and on campaign-call, player-battle, dm-world, dm-soundboard.
- [x] `hotkeyLabel` shows Escape as ESCAPE.
- [x] Shots do not zoom in the ⌘K window (Esc would close the whole window).
- [x] Skipped shots: list with reasons in `.superpowers/sdd/2026-12-27-knowledge-base/task-6-report.md`. Stage the ones a fixture can reach (Grim hero, level-up, unseen acquaintance, player notes); leave calls and AI providers.
- [x] Battle at 1440 px: the initiative track covers "Next turn". Not from this branch, visible in the shots: fix before the re-shoot.
- [x] Not a tail: players may read DM articles, the owner confirmed it.

### Task 6e: Merge into local main (owner said yes on 2026-12-28, after 6c and 6d; no push)

- [ ] Merge `main` first (it was 42 commits ahead on 12-28 and already holds `feat/rules-actions`). Known conflicts: `lib/onboarding/help/dm.ts` (deleted here, changed in main: carry main's change into `help/areas/*`) and `messages/{uk,en}/help.json` (block numbers shifted here because of the shots). Re-check the rules articles and their shots against main's screens.
- [ ] `/simplify` with one agent, then once: `pnpm test:run`, `pnpm test:ratchets`, `tsc`, `pnpm lint:dirs --changed main`, build, route JS budgets. None of this branch's tests has ever been run.
- [ ] Final Opus review, fixes, live check, `docs/architecture/onboarding.md` and `docs/STATUS.md`, What's new entry from Task 14. Then merge. Spec and plan stay active: Tasks 7-14 (new articles) follow on a new branch.

## Part C: articles

Shared recipe for Tasks 7–12. One implementer per task; the rows are the spec's section 6 tables.

1. Read the inventory rows and **open the named component** for each claim; "(?)" items are confirmed in code or left out.
2. Skeleton: *what it is* → *where to find it* → *how to use it* → shot → limits (plan, module) if any. 2–5 sections, short sentences, exact UI labels from `messages`.
3. Set `pages`, `open`, `related` (2–4), `keywords` (8–15 words, uk + en, include what a newcomer would type).
4. Write `uk`, then `en` as a real translation using the English UI labels.
5. Add shot defs, add `data-tour` where a target has no stable selector, run `pnpm help:shots <ids>`, view every image.
6. Existing articles in the area: check against code, fix what is stale.

- [ ] **Task 7: Battle and battle maps** (21 + 4 articles). `grim-battle` goes to `systems/wfrp/meta.ts`. Commit `docs(help): battle and map articles`.
- [ ] **Task 8: World map** (9). Commit `docs(help): world map articles`.
- [ ] **Task 9: Libraries** (16). Fixed sections: "На картці / On the card", "У деталях / In the details" (tab by tab), "Пошук, групи й дії / Search, groups and actions". `library-careers`, `library-artifact-sets`, `library-skills`, `library-skill-trees` go to their modules' `meta.ts`. `ability-editor` was not inventoried: read `components/abilities` first. Commit `docs(help): library articles`.
- [ ] **Task 10: Hero** (11). `grim-hero` goes to `systems/wfrp/meta.ts`. Level-up and quiz steps were only skimmed in the inventory: read them. Commit `docs(help): hero articles`.
- [ ] **Task 11: Scenario, show, media** (10 + 4). Commit `docs(help): scenario, show and sound articles`.
- [ ] **Task 12: Start, campaign, AI, account** (5 + 12 + 4 + 6). `hotkeys` uses `keys` blocks, one section per screen, from the inventory tables. Commit `docs(help): campaign, AI and account articles`.
- [ ] **Task 13: Rules** (8), after `feat/rules-actions` reaches local `main`: merge `main` first. If it is not merged by then, stop and ask the owner. Commit `docs(help): rules articles`.

## Part D: finish

### Task 14: Coverage, docs, verification

**Files:** Create `lib/onboarding/__tests__/help-coverage.test.ts`; Modify `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`, `docs/architecture/onboarding.md`, `docs/STATUS.md`, `CLAUDE.md` (Onboarding line: a user-facing feature adds or updates its help article)

- [ ] Coverage test: collect `app/(app)/**/page.tsx`, drop route groups `(x)`, require each in some article's `pages` or in `EXCLUDED: Record<string, string>` (path → reason): `admin/**`, `ops`, `dev/**`, `[...missing]`, `dm/npc-heroes`. `dm/system/[section]/[[...rest]]` counts once; each section contributed by a system needs its own article.
- [ ] Add the What's new entry (`href: '/help'`, audience `all`): "⌘K finds any feature".
- [ ] Run `/simplify` on the branch diff with one agent, then once: `pnpm test:run`, `pnpm test:ratchets`, `pnpm exec tsc --noEmit`, `pnpm lint:dirs --changed main`, `pnpm build`. Check route JS budgets and that the gzipped `help.json` is ≤ 100 KB; if larger, split bodies from the index as the spec says.
- [ ] Live check on `next start` with the DM and player test accounts: the Review Focus list, ten random articles with their "Open" buttons, a Grim campaign, phone width. Then ask the owner whether a preview deploy is wanted.
- [ ] Final Opus review of the branch; fix findings; `git mv` spec, assets and plan to `docs/archive/superpowers/` in the merge commit.
