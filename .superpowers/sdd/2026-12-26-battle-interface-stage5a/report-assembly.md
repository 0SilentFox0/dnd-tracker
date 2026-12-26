# Stage 5a, assembly (task 10 without full run, review, build, live check)

Branch feat/rules-interface. feat/rules-constructor merged. Not pushed. No tsc, build, server, full suite.

## Done
- Merge: no text conflict. One interaction: in the grid with the HUD hidden on a wide screen the folded check bar left the grid's host and rendered inline with today's absolute position. Fixed (`loose` only outside the grid) with a test.
- Legacy HTML snapshot: one change, `data-participant-scroll` on the columns list (from feat/rules-constructor, 87baa8622a).
- Type errors: `roster.hero = null`, `active: false` in the two fixtures. Not confirmed by tsc.
- Ratchets: all green, NO growth and no Ratchet-growth trailer. function-length entries only shrank.
  - split out: DesktopMain, FloatingBlocks, grid/DesktopHudGrid, MobileBottomBar, FogViewRows, ViewModeSections, MinimapShell, CollapsedPalette, two local hooks.
  - props: HudBlock names itself by block key (no `name`); ActionGrid `order` moved inside `hotkeys`.
  - `jsonCast`: `jsonContentInput` instead of `toInputJson`.
  - `readUiLayout` left the hud-layout barrel: it brought logger and zod into the battle chunk.
  - data entries in two guard tables: preview mock participants (effect-removal), `interface PUT` as a versioned draft (stored-forms).
- Wiring: link on RulesDashboard, DM item in the battle settings menu (new tab), labels tools/palette, whats-new, help article dm-battle-interface, hint dm.battle-interface (editor page), battle.md, STATUS.md.
- ui-layers.md not touched: no new layer rule.

## Checks
- components/battle, battle-interface, rules, hooks/battle-interface, utils/battle/hud-layout, lib/i18n, lib/onboarding: 332 files, 3034 tests pass.
- test:ratchets 66 files / 1261 tests; cycles 0; ratchets:vs-main no unapproved growth; eslint clean.
- render-budget "camera pan of ten frames" failed twice in one loaded run and passed in the following ones (same kind of flake as report-screen.md).

## Left for the coordinator
tsc, full `pnpm test:run`, /simplify, review, build, live check. Migration number 20270119000000 against stream 3a: whoever merges second renumbers.

## Browser checklist (new campaign only, next start, DM and player tabs)
1. No layout: screen as before, DM and player, desktop and phone; folded check roll also under H.
2. Standard, "More map", "With video" at 1024x700, 1366, 1440, 1920, 2560: nothing covers End turn, the eye button, the check bar (also under H).
3. Grid: map and columns view; columns list scrolls above the check bar.
4. Turn block 306-640 px wide (compact, no labels), dice fields and result card growing upward.
5. Initiative in a side zone and a narrow one; next round button.
6. Tool palette on each side: column, row, two columns, flyouts (l3/r3 may open off screen), brush card.
7. Minimap below 214 px block height (popup) and above; fog switches in the settings menu.
8. Call block below and above 220x120 with tiles; side sheet (L, reserve) against top bar, menu, turn block; hero at 500-700 px.
9. Panels tile: folded and switched-off dm/log/call open and close (centre, max 392x480); DM panel off, battle can still be finished; log as a block vs sheet.
10. Player music keeps playing while the DM moves blocks; music off asks for a tap when needed. A block remounts once when the screen switches today/grid.
11. Save during an open action wizard: input stays; the change reaches the other tab, also after a tab hidden > 15 s; no rollback on a repeated event.
12. Phone with a custom action order: tiles and digits follow it.
13. Editor: open from "Rules" and from the battle settings menu (DM only, not in the player view); zone markers not covering each other; drag and corner handle, touchpad; both palettes; aside height; undo/redo; save conflict between two windows; phone shows order only; hint appears once.
14. Editor previews follow the viewer's own folded blocks; hero preview keeps its timer when the timer block is on.
15. Help article /help/dm-battle-interface and the "What's new" entry, both languages.

## Fixes after the live check (live-5a.md)

happy-dom has no layout: heights and overlaps below are computed in `hud-layout/fit.ts` or asserted as structure; only a browser confirms the pixels.

- **F3 (HIGH), F2.** Cause: the turn plate had one natural height (~148 px) while its slot is 92-118 px on common screens, so it overflowed upward past the rect that the sheet and neighbours are trimmed to. Fix: `dockForm` picks full / short (no labels) / low (icons, move number, smaller hexagon) by the slot height, compact / tight by width; `DockPlate` reads the slot itself, rules in `hud-grid.css`. Look: End turn with the sheet (L) and next to a tall DM panel at 1024x700, 1366, 1440, 1920, 2560 in all presets; measure that `.hud-dock` is not taller than the dock slot in each form.
- **F1.** Cause: the fold handle was placed above the block's box. Fix: in the grid it is a column of its own left of the plate. Look: handle next to the folded roll bar and the DM panel; folded state; DM without a hero (handle alone).
- Same class, hero block: the medallion (and its timer) now scales with the slot height (`heroForm`), the ribbon needs 146 px, the fold handle stays in the block's corner. Look: 1440 default, "More map" 3x3 at 1024x700, folded hero.
- **F4.** Cause: the preview drew block content without the viewer's fold state. Fix: folded blocks show their folded chip, the dock its compact form. The hero timer now leaves when the timer has a block (spec s.5; the old checklist line 14 saying the preview keeps it is wrong).
- **F6.** Cause: the close button reused the 24 px round `hud-fold`. Fix: a framed text button. Look: folded panel opened from "Panels", UK label.
- **F7.** In a slot the name line of a participant row wraps the hit points under the name. Look: party 217 px; initiative-unrelated rows in the columns view are unchanged.
- **F5.** Counters and move number do not wrap; the tight move column is narrower. Look: 440-660 px turn block.
- Wording: the editor's viewer switch reads "ДМ / Гравець". Left: action names "Річ", "Повернутися" are the battle's own tile labels.
- Not touched: temporary content above the turn block (checks, quick attack, result card) still grows upward, as spec s.10 allows.

Checks: hud-layout, components/battle, battle-interface 228 files / 1277 tests; test:ratchets 1261 tests; cycles 0; eslint on touched folders clean. Legacy snapshot unchanged.
