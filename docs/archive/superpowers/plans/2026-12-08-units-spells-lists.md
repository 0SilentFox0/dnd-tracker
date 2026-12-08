# Units and spells lists — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the accordion lists on `/dm/units` and `/dm/spells` with a group rail plus vertical cards in the character-sheet visual language.

**Architecture:** Neutral visual primitives (shield/heart/hex badges, icon stat row, group rail) go to `components/common` (no domain types). Pure card view-models live in `lib/utils/{units,spells}`; domain cards in `components/{units,spells}/list/card/` compose the primitives. Page clients keep using `useUnitsList` / `useSpellsList`; only the render tree changes. No schema, API or migration change.

**Tech Stack:** Next.js 16, React 19, TanStack Query hooks (existing), next-intl, Tailwind with HUD tokens, Vitest (`unit` + `dom` projects).

**Spec:** `docs/superpowers/specs/2026-12-08-units-spells-lists-design.md`. Mockup (gitignored, local): `.superpowers/brainstorm/27499-1796747399/content/card-final-c.html` (+ `lists-corner-badges-v3.html` for the spell card).

## Global Constraints

- Work on a feature branch in a temp worktree (shared checkout rule), not on `main`. No push without asking (build-cost rule).
- Mockup deviations required by `.claude/rules/components.md`: **nothing below 12px** (`text-xs` is the floor; mockup used 9–11px), no raw hex (HUD tokens only; crimson tokens `hud-hp*` only for the heart, gold = `text-hud-accent-fg`/`border-hud-accent`), radii `rounded-lg/xl/sm` only, badges via `HudPill`, cards via `HudCard`, hover state on every clickable (`ds-interactive`), both palettes + light themes checked.
- Layers: `ui → hud → common → domain`; `common` has no domain types. Shapes must NOT be imported from `systems/d20/ui` (L4).
- Props ≤ ~7 per component; folders ≤ ~10 component files; split early (file-size, props-budget ratchets).
- Comments English only, minimal. i18n: `uk` + `en` in `messages/<locale>/{units,spells}.json`, no Cyrillic in code, parity test must pass.
- Egress: no per-card requests; spell lookups for the magic block come from one list query shared by the page.
- Tests: while working `pnpm test:related <files>`; one `pnpm test:run` before merge. Lint per folder (`pnpm exec eslint --fix <files>`). Agents do not run the full suite.
- Keep drag-and-drop of units between groups and spell move/remove-from-group working.

## Review Focus

- Unit with no avatar, no `cr`, no `xp`, no attacks, no abilities, `maxHp` 0 or ≥1000: card renders with no hole, no `NaN`, HP fits the heart.
- Caster whose `spellcasting.spells`/`knownSpells` reference a deleted spell id: block skips it, never throws.
- Very long names / lead text: wraps or clamps, never breaks the grid or overlaps the corner badges.
- 300+ units and 500+ spells: closed groups render no cards; opening one group is instant.
- Search with zero matches, a group emptied by filtering, a rail item whose group disappears after delete: no stale selection.
- Touch / mobile width: rail collapses to a select, icon row wraps, kebab menu reachable without hover.

---

## File structure

Create:
- `components/common/badges/{ShieldBadge,HeartBadge,HexBadge}.tsx`, `components/common/badges/badge-size.ts`, `components/common/badges/index.ts`
- `components/common/entity/IconStatRow.tsx`
- `components/common/rail/GroupRail.tsx`
- `lib/utils/units/card-model.ts`, `lib/utils/spells/card-model.ts`
- `lib/hooks/units/useUnitSpellIndex.ts`
- `components/units/list/card/{UnitCard,UnitCardHeader,UnitCardStats,UnitActionRows,UnitTraitRows,UnitMagicBlock}.tsx`
- `components/spells/list/card/{SpellCard,SpellCardHeader,SpellCardStats}.tsx`
- `components/units/list/UnitCatalog.tsx`, `components/spells/list/SpellCatalog.tsx`

