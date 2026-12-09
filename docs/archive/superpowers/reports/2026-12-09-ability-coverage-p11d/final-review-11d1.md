# 11d-1 final review (feat/ability-coverage-p11d, `git diff main...HEAD`, T1–T15)

Read-only review. No tests were run; findings come from reading the code and scanning the template data. Known red (tool-schemas budget) is excluded.

**Counts:** Critical 0 · Important 4 · Minor 9

---

## Important

### I1. mass-heal: `heal.pool` is never split in a spell cast; every ally heals up to 700
- **Where:** `lib/utils/battle/spell/cast/resolve-effects.ts:85` sends each per-target effect to `applyTo(…, id, …)`. `effects.ts` `runEffect` then calls `applyEffect` with `targetIds: [id]`. `lib/utils/abilities/registry/effects/hp.ts:204` computes `healPoolShares` over that single-id list. Data: `scripts/srd/overrides/spells-utility.ts:650` (`{ kind:'heal', amount:700, pool:true }`, no `target` → `isPerTarget` is true).
- **Failure:** cast mass-heal with 4 hurt allies (maxHp 300 each, all at 1 HP). Each ally gets the full `min(700, room)`, so 1196 HP goes out instead of 700 split. The pool only works on the ability path, where `applyEffect` receives all targets at once. The restoration test only schema-parses mass-heal. No cast-level test covers the split. The FULL verdict (spec §11 p.2) is not true as built.
- **Fix:** dispatch a `pool` heal once with all `targetIds`, either by making `isPerTarget` false for `heal.pool` or by grouping in `resolveEffects`. Add a cast test with ≥2 allies whose total room exceeds the pool.

### I2. ensnaring-strike: upcast now adds non-canon on-hit damage
- **Where:** T7 data `scripts/srd/overrides/spells-riders.ts:200-204` adds `upcastDice: 1` to a rider with `extraDice: '0d6'`. On main the row had no `upcastDice`. `riderDice` (`lib/utils/battle/spell/cast/hit-rider.ts:30`) turns `0d6` into `Nd6` immediate piercing on the hit. `scaled(effect.save.onFail)` (`:80`, `:124`) also bumps the restrained dot.
- **Failure:** cast at level 3. The hit deals an extra 2d6 piercing up front, and the dot is 3d6. Canon: no on-hit damage; "the damage" is only the 1d6 per turn while restrained (+1d6 per level). Searing smite is fine because its canon scales all of its damage.
- **Fix:** skip `extraDice` scaling when the base count is 0 in `riderDice`, or add an explicit scope such as `upcastScope: 'effects'`. Add a test for ensnaring-strike at slot 2: no immediate damage, dot 2d6.

### I3. protection-from-poison: `saveAdvantage.vsConditions` only works against spells, not monster poison
- **Where:** only `lib/utils/battle/spell/cast/outcome-save.ts:140` fills `SaveSource.conditions`, and only from top-level `applyCondition` of the spell. These other save rolls pass no `conditions`:
  - ability initial saves (`lib/utils/abilities/engine/core/initial-save.ts:52`, the monster bite or sting path)
  - zone saves (`lib/utils/battle/spell/zone-fire.ts:201`)
  - hit-rider saves (`attack/process/hit-rider.ts:154`)
  - save-ends rolls (`systems/d20/rules/saves/save-ends.ts`)
  - nested `chooseOne` and `when` branches
- **Failure:** a giant spider's poisoned bite makes the target roll without Advantage, even though protection-from-poison is active. The same happens on the end-of-turn save to end poisoned. Canon: "Advantage on saving throws to avoid or end the Poisoned condition". The main use case does nothing, so the FULL verdict is overstated.
- **Fix:**
  - `initial-save.ts`: pass `conditions` from `ability.effects` (`applyCondition`, also inside `when`/`chooseOne`).
  - Save-ends: pass the markers of the effect being saved against.
  - Zone triggers: pass the trigger's `applyCondition` list.
  - Add tests for a monster ability save and a save-ends roll.

### I4. Verdict honesty: enthrall FULL plays the opposite of the canon combat core
- **Where:** `scripts/srd/overrides/spells-utility.ts:1319` (`hostileSave(area('enemy', 20, 60), …)`).
- **Failure:** canon says "Any creature you or your companions are fighting automatically succeeds on this save". In a battle every enemy is being fought, so in canon enthrall has no effect on them. The model gives each hostile a −10 Perception save, which is exactly what canon rules out. The T4 report notes that the spec's `side all` was not done.
- **Fix:** mark enemies as auto-success (`saveModeIf actorIsEnemy → …`; an `autoSuccess` mode does not exist yet), or keep the row PARTIAL with a key. Do not leave it FULL.

---

## Minor

### M1. Ability-use light check evaluates the whole condition with `event: null`
`lib/utils/battle/pipeline/ability-use.ts:178`. Any active ability whose `condition` mentions `inLight` is now checked at use. A compound such as `all[inLight dim, attackKind melee]` or `weaponTrait` is then always false and gets refused with `BATTLE_ABILITY_CONDITION_UNMET`. Homebrew abilities with `inLight` that used to work now get refused when the light is wrong. No current template is affected (only boon-of-the-night-spirit). Fix: evaluate only the light sub-conditions, or document it.

### M2. Triggered-ability validation widened beyond scope
`lib/utils/abilities/schema/ability.ts:135` changed `isSystemEffectKind` to `isStaticSystemEffectKind`. Besides `d20Grapple`, triggered abilities now accept every non-static system kind with no test: `wfrpCrit`, `wfrpCorruption`, `wfrpAilment`, `wfrpArmourWear`, `wfrpOnCritTaken`, `wfrpFortune`, … and the deathsaves/morale rows. Fix: allow only rows that opt in (e.g. `row.triggerable`), or add tests per kind.

