STATUS: DONE_WITH_CONCERNS
Task: 18 calm-emotions (A-INDIFF, A-OPT-SUPPRESS) + FALL-1, GRANT-MOVE-COST, SUMMON-COUNT
Commit: bd14bee19 (feat(p11d2): indifference, fall damage, movement-cost casts, ability-based summon count)
Changed files: marker `indifferent` (kinds.ts, conditions/indifferent.ts, attack/assert-allowed.ts + 3 callers, spell/targeting/resolve.ts, engine/core/event-ends.ts); chooseOne += suppressConditions with new `immune` (schema.ts, spell/cast/suppress-conditions.ts, state.ts); dealDamage.fall + flag noFallDamage (schema/effects-state.ts now holds DealDamageSchema, registry/effects/damage-fields.ts, engine/effects/fall-damage.ts, hp.ts, spell/cast/deal-damage.ts, flags-spell.ts, flag-rows-spell.ts); grantCast cost `movement` + moveFeet (schema-grants.ts, spell/grant-move.ts, cast/grant-cast.ts, cast/finish.ts, resolve-source.ts, SpellGrant.moveFeet) + inline `teleportSelf` (inline-grant.ts); summonInline.count `number | {ability}` (schema.ts, cast/summon-inline.ts); overrides spells-riders.ts (calm-emotions), spells-utility.ts (feather-fall, reverse-gravity, tree-stride, animate-objects); i18n uk/en (abilityRegistry, abilityEditor, editors, battleLog, battleActions, errors); api-errors-ooc.ts; openapi ceilings; describe-golden snapshot; file-size ratchet lowered (effects.ts 693->657, registry/effects/index.ts 658->654).
Tests: p11d2-calm.test.ts (5), spell-overrides-p11d2-calm.test.ts (10), spell-overrides-p11d-ab feather-fall row updated; pointed runs of lib/utils/battle, lib/utils/abilities, lib/i18n, lib/utils/spells, components/spells, scripts/srd/__tests__, lib/server/battles/__tests__/mutations -> PASS except KNOWN RED.
Data rows: calm-emotions (chooseOne: suppress+immunity | indifferent breakOnDamage), feather-fall (native, flag noFallDamage 10 rounds), reverse-gravity (both damage effects fall:true), tree-stride (grantCast movement 10 ft, inline teleport 500 ft), animate-objects (count {ability:'spellcasting'}, Large fixed 2).
Concerns: see below.

STATUS: DONE_WITH_CONCERNS
Task: 19 zones-1 (ZONE-NOTELEPORT, ZONE-SPELLBLOCK, D20-MISSILE)
Commit: d77bb9be7 (feat(p11d2): teleport-blocking and spell-blocking zones, d20 missile walls)
Changed files: zone-schema.ts (ZoneTeleportSchema, ZoneSpellBlockSchema), zone-schema-factory.ts, types/battle-grid.ts, spell/zone-hazard.ts, new spell/zone-teleport.ts (teleportBlocked), spell/cast/move-self.ts (teleportTo gate), cast/resolve-effects.ts, registry/effects/push.ts, leave-map.ts, spell/zone-missile.ts (lineBlockedByZones + spellBlockedBy), new targeting/ward-filter.ts + resolve.ts, systems/d20/rules/attack/{missile.ts,resolve.ts}, participant/ability-mod.ts (statblock ratchet fix for T18), i18n battleLog/battleActions/battleD20, overrides spells-utility.ts (forbiddance, private-sanctum, tiny-hut, hallow, forcecage, magic-circle), openapi ceilings.
Tests: p11d2-zones.test.ts (8), zone-teleport-ward.test.ts (3), missile-wall.test.ts (3), spell-overrides-p11d2-zones.test.ts (5); pnpm test:ratchets -> only KNOWN RED scope-size; pnpm cycles 0.
Data rows: forbiddance blocksTeleport in; private-sanctum new zone (cube 30, blocksSight, blocksTeleport both, 24 h); tiny-hut blocksSpells maxLevel 3; wind-wall unchanged (already blocksMissiles ammunition/thrown); hallow both (6 types), forcecage out+Cha save, magic-circle in+Cha save (5 types) with no metric.

Concerns
- OpenAPI ceiling now 237_300 (measured 237.22 KB; T18 +0.87 KB -> 236.73, T19 +0.49 KB), all 3 tests, comments added.
- KNOWN RED, new measured values: tool-schemas toolResultChars 31_017 (was 30_523, +494; request 30_500 -> 31_050); scope-size uk spells/[spellId] 74.07, spells/[spellId]/edit 82.53, units/[unitId]/edit 89.37, units/new 88.73 (unchanged by T19).
- T18 commit alone leaves ratchet statblock-guard red (summon-inline read abilities.modifiers); fixed in the T19 commit via participant/ability-mod.ts.
- A-INDIFF: ally-harm ending ignores line of sight (applyEventEnds has no map); indifferent blocks attacks and hostile spell targeting against the source's whole side.
- A-OPT-SUPPRESS: chooseOne options hold one effect, so option 1 uses `suppressConditions.immune: true` (new field) to add conditionImmunity.
- SUMMON-COUNT: ability enum also accepts 'spellcasting' (caster's casting ability, default Int); Large animate-objects stays count 2; editor hides the count field for ability counts. 5.2 Animated Object stat block values were NOT changed: no 5.2 stat block data in repo to verify (the existing numbers may still be the 2014 ones).
- GRANT-MOVE-COST: "once per round" via abilityUsage.lastRound; movement is paid in cells; book badge still shows 'action' for the grant (noAction is set so no action is spent). InlineCast gained `teleportSelf: true` (inline effects cannot carry teleportSelf).
- feather-fall is now native (flag), not utility; old 11d-1 test updated. Cast time "reaction" comes from the spell data, not the override.
- private-sanctum cube fixed at 30 ft (canon 5-100); only teleport and sight modelled.
- Zone save for teleport wards (forcecage/magic-circle) is rolled with zone DC; paths without an rng gate (none currently) block.
- D20-MISSILE detection: ranged attack with trait or properties text containing ammunition/thrown; attacks lacking both are not stopped. Result is an auto-miss line, not a request rejection.
- storm-of-vengeance not given blocksMissiles (no metric).
- Not run (per rules): srd:build, tsc, repo lint, full suite.