Modify: `app/(app)/campaigns/[id]/dm/{units,spells}/page-client.tsx`, `messages/{uk,en}/{units,spells}.json`, `lib/hooks/units/index.ts`, `lib/onboarding/whats-new.ts` (+ `messages/*/whatsNew.json`), `docs/architecture/ui-layers.md`, `docs/STATUS.md`.

Delete at the end of Tasks 6/7: `UnitGroupAccordion.tsx`, old `UnitCard.tsx`, `SpellGroupAccordion.tsx`, `SpellLevelAccordion.tsx`, old `SpellCard.tsx` (move any still-used helpers first; print cards `SpellPrintCard` stay).

## Task 1: Badge primitives and icon stat row

**Files:** create the `common/badges/*` and `common/entity/IconStatRow.tsx`; tests in `components/common/badges/__tests__/` and `components/common/entity/__tests__/`.

**Interfaces:**
- Produces: `valueSizeClass(value: number | string): 'text-lg' | 'text-base' | 'text-sm' | 'text-xs'` (1–2 chars → `text-lg`, 3 → `text-base`, 4 → `text-sm`, ≥5 → `text-xs`; never smaller than `text-xs`).
- `<ShieldBadge value={number|string} label?: string />`, `<HeartBadge … />`, `<HexBadge … tone?: 'accent' | 'neutral' />` — SVG outline + centered value using `valueSizeClass`, `aria-label` from `label`. Shield path copied from `systems/d20/ui/HeroStats.tsx` (do not import it).
- `<IconStatRow items={Array<{ icon: LucideIcon; value: ReactNode; label: string; tone?: 'accent' }>} />` — equal-width columns, icon over value over `text-xs` caption, no borders; wraps to two rows below `sm`.

- [ ] **Step 1: Failing tests.** `valueSizeClass`: `7→text-lg`, `39→text-lg`, `256→text-base`, `1230→text-sm`, `155000→text-xs`. Badge dom test: `<HeartBadge value={1230} label="HP"/>` has accessible name "HP" and the value text; no class containing `text-[`. `IconStatRow` renders each item's label and value, accent tone adds `text-hud-accent-fg`.
- [ ] **Step 2:** `pnpm test:run components/common/badges components/common/entity/__tests__/IconStatRow.test.tsx` → FAIL (missing modules).
- [ ] **Step 3:** Implement the files above.
- [ ] **Step 4:** Same command → PASS. `pnpm exec eslint --fix components/common/badges components/common/entity/IconStatRow.tsx`.
- [ ] **Step 5:** `git add components/common && git commit -m "feat(common): shield/heart/hex badges and icon stat row"`

## Task 2: Group rail

**Files:** `components/common/rail/GroupRail.tsx` (+ test).

**Interfaces:**
- Produces: `type RailItem = { key: string; label: string; count: number; icon?: ReactNode; children?: RailItem[] }`; `<GroupRail items={RailItem[]} selected={string | null} onSelect={(key: string | null) => void} allLabel={string} />`. `null` = "All" row (shows the sum of top-level counts). Selected row uses `border-hud-accent text-hud-accent-fg`; children indented; `role="tree"`/`treeitem`, arrow-key navigation not required. Below `lg` renders a `SelectField` with the flattened items instead.

- [ ] **Step 1: Failing tests.** Renders "All" with the total; clicking an item calls `onSelect(key)`; clicking "All" calls `onSelect(null)`; children render indented and are selectable; `selected` key not present in items renders no selected row and does not throw.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** run → PASS + eslint.
- [ ] **Step 5:** commit `feat(common): group rail`.

## Task 3: Unit card view-model (pure)

**Files:** `lib/utils/units/card-model.ts`, `lib/utils/units/__tests__/card-model.test.ts`.

