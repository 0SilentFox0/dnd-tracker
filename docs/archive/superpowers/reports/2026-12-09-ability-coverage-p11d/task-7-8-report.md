# Tasks 7-8 report

## Task 7 (4093f4e20) riders
- schema-grants.ts: HitRiderSchema.onHit (<=4), extraVs {creatureTypes, dice}, save.saveModeIf (shared SaveModeIfSchema, now exported from schema-targeting.ts and reused by resolution.save).
- types/battle.ts HitRiderState: onHit, extraVs, save.saveModeIf.
- cast/hit-rider.ts: copies the new fields into rider state; hitRider.upcastDice x steps is added to string dice of dot/dealDamage in onHit and onFail at cast time (scaleRiderEffect). No castLevel in state (scaling is frozen at cast).
- attack/process/hit-rider.ts: applyRiderEffects (shared loop, effectIndex base 200 for onHit, 100 for onFail), onHit runs after the rider damage and before the save, skipped when the rider hit downs the target; riderSave evaluates saveModeIf against the rider caster/target; riderDamage appends extraVs dice (creatureTypeIn, doubled on crit like the base dice).
- Data: searing-smite (onHit custom:searing con-save-ends + linked dot 1d6, upcast), shining-smite (onHit advantageForAttackers, revealed, emitLight 5/0), ensnaring-strike (saveModeIf targetSize >= large -> advantage, upcastDice 1), divine-smite (extraVs fiend/undead 1d8; header comment updated).
- Tests: lib/utils/battle/spell/__tests__/hit-rider.test.ts (+6), scripts/srd/__tests__/spell-overrides-p11d-riders.test.ts (5).
- OpenAPI ceiling 229_500 -> 230_100 (measured 230.06 KB) in all three tests.

## Task 8 (38afff601) grant casts
- InlineCastSchema.upcastDice, cantripScaling; chooseOne options += GrantCastSchema, max 12.
- grant-cast.ts: scaledInline bakes the dice into grant.inline at grant time (cast dice + upcastDice x steps, or dice x cantripTier(caster level)); grantCastsOf(effects, optionIndex) reads the chosen grantCast option of a chooseOne (index = chooseOne index). state.ts ChooseOneSpellOnlyKind += grantCast (so it is spell-only and skipped by flatEffects/expandChosen; chosenSpellOnly returns it).
- ChooseOneOptionCard: grantCast option editor (GrantCastEditor).
- Data: flame-blade (upcastDice 1, emitLight 10/10 self), produce-flame (selfCast, no cast-time damage, emitLight 20/20, hurl dice 1d8 cantripScaling; the base targeting row in spells.ts removed), conjure-fey (upcastDice 1), dragons-breath (chooseOne 5x grantCast acid/cold/fire/lightning/poison, +1d6 per level), resistance (chooseOne 11x damageReduction 1d4 perTurn damageTypes [t]).
- Tests: lib/utils/battle/spell/__tests__/grant-cast-upcast.test.ts (7), scripts/srd/__tests__/spell-overrides-p11d-grants.test.ts (6).
- OpenAPI ceiling 230_100 -> 231_700 (measured 231.68 KB; the GrantCast option duplicates the inline cast schema, ~1.6 KB) in all three tests.

## Checks
- test:related for the touched lib/scripts/component files: T7 1331 files / 11397 tests, T8 1435 files / 12035 tests, all pass. openapi x3, scripts/srd, lib/utils/battle/spell, lib/utils/spells green. eslint --fix clean (only non-null-assertion warnings in new tests).
- Not run: tsc, full suite, srd:build, data/templates.

## Concerns
- `lib/i18n/__tests__/route-scopes.test.ts` (ratchets project) fails 5 cases (dm/artifacts, feats, spell-groups, spells, units): "spellEditor (literal) in lib/utils/spells/model/schema-targeting.ts / schema-grants.ts". Not caused by T7/T8 (same failures with my ChooseOneOptionCard change reverted; no new key literals added); the files come from the T1 split (ab501d3d8). Needs a route-scope entry or move of the literal; I did not touch the budget.
- searing-smite uses `custom:searing`; the srd-5.2 `rules.json` has no `conditions.custom`, so without a `{key:'custom:searing', name, markers:[]}` entry in the template rules the condition is a no-op and the linked dot is skipped. Needs a rules/preset change (T15, controller). The test supplies the custom condition.
- Rider upcast scaling also applies to existing riders that have both upcastDice and a dot/dealDamage in onFail (only ensnaring-strike in repo data; intended). Riders without onHit/upcastDice are unchanged.
- Spec says `castLevel` in rider state / SpellGrant; I froze the scaling at cast time instead (no new state field, grant.castLevel keeps its existing meaning).
- No editor UI for hitRider onHit/extraVs/saveModeIf (JSON data only); describe-spell-only does not mention them.
- Pre-existing prettier drift in touched files was left as is.
