# Units and spells lists — redesign (sub-project 1 of 3)

Status: draft for review (2026-12-08). Covers only the two list screens (`/dm/units`, `/dm/spells`). Full pages and new data are separate specs.

## Goal

Replace the accordion lists of units and spells with a group rail plus vertical cards in the visual language of the character sheet (`HeroStats`, `SheetVitals`) and the location page. Hundreds of entries must stay navigable and the screen must not feel crowded.

## Decomposition

1. **Lists (this spec):** rail + cards for units and spells.
2. **Unit full page:** sheet-like page with lore, facts, gallery and a "Magic" block. Needs new data (own spec, own migration).
3. **Spell full page:** same principle for spells (own spec).

Cards in (1) link to the existing edit routes (`/dm/units/[unitId]`, `/dm/spells/[spellId]`); stages 2/3 replace what is behind the link without touching the lists.

NPC check (done): heroes and `npc_hero` render the same `CharacterProfile`/`SheetLayout`; only `canEdit` differs. Nothing to change there.

## Agreed design (mockup: `.superpowers/brainstorm/27499-1796747399/content/card-final-c.html`)

Layout: left **group rail** (tree with counts, "All" on top), right **toolbar** (search, filter chips, create) and a **3-column grid** of cards, grouped under a heading per group.

Unit card, top to bottom:

- Token 112px top-left (round or square, as the token is). Right of it: type line (gold creature type, size), name, short lead; in the same band, in the top-right, **heart (HP) over shield (AC)**. HP font shrinks by digit count (1–2 / 3 / 4+) so 1230 fits.
- One icon row on the full card width: initiative (Zap), speed (Footprints), CR (Skull, gold), XP (Star), passive perception (Eye). Same icon set as `HeroStats`; no boxes or dividers.
- Ability scores: six small hexagons (modifier inside, `STR 14` below), score ≥ 14 gold.
- **Actions:** rows with an attack-type icon, name, range, gold to-hit pill, damage with type.
- **Traits:** rows with an icon (ability's own icon), name, one-line text.
- **Magic** (only if `spellcasting` or `knownSpells` is non-empty): class/ability, DC, attack in one icon row; spells grouped by level with a rule and slot pips in the level header; 40px spell icons (real `SpellIcon`), two columns, names wrap.

Spell card follows the same skeleton: 112px icon, name, lead, **level in a hexagon** top-right; one icon row (casting time, range, damage in gold, duration, components); then classes. Exact spell-card details are confirmed during implementation review.

Rail: units by race/type group (existing `groupUnitsByRace`), spells by spell group and level (existing `groupSpellsByGroupAndLevel`). Groups collapse in the grid; rail click scrolls/filters to the group.

No tag pills, no stat tiles, no background fills (gold only for meaning).

## Reuse (not rewritten)

| Need | Existing |
| --- | --- |
| Stat icons / shield shape | `systems/d20/ui/HeroStats.tsx` (extract the shield and KeyStat pieces to a shared core-UI kit component rather than copy; `docs/architecture/ui-layers.md`) |
| Grouping, search, filters | `useUnitsList`, `groupUnitsByRace`, `raceChips`, `useSpellsList`, `groupSpellsByGroupAndLevel` |
| Group dialogs, drag-and-drop between groups | `UnitGroupDialog`, `lib/utils/units/drag`, spell group dialogs/actions (card keeps drag payload) |
| Token / icon display | `ZoomableEntityIcon`, `EntityIcon`, `SpellIcon` |
| Abilities and actions text | `AbilityFlowList`, `abilitySummary`, `unitDamageSummary`, `getUnitImmunities` |
| Page frame | `HudPage`, `HudPageHeader`, `HudCard`, `HudChipTabs` |
| Statblock bits | `MonsterStatblock` (type/size/alignment helpers) |

New because absent: group rail component, shield/heart/hex badge components, the unit and spell card components.

## Data

No schema change. Known gaps handled in the UI:

- `Unit` has no description/lore: the lead line is hidden until sub-project 2 adds `lore`; the layout must not leave a hole.
- A unit's traits come from `abilities`/`abilitySummary`; the ability's own icon is used, fallback is a generic icon.
- Magic block reads `spellcasting` and `knownSpells` through the existing spell lookup hooks (`useSpellsByIds`); no extra requests per card (egress): batch once per list.

## Constraints and risks

- **Egress / perf:** one list request as today; spell icons for the magic block resolved from the already loaded spell list, never per card.
- **Hundreds of cards:** virtualize or paginate by group (collapse by default above a threshold); card height is tall, so measure before choosing.
- **File-size / props-budget / ui-layers ratchets:** split card into header, stats row, abilities, actions, magic parts early.
- **i18n:** all labels in `messages/{uk,en}/units.json` and `spells.json`; no Cyrillic in code.
- **Mobile:** one column, rail becomes a group select/drawer; the icon row wraps to two lines.
- **Light themes:** shapes use HUD tokens, not hardcoded colors.
- **Drag-and-drop** of units between groups must keep working on the new card.

## Testing

- unit: badge digit-count sizing, magic-block visibility rule, group rail counts.
- dom: card renders with and without lead/magic/traits, rail selection filters the grid, drag payload kept.
- ratchets: i18n parity, file size, props budget, cycles, ui-layers.
- live (dynamic stage per CLAUDE.md): real units/spells, a unit with 4-digit HP, a caster, 300+ entries, mobile width, light theme. If the stage is not deployed, say so.

## Out of scope

Lore/facts/gallery data, full pages, spell page redesign, battle UI.