**Interfaces:**
- Consumes: `Unit`, `UnitAttack` (`types/units`), `challengeLabel` (`lib/constants/challenge`), `abilityMod` helper (find the existing one in `lib/utils/abilities`; if absent use `Math.floor((score-10)/2)`), `unitDamageSummary`.
- Produces:
```ts
export interface UnitCardModel {
  id: string; name: string; avatar: string | null;
  typeLine: { creatureType?: string; size?: string };
  hp: number; ac: number;
  stats: { initiative: number; speed: number; cr: string | null; xp: number | null; passivePerception: number | null };
  abilities: Array<{ key: AbilityKey; score: number; mod: number; high: boolean }>; // high = score >= 14
  actions: Array<{ name: string; kind: 'melee' | 'ranged'; range?: string; toHit: number; damage: string; damageType: string }>;
  traits: AbilityFlowSummary[];   // unit.abilitySummary ?? []
  hasMagic: boolean;              // spellcasting?.spells.length || knownSpells.length
}
export function unitCardModel(unit: Unit): UnitCardModel
```

- [ ] **Step 1: Failing tests** (build a minimal `Unit` fixture helper in the test): goblin → `hp 7`, `ac 13`, `cr '1/4'`, DEX 14 → `mod 2, high true`, STR 8 → `mod -1, high false`; `cr: null` → `stats.cr === null`; `xp` undefined → `null`; `attacks` not an array → `actions []`; ranged attack (`type` ranged) → `kind 'ranged'`; `knownSpells: ['a']` only → `hasMagic true`; empty both → `false`; `statblock.senses.passivePerception` missing → `null`.
- [ ] **Step 2:** `pnpm test:run lib/utils/units/__tests__/card-model.test.ts` → FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5:** commit `feat(units): card view-model`.

## Task 4: Unit card (without magic)

**Files:** `components/units/list/card/{UnitCard,UnitCardHeader,UnitCardStats,UnitActionRows,UnitTraitRows}.tsx`; tests next to them; i18n keys under `units.card.*` (uk + en): `stats.{initiative,speed,cr,xp,perception}`, `sections.{actions,traits}`, `actions.{open,delete}`.

**Interfaces:**
- Consumes: Task 1 primitives, Task 3 model, `ZoomableEntityIcon` (token 112px, round or square as stored), `HudCard` with `link`, `AbilityFlowList` for traits, `ActionsMenu` (`components/common/entity`) for edit/delete, `UNIT_DRAG_TYPE`/`unitDragPayload` for drag.
- Produces: `<UnitCard unit={Unit} campaignId={string} spellLookup?: SpellLookup actions={{ onDelete?: (id: string) => void }} />` (≤ 7 props). Header: token left; type line (gold creature type), name, optional lead (hidden when absent — units have none until the lore spec) on the left of the band; `HeartBadge` over `ShieldBadge` on the right of the same band. Then `IconStatRow` (Zap initiative, Footprints speed, Skull CR accent, Star XP, Eye perception; items with `null` values are omitted), hexagon ability row (`HexBadge` modifier + `text-xs` "STR 14" caption), `UnitActionRows` (icon by `kind`, name, range, to-hit `HudPill tone="accent"`, damage + type), `UnitTraitRows` (icon from the ability, name, one-line text). Kebab `ActionsMenu` bottom-right, always visible on touch, shown on hover/focus-within on desktop. Whole card keeps the drag handle behavior of the old card.

- [ ] **Step 1: Failing dom tests:** renders name, HP and AC badges with accessible names; `hp 1230` shows "1230"; `cr null` → no CR item; no `avatar` → fallback initials from `ZoomableEntityIcon` (no crash); zero attacks → no "Actions" heading; delete in the menu calls `actions.onDelete(unit.id)` after `useConfirm` (render inside `ConfirmProvider`); card root is draggable and sets `UNIT_DRAG_TYPE` payload.
- [ ] **Step 2:** `pnpm test:related components/units/list/card` → FAIL. **Step 3:** implement. **Step 4:** PASS + eslint on the folder.
- [ ] **Step 5:** commit `feat(units): sheet-style unit card`.

## Task 5: Magic block and spell lookup

**Files:** `lib/hooks/units/useUnitSpellIndex.ts` (+ export from `lib/hooks/units/index.ts`), `components/units/list/card/UnitMagicBlock.tsx`; tests; i18n `units.card.magic.{title,dc,attack,cantrips,level,slots}`.

