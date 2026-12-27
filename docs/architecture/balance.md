# Fair battles (balance)

There is no difficulty setting. `lib/utils/battle/balance` (`computeFairScaling` in `fair.ts`, on top of `party-power.ts` and `enemy-scale.ts`, the setup hint in `hint.ts`; `pickEnemyRoster`; constants in `lib/constants/battle/balance.ts`) scales enemy units to the party power. The battle setup UI (via `useFairBalance`) and the battle start (`start-fair-scaling.ts`) call the same function. In the XP mode (`rules.encounters.balance: "xp"`) neither of them scales — see below.

The numbers come from the system's `server.balance`; a base without the slot has none: the setup shows no hero numbers, the start fields enemies as built and the unit library keeps the plain row reading.

## Applying the scale

Start writes `hpMultiplier`/`damageMultiplier` into the enemy unit's `battleData` (snapshot, no migration), and the engine applies `damageMultiplier` after modifiers, before resistances (`lib/utils/battle/damage/balance-multiplier.ts`). It scales weapon and spell damage, crit and counterattack bonuses, additional-damage lists and miss `guaranteedDamage`; flat ability damage (`dealDamage`, `applyDot`, `damagePerRound`) is intentionally not scaled.

## Actions of a turn (pace)

`paceOf(rules)` (`balance/pace.ts`, server only) says how many attacks a turn brings on each side against the single one the formula counts: `attacks × (1 + extra turn − lost turn) + strike back`. `attacks` = `min(attack limit, floor(pool / attack price))` of the campaign's own action budgets (`attacksOf`; movement and spells are not subtracted), 1 in a system turn; the shares come from `previewOdds` of the DM's own mechanics (ready ones are not counted; a lost turn only for `turnStart` mechanics). The DM's own mechanics count even when the section is `system`; the pace never drops below `MIN_PACE`. It takes the full rules, not `withoutMechanics`, and travels to the setup screen as `pace` of the balance stats into `PartyPower.pace`, the same as the start builds it.

The scaling is counted per one action; `computeFairScaling` then gives enemy HP `× heroes` and enemy damage `÷ units`, so the fight keeps its length and every bound moves with the pace. `target`/`base`/`reached` in the result are already in turn terms. Allied creatures and enemy heroes are converted to the pace of the side they are measured against; under `extraAttacks: 'once'` a multiattack (`UnitStats.strikes`) counts once a turn (heroes' own extra attacks are not known to the formula, so a hero with Extra Attack is overrated under `once`). In the XP mode nothing is scaled, so the pace does nothing there.

Measured with `pnpm balance-library --actions=three` (6 fights per row, no map, so movement is not counted): 73.6% wins against 77.4% on the default rules. Accepted by the owner on 2026-12-27 as it is. Known deviations: caster parties 68.8% against 91.7% (the pace multiplies hero damage without asking how many turns the slots last), level 10 martial parties 27% against 54% (cause not found).

## High-level parties

Parties above L6 (average hero level, `heroLevel` in `PartyPower`) get a higher enemy target — `HIGH_LEVEL_DPR_BOOST`/`HIGH_LEVEL_HP_BOOST`, 0 up to L6, then linear: ×1 at L10, ×2 (cap) from L14 — because high-level abilities are not in the hero power formula.

## Unit power

Unit power is weighed by defenses: the formula accounts for unit AC vs the party's weapon to-hit, the unit's resistances (read from the participant the battle builds, `balance/resist.ts`) to the party's weapon damage types/kinds and spell share, and unit to-hit vs the party's average AC (`hit-chance.ts`, `REF_HERO_HIT`/`REF_UNIT_HIT`).

A unit whose spell beats its weapon counts spell damage against this party (`unitSpellDpr`): the failed-save share (party average save mod vs DC 8 + prof), the party's spell resist to the damage type, and only `UNIT_SPELL_SLOTS` casts over `TARGET_ROUNDS` (the weapon covers the rest).

## Summons

Summon targets (units a spell or ability summons by `unitId`, `summonedUnitIds` in `unit-library.ts`, flagged `summon`) are left out of the per-tier scaling ceiling (`weakestPerTier`, lower quantile `TIER_CEILING_QUANTILE` of the units a DM fields) and are never offered by `pickEnemyRoster`.

## XP mode (5e)

`rules.encounters { balance: "fair" | "xp", edition: "2014" | "2024" }`. The XP budget (difficulties, party thresholds, monster-count multiplier) is the slot `progression.encounterBudget`, read with `encounterBudgetOf(rules)`; d20's DMG tables are in `systems/d20/constants/encounters.ts`, and in a system without the slot `xp` behaves as `fair`. In `xp` the setup shows `XpBalanceSummary` (`setupXpBudget` → `computeXpBudget` in `balance/xp-budget.ts`: DMG 2014 per-hero thresholds × the monster-count multiplier with the party-size step, or DMG 2024 per-hero budget without a multiplier; units without CR go to `missingCr`, NPC enemies are ignored); the battle start skips `scaleEnemiesForFairBattle`; autopick (`balance-post`, `xpDifficulty`) uses `pickXpRoster` (one unit kind, the band from the chosen threshold up to the next one). Unit XP comes from `unitXp` (manual `xp`, else `progression.unitRating.xp` of the system: the CR table in d20); `UnitStats` carries `cr`/`xp`, a CR unit's spell DC adds its best Int/Wis/Cha modifier and its weapon DPR is multiplied by `multiattack`.

## WFRP hit model

The wfrp `hitModel` (`systems/wfrp/rules/combat/damage/hit-model.ts`): `durability` also scales by the defender's TB (on top of AP and Ward), so wfrp fair scaling changes even for units without Traits. The `damage` formula no longer adds SB to `noSb` weapons or to participants with no attacks.
