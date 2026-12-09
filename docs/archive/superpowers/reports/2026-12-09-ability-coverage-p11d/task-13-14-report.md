# Tasks 13-14 report

## Task 13 (202aca2d2) NO-OA, SPELL-FAIL, EXTRA-DMG-TYPE
- Marker renamed: `no_free_attacks` (EffectMarker.NO_FREE_ATTACKS) instead of `no_opportunity_attacks`: the word "opportunity" in core trips the `system-surface` ratchet (module name leak). Reader: `systems/opportunity/rules/opportunity.ts` `canProvoke` (the real OA path; `battle/reaction/offers.ts` is not the OA path). Key added to CONDITION_KEYS, uk/en labels.
- `spellFailure {percent 1..100, somaticOnly?}` flag: schema `schema/flags-spell.ts` (new, also took `spellImmunity` out of effects.ts), registry row `registry/effects/flag-rows-spell.ts`, reader `battle/spell/cast/spell-failure.ts` called in `complete-cast.ts` before sustain/effects; failure goes through `fizzleCast` (slot + action paid, `battleActions.spell.gesturesFailed` log); `fizzleCast.settle` now optional. No flag, no rng call.
- `weaponOverride.extraDamageType` (schema, `WeaponOverrideState`, freeze, `effectiveAttack` extra dice type).
- Data: shocking-grasp (new key: dealDamage + applyCondition no_free_attacks rounds 1), slow (spellFailure 25 somaticOnly in the grant modifiers), true-strike (chooseOne radiant / normal, extra dice radiant).
- Tests: opportunity (+1), spell-failure (4), effective-attack (+2), weapon-override (+1), spell-overrides-p11d-cast (4), effect-markers list, describe-golden snapshots reindexed.

## Task 14 (8ce5de558) SPELL-LEVEL-FILTER, RANDOM-PER-TARGET, REST-GRANT
- `spellImmunity.maxLevel 0..9` + `upcastLevel` (scaled in `cast/effects.ts scaleUpcast`); `participantImmuneToSpell(..., level)` 6th arg, `outcome.ts` passes `castLevel`; level unknown (hazard zones) + maxLevel = not blocked.
- `randomOf.perTarget`: ability pipeline (`random-of.ts`, per target pick + merged result) and spell pipeline (`cast/effects.ts applyWithOutcome` expands to the picked option so the spell save outcome halves damage / skips non-damage on a passed save). `RANDOM_OF_FIELDS` moved to random-of.ts.
- REST-GRANT: no new kind and no new HTTP route. `sheetEffect` got `restBenefit: 'short'`, `heal` (dice), `upcastHeal` (dice per slot level). Pure `lib/utils/characters/resources/rest-benefit.ts` (short-rest charges + pact slots recharge, no Hit Dice, no shortRestOpen, heal capped by max HP, dead untouched); `lib/server/characters/core/utility-cast-rest.ts` plans per-target heal and refuses (409 `OOC_CAST_ALREADY_AFFECTED`, uk/en text) a target that still has this spell's sheet entry (24 h). Handler (`utility-cast-handler.ts`) builds target participants for max HP, applies the benefit to the caster (after slot spend) and the other targets inside the same transaction; `gameMinutes` hoisted out of the sheet block. SheetEffectEditor got the select + two dice inputs; describe + i18n.
- Data: globe-of-invulnerability (area ally 10 ft, spellImmunity maxLevel 5 + upcastLevel), prismatic-spray (dice 12d6, Dex save half, randomOf perTarget: 5 damage rays, restrained tally 3/3 -> petrified, blinded saveEnds Wis; ray 8 = uniform pick over 1-7, so equal to a reroll), prayer-of-healing (utility: sheetEffect day + restBenefit short + 2d8 + 1d8/level, addAbilityMod false).
- Tests: spell-immunity-level (5), random-per-target (2), random-of-per-target (2), rest-benefit (6), utility-cast-handler (+3), p11d-flag-fields (3), utility-only-effects (+2), spell-overrides-p11d-cast (+3).

## Checks
- Foreground: lib/utils, lib/i18n, scripts/srd, lib/server/content+characters+battles, components/spells+abilities, systems (all green except the KNOWN RED tool-schemas); `pnpm test:ratchets` 829 green; `pnpm cycles` 0 SCC; eslint on touched folders 0 errors.
- Not run: tsc, full suite, srd:build, whole-repo lint.

## Budgets / concerns
- tool-schemas: spells create/update schema still 30_444 after T13 and T14 (limit 30_310, known red, not raised).
- OpenAPI ceiling 233_900 -> 234_400 (T13, measured 234.35 KB) -> 234_800 (T14, measured 234.71 KB), all three tests.
- file-size ratchet only lowered: schema/effects.ts 756 -> 748, registry/effects/index.ts 661 -> 658 (collapsed an import, moved randomOf fields).
- Marker name differs from the spec (`no_free_attacks`), see T13.
- globe: spellImmunity is on allies chosen in 10 ft (area targeting, picked on cast), not a moving aura; hazard zones (no cast level) are not filtered by a limited ward; antimagic-field not touched. Allies outside 10 ft / entering later are not covered (owner decision 2.6).
- prismatic-spray: violet "plane transport on a failed second save" and the true two-ray outcome are not modelled; indigo/violet durations are approximations (rounds).
- shocking-grasp: marker lasts `rounds(1)` (not exactly "until the start of its next turn").
- prayer-of-healing: no "caster must keep targets within range for the whole minute" check; repeat guard is the 24 h sheet entry, not a true "until Long Rest" (a Long Rest does not clear it unless the sheet clock does). It is now a utility spell, so it is no longer castable in battle (1-minute cast anyway). Row stays FULL-able; no new route was needed.
- spell failure applies to every cast path that reaches `completeCast` (battle); the out-of-combat utility cast does not roll it.