**Interfaces:**
- Produces: `type SpellLookup = (id: string) => Spell | undefined`; `useUnitSpellIndex(campaignId: string): SpellLookup` — wraps the existing spells list query (`useSpells` / `spellKeys.list`), memoized `Map` by id; one request for the whole page.
- `<UnitMagicBlock unit={Unit} lookup={SpellLookup} />`: header icon row (book + class/ability short, DC, attack bonus from `unit.spellcasting`); spells grouped by `spell.level` (0 → "cantrips") with a rule heading and slot pips only when the unit has slot data (otherwise no pips); each spell = 40px `SpellIcon` in a `rounded-lg` frame + name (`text-sm`, wraps), two columns. Spell ids the lookup cannot resolve are skipped. Rendered by `UnitCard` only when `model.hasMagic`.

- [ ] **Step 1: Failing tests:** groups by level in ascending order, cantrips first; unresolved id skipped and the rest render; `legendaryOnly` spells still listed; no pips when no slot data; hook returns a stable lookup across renders with the same data (`renderHook` + `rerender`); hook does not fire per-card requests (single query key).
- [ ] **Step 2:** run → FAIL. **Step 3:** implement and wire into `UnitCard`. **Step 4:** PASS. **Step 5:** commit `feat(units): magic block on the unit card`.

## Task 6: Units page — rail, grouped grid, remove accordion

**Files:** `components/units/list/UnitCatalog.tsx`, modify `app/(app)/campaigns/[id]/dm/units/page-client.tsx`; tests `components/units/list/__tests__/UnitCatalog.test.tsx`; delete `UnitGroupAccordion.tsx` and old `UnitCard.tsx`/`UnitQuickStatsEditor.tsx` if no longer referenced (see Open Decisions).

**Interfaces:**
- Consumes: `useUnitsList` result (`view.groups: UnitRaceGroup[]`, `filter`, `actions.deleteUnit/drop`), `GroupRail`, `UnitCard`, `useUnitSpellIndex`, `HudSplit` (rail + content), existing `UnitGroupDialog` (rename/icon) and group drop logic `planUnitDrop` (drop a card onto a rail item or group heading moves the unit).
- Produces: `<UnitCatalog campaignId={string} list={ReturnType<typeof useUnitsList>} />`. Rail items = `view.groups` mapped to `RailItem` (`count = group.total`, `icon` = group icon). Selected rail key filters the grid to that group; `null` shows all groups. Each group renders a heading (name, count, rename button) and a grid `grid-cols-1 sm:grid-cols-2 xl:grid-cols-3`. **Large-list rule:** const `COLLAPSE_ABOVE = 60` total units — above it, groups start collapsed (heading only) and render no cards until opened; searching opens matching groups (reuse `view.open`/`setOpen`). Existing toolbar (`UnitsToolbar` chips/search) stays above the grid; the chips remain a second way to filter.

- [ ] **Step 1: Failing dom tests:** rail shows every group with its count; selecting a group renders only its cards; with 61 units groups render no cards until opened, with 20 units all render; search with no hits shows the existing "nothing found" text; dropping a unit payload on a rail item calls `list.actions.drop(unitId, planUnitDrop result)`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement, switch `page-client.tsx` from `Accordion` tree to `UnitCatalog`, keep header actions/empty/loading states. **Step 4:** PASS; `pnpm cycles`; `pnpm exec eslint --fix` on touched folders; check ratchets (`pnpm test:ratchets`).
- [ ] **Step 5:** commit `feat(units): rail and card grid on /dm/units`.

## Task 7: Spells — card model, card, page

**Files:** `lib/utils/spells/card-model.ts` (+ test), `components/spells/list/card/{SpellCard,SpellCardHeader,SpellCardStats}.tsx`, `components/spells/list/SpellCatalog.tsx`, modify `app/(app)/campaigns/[id]/dm/spells/page-client.tsx`; i18n `spells.card.*` and rail labels.