### M3. `ownAction` states survive some action/reaction spends
`endOwnActionStates` is hooked into `applyMainActionUsed`, `applyBonusActionUsed`, the reaction execute, opportunity attacks and `spendCastEconomy`. These paths set the flags directly and skip it:
- `systems/d20/rules/reactions/readied.ts:90` (readied reaction)
- `lib/utils/battle/attack/critical.ts:230,236`
- `lib/utils/battle/maneuvers/dive.ts:52,101`
- `systems/wfrp/server/battle/talent-action-mutation.ts:174`

Example: night-spirit invisibility stays up after a readied reaction. Fix: route these through the helper, or add a single "flag flipped" hook.

### M4. `unarmed` trait only on the hit event
`lib/utils/battle/attack/process/hit.ts:293` adds `unarmed` for `default-melee`. The attack-phase event (`systems/d20/rules/dice/roll-mods.ts:353`) still carries only `attack.traits`, so `weaponTrait unarmed` holds on `hit` but not on `attack`. Fix: put the trait on `ExtractedAttack.traits` in `extract-attacks.ts`, so both events see it.

### M5. Natural expiry does not cascade `linkedTo`
`decreaseEffectDurations` / `end-turn-cleanup.ts:71` drop expired effects without the `linkedTo` cascade that `removeEffects` does. A linked flag, grant or dot with a longer duration than its anchor outlives it. This was already true for `dot`. LINK now widens it to grants and flags (contagion, suggestion). Fix: after expiry, also drop effects whose `linkedTo` id disappeared.

### M6. prayer-of-healing refunds the pact slot it was cast with
`lib/server/characters/core/utility-cast-handler.ts:299` runs `rest.apply` after `slotsSpent`. When the caster is a target, `applyRestBenefit` clears `PACT_KEY` spends, including the one just paid. This is defensible as "short-rest benefits", but it makes the cast free for pact casters. It is also not mentioned that Hit Dice spending is dropped from "Short Rest benefits" (spec §11 p.3 accepted it). Fix: apply the rest benefit to pre-cast resources, then the spend. Or document it.

### M7. A DM-moved free zone uses up the caster's free move
`lib/utils/battle/spell/zone-move.ts:101` (`markZoneMoved` also runs for `isDM`). Fix: skip `movedRound` when `isDM && actorId !== zone.casterId`.

### M8. `spellFailure` rolls on every cast path
`complete-cast.ts:63` → `spell-failure.ts`. It also rolls on DM casts, legendary casts and item/grant casts (`grant.noAction`). Canon (Slow) applies only to the affected creature's own spellcasting. Fix: skip it for `isDMCast` and `isLegendaryCast`, and decide what grants should do.

### M9. Other FULL rows that need an honest caveat (approximations, not blockers)
- **globe-of-invulnerability:** `spellImmunity maxLevel 5` sits on allies fixed at cast. It also blocks spells of level 5 and lower cast from inside, including the caster's own heals and buffs on covered allies (`spell-immunity.ts` has no "from outside" check).
- **resilient-sphere:** targets enemies only. `spellImmunity` with no level cap blocks every spell. Nothing stops the enclosed creature from damaging things outside (no `no_damage_dealt`).
- **holy-aura:** a fixed set of allies picked at cast, not an emanation.

Consider PARTIAL keys (`AURA_FIXED_AT_CAST`, `BARRIER_DIRECTION`), or accept them explicitly in STATUS.

---

## Verified (no finding)

- **T1 is a pure move.** ab501d3d8 touches no test files. The file-size ratchet only shrinks: `flags.ts`, `hp.ts` and `schema.ts` left the list, and the others went down. `types/` and `scripts/` are outside the scan.
- **T9 `narrowEventTarget(null, targetId)`:** no `when` or `saveModeIf` that reads `actorIsEnemy`/`eventActor` exists in grim-d100 or heroes-homm. Only SRD rows (conjure-celestial, dominate ×2) depend on it. With a non-null event, behaviour is unchanged.
- **T11 `fireTrigger` actor = creature in zone:** same scan, no Grim/HOMM zone `when` reads the actor.
- **A-CHARM-IMM:** no Grim/HOMM template mentions `charmed`. The added test covers it.
- **Byte-identical paths:**
  - cleanse without filter fields: same predicate, and `failedCureSaves` rolls nothing without `cureSave`
  - `dot` without `tick`: the `applyDOTEffects` pick defaults to `!tick`
  - `hitRider` without `onHit`/`upcastDice`: `scaleRiderEffect` returns the same objects when `extra=0`
  - `grantCast` without `upcastDice`: `scaledInline` returns `cast` when dice are unchanged
  - `spellFailure` without flags: no rng draw
- **TURNSTART-SKIP:** only effects with ids that are new in `updated` are added to `original`.
- **LINK:** no anchor means not attached, in all three readers (`static.ts`, `hp-dot.ts`, `grant-ability.ts`). The anchor is removed through `removeEffects` and its cascade (save-ends, cleanse, endEffect, breakOnDamage).
- **i18n:** uk and en key sets match in all 7 touched namespaces. Every new key (`d20Grapple`, `cleanseFiltered`, `cureSaveFailed`, `gesturesFailed`, `creatureTypeOf`, `targetHasConditionBySelf`, `oocCastAlreadyAffected`, `dragFree`, `spellFailure`, `maxHpLock`, `no_free_attacks`, `restBenefit`) exists in both locales.
- **Core never names a system:** `d20Grapple` and `dragFree` live in `systems/d20`. Core only reads `endOwnActionStates` through the kit.
