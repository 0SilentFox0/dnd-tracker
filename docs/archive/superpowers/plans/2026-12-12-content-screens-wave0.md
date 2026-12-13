# Content screens redesign, wave 0 (catalog shell + skills list) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the shared catalog shell (stats banner, toolbar, rail, row) and move the skills list onto it in the V2 reference style.

**Architecture:** New neutral components in `components/common/catalog/` (layer `common`: no domain types, no `systems/*`, no `abilities` imports). The skills list composes them: `SkillsList` → `CatalogShell` + `GroupRail` + existing `SkillGroupAccordion`, whose items now render `SkillRow` (built on `CatalogRow`) instead of `SkillCard`. `SkillCard` stays for the print page and the system UI kit.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, next-intl, Vitest + Testing Library (happy-dom), Tailwind with `hud-*`/`ds-*` tokens.

**Spec:** `docs/superpowers/specs/2026-12-12-content-screens-redesign-design.md`

## Deviations from the spec (found while reading code)
- **No `FlowChips`.** `AbilityFlowList` (`components/abilities/flow/AbilityFlow.tsx`) already renders the WHEN/IF/THEN/LIMIT chips, and `common` may not import `abilities`. The domain row passes it as the `details` slot.
- **`LevelTrack` moves to wave 2** (first consumer: careers). YAGNI for wave 0.
- **`SkillCard` is not rewritten:** `app/(app)/campaigns/[id]/dm/print/skills/page-client.tsx` uses it with `printMode`, and `scripts/shared/ui-layers.mjs:27` lists it in `SYSTEM_UI_KIT`. The menu logic is extracted so `SkillCard` and `SkillRow` share it.

## Global Constraints
- Imports only go down (`docs/architecture/ui-layers.md`); `common` may import `ui`, `hud`, `common`, `lib/constants`, `lib/hooks/common`, `lib/utils/{common,text}`. Alias `@/…`, never `../../`.
- Components/`app/**` never import `@/lib/api/*` or call `fetch`; logic lives in hooks. No inline query-key arrays.
- No hex colours; tokens only (`hud-*`, `ds-panel`, `ds-inset`, `text-hud-accent-fg`). Min text 12px. Gold = accent only; crimson only for danger.
- New UI strings in `messages/uk/skills.json` AND `messages/en/skills.json`; no Cyrillic in code or code comments; comments minimal (one line, only for non-obvious "why").
- Egress: no new requests; banner stats derive from the already loaded list.
- Tests: do not run the full suite per step; use `pnpm test:run <file>` / `pnpm test:related`. One full `pnpm test:run` in Task 5.
- Lint per folder: `pnpm exec eslint --fix <files>`; never repo-wide.
- Work in the worktree `/Users/silentfox/Work/dnd-tracker-content-redesign` (branch `feat/content-screens-redesign`). Do not touch `/Users/silentfox/Work/dnd-tracker`.

## Review Focus
- Zero skills / skills without `abilitySummary` (undefined) → stats are `0`, no crash (Task 2 test).
- Selected rail group vanishes (search narrows it, last skill deleted) → falls back to "all", never an empty page (Task 2 test).
- The ungrouped group shows the translated "ungrouped" label in rail and list, not the raw key (Task 4 test).
- Read-only viewer (`useCanEditContent() === false`) sees no actions menu and no Edit break (Task 3 test).
- Very long skill name/description in a narrow row truncates instead of overflowing (Task 3 test asserts `truncate`/`min-w-0`).

---

### Task 1: Catalog primitives

**Files:**
- Create: `components/common/catalog/CatalogBanner.tsx`, `CatalogRow.tsx`, `CatalogShell.tsx`
- Test: `components/common/catalog/__tests__/catalog.test.tsx`