**Interfaces:**
- Produces: `spellCardModel(spell: Spell): { id; name; icon: string | null; level: number; schoolKey: string | null; lead: string | null; castingTime: string | null; range: string | null; damage: string | null; duration: string | null; components: string | null; concentration: boolean; ritual: boolean }` — derive from existing helpers (`useSpellMechanics` logic, `casting`, `targeting`, `resolution`, `componentFlags`/`components`); where a value is unknown return `null` and the UI omits the item. **Before coding, read `hooks/spells/useSpellMechanics.ts` and `SpellComponentsLine.tsx` and move any pure derivation into this file; do not duplicate.**
- Card: `SpellIcon` 112px, `HexBadge` with the level (0 → cantrip glyph/"0" with caption) top-right, name, lead (description first sentence via existing description helper, clamp 3 lines), `IconStatRow` (Clock time, Target range, Flame damage accent, Hourglass duration, BookOpen components), then a "Classes" line from `spell.lists`. Concentration/ritual shown as `HudPill` only when true. Existing card actions (copy, move to group, remove from group, edit, print) move into the kebab `ActionsMenu`; drag/group moves keep using `useSpellGroupActions`.
- Catalog: rail = spell groups (from `useSpellsList().groups`) with level sub-items; same large-list rule (`COLLAPSE_ABOVE = 60`); keeps `CreateSpellGroupDialog`, search, `DeleteAllButton`, print link, transfer buttons in the header as today.

- [ ] **Step 1: Failing tests:** model — cantrip level 0, spell without `casting`/`ritual` fields, `damage` null for utility spells, `lists` empty → no classes line; dom — card renders name and level badge, omits missing stat items, kebab menu lists the existing actions and each calls its handler; catalog — rail counts, selecting a level child filters, large-list collapse.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement; switch the page; delete the accordion components once unreferenced (`grep -rn "SpellGroupAccordion\|SpellLevelAccordion"` returns nothing outside tests being removed). **Step 4:** PASS + `pnpm cycles` + eslint + `pnpm test:ratchets`. **Step 5:** commit `feat(spells): rail and card grid on /dm/spells`.

## Task 8: Close-out

- [ ] Add a `whatsNew` entry `2026-12-xx-units-spells-cards` in `lib/onboarding/whats-new.ts` and `whatsNew.<id>` in both `messages/*/whatsNew.json`; update any onboarding hint (`dm.units`, `dm.spells`) text if it mentions accordions.
- [ ] Update `docs/architecture/ui-layers.md` (new `common/badges`, `common/rail`, `IconStatRow`), `docs/STATUS.md`; move spec and plan to `docs/archive/superpowers/` in the merge commit.
- [ ] Run `/simplify` on the branch diff (1–2 agents), then one `pnpm test:run` full.
- [ ] Live check on a dynamic stage (not mocks): units page with a caster, a 4-digit-HP unit, a unit without avatar/CR, 100+ units (import a pack), drag a unit between groups, delete from the kebab; spells page: rail, level filter, move to group, print link; mobile width and one light theme. If the stage is not deployed, say so instead of claiming done.

## Open Decisions (need the owner's answer before Task 4/6)

1. `UnitQuickStatsEditor` (inline edit of HP/AC/initiative/primary attack on the old card) has no place in the agreed card. Default in this plan: remove from the list, edits happen on the unit page. Alternative: keep it behind the kebab menu as a small dialog.
2. Mobile rail: select above the grid (default in Task 2) vs. a bottom-sheet drawer.

## Self-review

- Spec coverage: rail (T2, T6, T7), unit card incl. badges/icon row/hexagons/actions/traits (T1, T3, T4), magic block (T5), spell card (T7), reuse of grouping/DnD (T6, T7), large-list rule (T6, T7), i18n/docs/live verification (T4–T8). Spec "spell-card details confirmed on review" is covered by T7's pre-read step.
- Types: `SpellLookup`, `RailItem`, `UnitCardModel`, `valueSizeClass` are defined where first produced and used by that name later.
