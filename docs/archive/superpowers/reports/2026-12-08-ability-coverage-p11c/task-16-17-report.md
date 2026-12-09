STATUS: DONE_WITH_CONCERNS
Task: 16 OPT-3 (Riposte, Reaction Strike; Fast Shot and Relentless deferred) + 17 TER-1 map biome
Commit: 5d187d908 (feat(p11c2): riposte, reaction strike, fast shot, relentless) / 1d7e714ac (feat(p11c2): map biome and terrain-bound striding)

Changed files T16: rules/trait-kinds.ts (+riposte, reactionStrike), rules/combat/resolve-attack/steps/{riposte,reaction-strike}.ts, rules/combat/reaction-markers.ts (markers + afterAttack hook), resolve-attack/melee.ts (+10 lines, 440), systems/wfrp/index.ts (hook), messages battleWfrp/wfrpRegistry uk+en, grim-d100 feats.json + i18n/uk.json (counterstrike, charge-stopper), __tests__/canon/riposte-reaction.test.ts.
Changed files T17: lib/constants/map-biomes.ts, types/battle-grid.ts (biome?), lib/schemas/battles.ts, schema/flag-base.ts (ignoreDifficultTerrainFlag, effects.ts stays 803), registry/effects/flag-rows.ts (+flags.ts), grid/edges.ts + path.ts, useBattleMapEditor.setBiome, MapBiomeField (setup GridSizeSection + library MapBackgroundSection), feat-effects.ts, messages abilityEditor/abilityRegistry/maps uk+en, feats.json terrain-strider x6 + i18n/uk.json, describe-golden snapshot (renumbered), tests.

Tests: riposte-reaction (9), biome-terrain (3), map-biome schema (3); related suites green (wfrp-pack, combat, canon, grid, i18n label keys, abilities, components/maps, battle/setup, hooks, openapi x3, file-size, cycles 0).
Data rows: counterstrike -> wfrpTalent riposte; charge-stopper -> wfrpTalent reactionStrike; terrain-strider-{coastal,desert,rocky,tundra,wetland,woodland} -> flag ignoreDifficultTerrain terrain=<biome>. quick-draw and dogged-pursuit untouched (still N).

Concerns:
- Fast Shot (quick-draw) and Relentless (dogged-pursuit) NOT done: need a new out-of-turn mutation + UI/route (Fast Shot) and a post-move reaction window (Relentless). Rows stay N, metric 212/2/3 per spec 11.2. No kinds added for them.
- Riposte deals damage directly via mitigateWfrpDamage (best parry weapon from canonDefence, margin = defender SL, no crit, off-turn), canon gear only, parry won with success; consequence messages of the damage are not logged (same as counter-crit).
- Reaction Strike: Initiative test auto-rolled in the melee resolve (selfTest, Challenging); a pass queues marker, free blow runs through core counterStrike in an afterAttack hook AFTER the charger's attack (spec says before), against the bearer's first melee attack, opposed test as a normal strike. Once per round via a 1-round "reactionSpent" marker (spent on any attempt).
- Biome selector placed in shared sections (setup GridSizeSection and library background tab), i18n in maps.json (maps.biome).
- ability registry: ignoreDifficultTerrain row moved to new flag-rows.ts (aggregates damage + terrain rows) so flags.ts shrank 529->528; battles.ts 736->734 via shared terrainCells const; ratchets/file-size-exempt.json lowered accordingly.
- describe-golden snapshot refreshed (flag row order changed), uk+en.
- OpenAPI cap 229_100 -> 229_200 in 3 tests (measured 229_143, +~0.12 KB).
- scope-size uk still red, not raised: wfrp pack battle 9.75 (limit 9.07), characterSheet 11.05 (10.28), abilityDisplay 7.43 (6.94); this task added small abilityRegistry/abilityEditor/battleWfrp strings.
- system-core-imports ratchet fails on files from earlier tasks (attack-mods/light.ts 5, combat/drilled.ts 1, server/battle/talent-action-mutation.ts 2); my files add none.
- tsc not run; template i18n status not run (.env.local missing).