**Interfaces:**
- Produces:
```ts
export interface CatalogStat { key: string; icon: ReactNode; value: number | string; label: string }
export function CatalogBanner(p: { stats: CatalogStat[]; art?: ReactNode }): JSX.Element
export interface CatalogRowProps {
  icon: ReactNode; title: string; eyebrow?: string; description?: string;
  details?: ReactNode; aside?: ReactNode; action?: ReactNode; accent?: string; className?: string;
}
export function CatalogRow(p: CatalogRowProps): JSX.Element
export interface CatalogShellProps {
  title: ReactNode; subtitle?: ReactNode; actions?: ReactNode;
  stats?: CatalogStat[]; art?: ReactNode; toolbar?: ReactNode; hint?: ReactNode;
  rail?: { label: string; node: ReactNode };
  width?: 'page' | 'list' | 'narrow' | 'wide'; // default 'wide'
  children: ReactNode;
}
export function CatalogShell(p: CatalogShellProps): JSX.Element
```

- [ ] **Step 1: Write the failing tests** (`// @vitest-environment happy-dom`, `render` from Testing Library, no mocks needed: these components use no hooks/intl):
  - Banner: renders each `value` with its `label`; without `art` renders no element with `data-slot="catalog-art"`; with `art` renders it.
  - Row: renders title, eyebrow, description, `details`, `aside`, `action`; title element has class `truncate`; the body wrapper has `min-w-0`; omitted optionals render nothing (no empty `<p>`).
  - Shell: with `stats` renders the banner, without → none; `toolbar` and `hint` render; with `rail` renders `<nav aria-label="Rail">` containing the node, without `rail` no `nav`; `title`/`subtitle`/`actions` render in the header.
- [ ] **Step 2:** `pnpm test:run components/common/catalog/__tests__/catalog.test.tsx` → FAIL (modules missing).
- [ ] **Step 3: Implement.** Decisions:
  - `CatalogBanner`: `<div role="group">` inside the header; stats in a `flex flex-wrap` row, each `<div><span class="hud-num hud-stat text-hud-ink">{value}</span><span class="hud-label">{label}</span></div>` with the icon in `text-hud-accent-fg`; background `ds-inset` plus a gradient `bg-gradient-to-r from-hud-panel to-transparent`; `art` is `absolute inset-0 -z-0 opacity-40` with `data-slot="catalog-art"` and a gradient scrim so text stays readable. No hex values.
  - `CatalogRow`: `HudCard` (from `@/components/hud/page`) with `accent`; grid `grid-cols-[auto_minmax(0,1fr)_auto]` on `sm`, stacked on mobile. Body `min-w-0`: eyebrow (`hud-label`), title `<h3 className="hud-sc truncate text-base text-hud-ink">`, description `line-clamp-2 text-sm text-hud-muted`, `details` below. Right column: `aside` (menu) above `action`.
  - `CatalogShell`: `HudPage width={width}` → `HudPageHeader title subtitle actions` with children `{stats?.length ? <CatalogBanner stats art/> : null}{toolbar}` → `hint` → body. Without rail render `children` in `<div className="min-w-0 space-y-3">`; with rail copy the `UnitCatalog` layout: `lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] gap-6`, rail wrapped in `<nav aria-label={rail.label} className="ds-panel rounded-xl p-2 lg:sticky lg:top-[calc(var(--shell-header-h)+16px)] lg:self-start">`.
- [ ] **Step 4:** run the test → PASS. `pnpm exec eslint --fix components/common/catalog`, `pnpm cycles`.
- [ ] **Step 5: Commit** `feat(catalog): shared catalog shell, banner and row`.

### Task 2: Skills list data (stats, rail selection)

**Files:**
- Create: `lib/utils/skills/catalog-stats.ts`, test `lib/utils/skills/__tests__/catalog-stats.test.ts`
- Modify: `systems/skilltrees/hooks/useSkillsList.ts`; test in `systems/skilltrees/hooks/__tests__/` (extend the existing `useSkillsList` test if present, else create `useSkillsList.test.tsx` mirroring `useMainSkillsList.test.tsx`)

