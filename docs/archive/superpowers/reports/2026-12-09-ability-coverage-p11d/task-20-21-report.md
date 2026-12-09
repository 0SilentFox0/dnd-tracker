STATUS: DONE_WITH_CONCERNS
Task: 20 zones-2 (ZONE-DISPERSE, ZONE-BURN, ZONE-DRIFT-CHOICE) — resumed from an interrupted run
Commit: 3cd4764e5 (feat(p11d2): dispersible gas zones, burning webs, steerable drift)
Changed files: zone-schema-factory.ts (gas, burnsOn, move.steer + steerDrift refine), types/battle-grid.ts, spells/model/map-effects.ts (disperseZones) + schema/execution/utility-effects/editor defaults, battle/spell/{zone-dissipate,zone-flags,zone-move(steerZone),zone-schedule(steerDir),movable-zones,map-effects,cast/state,cast/utility}.ts, cast-execute.ts (burnByCast), DisperseZonesEditor, describe-spell-only, i18n battleLog/abilityRegistry/editors (both locales), overrides (create-or-destroy-water, web, fog-cloud, stinking-cloud, cloudkill, incendiary-cloud), spell-only.test.ts kind list, OpenAPI x3.
Tests: p11d2-zones-gas.test.ts (8), map-effects.test.ts, spell-overrides-p11d2-zones.test.ts, spell-only.test.ts; pointed dirs lib/utils/{battle/spell,spells}, components/spells, abilities/registry -> PASS except KNOWN RED.
Data rows: create-or-destroy-water (chooseOne rain | disperseZones gas 15 ft | note), web burnsOn fire, gas tag on fog-cloud/stinking-cloud/cloudkill/incendiary-cloud, incendiary-cloud move.steer.
Concerns: previous run's work reviewed and kept; missing pieces added by me: spell-only.test.ts disperseZones, OpenAPI ceiling 238_200 (measured 238.08 KB). No zone-editor UI for gas/burnsOn/steer (ZoneExtrasEditor not touched). steerZone stores heading as sign of (to - centre) only.

STATUS: DONE_WITH_CONCERNS
Task: 21 ILL-1 illusion engine
Commit: 880bd2cf7 (feat(p11d2): illusion zones with study action)
Changed files: spells/model/zone-illusion-schema.ts (illusion, seenThroughBy, revealOnTrigger; spread in zone-schema-factory), types/battle-grid.ts, battle/vision/illusion.ts (illusoryCellsFor, hasIllusions), vision/shadowcast.ts (optional seeThrough on visibleFrom/visibleFromMany/sightBlockingCells), vision/sight.ts (obscured check), grid/sight.ts (wallsAllowSight, sightedTargets), fog/fog-view.ts (per-viewer, per-side see-through only when map has illusions), spell/zone-illusion.ts (touchIllusion on walk-in) + zone-triggers.ts hook, zone-flags.ts, d20 Study action (keys, registry, schema, availability, actions/study.ts, run/handlers.ts), RunCoreActionResult.map + core-action-mutation scene.map patch, reasons.ts noIllusion, lib/api/battle-ops.ts, kit exports (footprintDistance, parseCellKey), whats-new + whatsNew.json, i18n battle/battleActions/battleCommon (both locales), OpenAPI 238_400.
Tests: p11d2-illusion.test.ts (13: unchanged vision for unaware viewer, studied, truesight, sightBlocked/wallsAllowSight/sightedTargets, fog per side, contact/reveal, Study ok/fail/refused, schema); lib/utils/battle, lib/utils/spells, lib/server/content, lib/onboarding, lib/i18n, systems/d20, components/{battle/turn,spells}, hooks/battle -> PASS except KNOWN RED; pnpm cycles 0; pnpm test:ratchets -> only KNOWN RED scope-size.
Data rows: none (T22 does the spell rows).
Concerns:
- tiles/derive.ts untouched: illusions live in map.terrain, not tile catalog; byte-identity is guaranteed because the seeThrough set is empty/undefined for unaware viewers (tested).
- Study picks every unseen illusion zone within 60 ft of the actor and rolls once per zone vs zone.dc (default 10); no zone picker in the dialog. Study on an effect on self (phantasmal-force) is T22.
- Contact auto-add only on walking in (spellZonesMove); zones drifting/moving onto a creature do not add it. Remote sensor sight does not see through illusions.
- Fog is per side (any participant of the viewer's side in seenThroughBy); shadowcast/wallsAllowSight/sightBlocked per viewer, truesight by range from the viewer.
- No zone-editor UI for illusion fields; no help article (no new screen).
- Budgets: OpenAPI 238_400 (measured 238.34 KB, all 3 tests). KNOWN RED, new measured, not raised: tool-schemas toolResultChars 31_458 (T19 31_017, T20 31_190); uk scope-size dm/spells/[spellId] 74.12, edit 82.64, units/[unitId]/edit 89.47, units/new 88.83.