**Interfaces:**
- Produces:
```ts
export interface SkillCatalogStats { skills: number; categories: number; effects: number }
export function skillCatalogStats(skills: Skill[]): SkillCatalogStats
// useSkillsList additionally returns:
//   stats: SkillCatalogStats
//   rail: { selected: string | null; select: (name: string | null) => void }
//   visibleGroups: SkillListGroup[]   // `groups` narrowed by rail.selected; `groups` itself stays unchanged
```
- Rules: `categories` = number of distinct non-null `mainSkillId`; `effects` = sum of `skill.abilitySummary?.length ?? 0`; `rail.selected` is reset to `null` when `groups` no longer contains it (derive, don't store: `const selected = groups.some(g => g.name === picked) ? picked : null`).

- [ ] **Step 1: Failing tests.** Util: `[]` → all zeros; skills without `abilitySummary` → `effects 0`; two skills sharing one `mainSkillId` + one without → `categories 1`; effects sums lines. Hook (mock `@/lib/hooks/skills` like the existing hook tests): picking a group narrows `visibleGroups`; after the picked group disappears from `groups` (rerender with filtered skills) `rail.selected` is `null` and `visibleGroups === groups`; `groups` is unchanged by selection.
- [ ] **Step 2:** run both files → FAIL.
- [ ] **Step 3: Implement** (util is ~10 lines; in the hook add `useState<string | null>(null)` and the derived values above).
- [ ] **Step 4:** run both files → PASS; also `pnpm test:related systems/skilltrees/hooks/useSkillsList.ts` stays green; eslint on touched files.
- [ ] **Step 5: Commit** `feat(skills): catalog stats and rail selection in useSkillsList`.

### Task 3: SkillRow (shared menu extracted from SkillCard)

**Files:**
- Create: `components/skills/list/SkillMenu.tsx`, `components/skills/list/SkillRow.tsx`; tests `components/skills/__tests__/SkillRow.test.tsx`
- Modify: `components/skills/list/SkillCard.tsx` (use `SkillMenu`), `systems/skilltrees/ui/content/skills/list/SkillGroupAccordionItem.tsx` (render `SkillRow`, single-column list), its test `systems/skilltrees/ui/content/skills/__tests__/SkillGroupAccordionItem.test.tsx`

**Interfaces:**
- Consumes: `CatalogRow`/`CatalogRowProps` (Task 1); `SkillCardActions`, `SkillCardActionsMenu`, `useMainSkills`, `useUpdateSkill`, `useConfirm`, `useCanEditContent`, `EntityIcon`, `AbilityFlowList`.
- Produces:
```ts
export function SkillMenu(p: { skill: Skill; campaignId: string; actions?: SkillCardActions }): JSX.Element | null
// returns null when !useCanEditContent(); contains the current handleRemove/confirm + updateSkill logic moved verbatim out of SkillCard
export function SkillRow(p: { skill: Skill; campaignId: string; actions?: SkillCardActions }): JSX.Element
```
- `SkillRow` = `CatalogRow` with: `icon` = the bronze medal span copied from `SkillCard` (`metal-bronze … EntityIcon`), `title` = name, `description`, `details` = `<AbilityFlowList lines={abilitySummary}/>` (when non-empty) plus the spell-upgrade line (`skills.card.spellUpgrade`), `aside` = `<SkillMenu/>`, `action` = Edit `Button asChild` + `Link` to `/campaigns/${campaignId}/dm/skills/${skillId}` (`common.actions.edit`).

- [ ] **Step 1: Failing tests** for `SkillRow` (copy the mocks of `components/skills/__tests__/SkillCard.test.tsx`): renders name/description; Edit link href; `abilitySummary` undefined renders without `AbilityFlowList` crash; spell-upgrade line appears when `skill.spell` set; menu present for writable user and absent when `useCanEditContent` mocked false; long title element carries `truncate`.
- [ ] **Step 2:** run → FAIL. Run existing `SkillCard.test.tsx`/`SkillCard.en.test.tsx` as baseline → PASS.
- [ ] **Step 3: Implement.** Extract `SkillMenu` from `SkillCard` first (behaviour-identical; `SkillCard` renders `{!printMode && <SkillMenu …/>}`), re-run both `SkillCard` tests → still PASS, then add `SkillRow`. In `SkillGroupAccordionItem` replace the 3-column grid with `<div className="space-y-2 px-4 pb-4 sm:px-6">` of `SkillRow`.
- [ ] **Step 4:** run `SkillRow`, `SkillCard*`, `SkillGroupAccordionItem`, `SkillGroupAccordion` tests → PASS (adapt the accordion-item test's queries only where markup changed, not its intent). eslint on touched files.
- [ ] **Step 5: Commit** `feat(skills): skill rows on the catalog row`.

### Task 4: SkillsList on CatalogShell + i18n

**Files:**
- Modify: `systems/skilltrees/ui/content/skills/SkillsList.tsx`, `messages/uk/skills.json`, `messages/en/skills.json`
- Create: `systems/skilltrees/ui/content/skills/__tests__/SkillsList.test.tsx`

**Interfaces:**
- Consumes: `CatalogShell`, `CatalogStat`, `useSkillsList` (+`stats`, `rail`, `visibleGroups`), `GroupRail`/`RailItem`, `groupDisplayName` (`@/lib/constants/ungrouped`).
- New i18n keys under `skills.page`: `railLabel` ("Категорії"/"Categories"), `railAll` ("Усі"/"All"), `stats.skills` ("Скілів"/"Skills"), `stats.categories` ("Категорій"/"Categories"), `stats.effects` ("Ефектів"/"Effects").

- [ ] **Step 1: Failing test** (mock `@/systems/skilltrees/hooks` `useSkillsList`, `useCanEditContent`; real `NextIntl` via `enableRealIntl()` as other tests do — check `components/skills/__tests__/SkillCard.en.test.tsx`): renders the banner with the three stat values from the mocked hook; loading → `LoadingState`, empty → `EmptyState` with no banner; the rail lists a group with its count and the ungrouped group shows the translated label (not `UNGROUPED_KEY`); clicking a rail item calls `rail.select(name)`; search input calls `search.query.set`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement.** `SkillsList` → `CatalogShell` (`title/subtitle`, `actions={canEdit && <SkillsListActions …/>}`, `stats` = three `CatalogStat` with lucide icons `Sparkles`, `Layers`, `Zap` and `t('stats.*')`, `toolbar={searchInput}`, `hint={canEdit && <OnboardingHint id="dm.skills"/>}`, `rail={{ label: t('railLabel'), node: <GroupRail items selected onSelect allLabel={t('railAll')}/> }}`); the body keeps the loading / empty / search-empty states and renders `visibleGroups` in the existing `Accordion` (the `key` for `search.isActive` stays). Banner shown only when `skills.length > 0`. Add the keys to both locale files.
- [ ] **Step 4:** run the new test + `systems/skilltrees/__tests__/ui/content-pages.test.tsx` + the i18n key-parity test (`pnpm test:related messages/uk/skills.json messages/en/skills.json`) → PASS. eslint on touched files.
- [ ] **Step 5: Commit** `feat(skills): skills library on the catalog shell`.

### Task 5: Docs, gates, live check, review

**Files:** `docs/architecture/ui-layers.md` (one line under "Списки юнітів і заклинань": catalog shell in `components/common/catalog`, used by skills), `docs/STATUS.md` (wave 0 done; fix the stale note that `feat/unit-spell-inner-pages` is unmerged — it is in `main`), the spec (record the two deviations above).

- [ ] **Step 1:** update the three docs.
- [ ] **Step 2: Gates.** `pnpm test:changed main`, then one full `pnpm test:run`; `pnpm exec eslint` on `components/common/catalog components/skills systems/skilltrees lib/utils/skills lib/hooks`; `pnpm cycles`; `pnpm exec tsc --noEmit` (check `ps` for heavy jobs first; never run two heavy jobs in parallel).
- [ ] **Step 3: Live check (required by CLAUDE.md).** Build and run `next start` locally against the local Docker DB (not `next dev`). Dispatch a **Sonnet** subagent with the browser to open `/campaigns/<id>/dm/skills` and verify on the real backend: banner numbers equal the list (skills / main-skill categories / ability lines), rail filter and count, search, Edit link, duplicate and delete via the menu, an ungrouped skill, empty library state, both `tavern` and `parchment` palettes, and a 390px-wide viewport (rail becomes a select, no horizontal scroll). Test accounts: `reference-test-accounts` memory. A deployed preview does not exist for this branch; say so in the report instead of claiming it, and ask the owner before pushing a preview (build minutes cost money).
- [ ] **Step 4:** `/simplify` on the branch diff (1 agent), then a single Opus review of the whole branch; fix findings.
- [ ] **Step 5: Commit** `docs: catalog shell and wave 0 status`; merge to local `main` only after the owner's go-ahead (no push to `main` without an explicit "yes").
