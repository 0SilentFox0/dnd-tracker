# P13 final review (main...feat/ability-coverage-p13, 9761d1d64)

Excluded: the tsc fixes in flight (TextField, ally-next-to-target, burst.ts:62, move-self.ts:153, tests).

## Critical
None found.

## Important
1. **Djinni whirlwind carry skips the main case.** `lib/utils/battle/spell/zone-fire.ts:401` tags `carriedByZone` only on effects applied by a zone *trigger*. Creatures caught when the whirlwind is cast get `restrained` from `spellEffects` with no tag (D3 report confirms this). So on drift (`zone-schedule.ts:238`) or a manual move (`zone-move.ts:104`) they stay behind, still restrained, with the linked 6d6 dot. RAW: "creatures restrained by the whirlwind move with it". The FULL verdict is over-claimed.
   Fix: when the cast creates a zone with `move.carry` (server `finalizeCast`/`spellTerrainEffects`, where the zoneId is known), tag the effects the cast just applied to targets inside the area. Add one integration test: cast, then drift, then check positions. Today only unit tests in `zone-carry.test.ts` cover this.
2. **SRD template not regenerated.** `data/templates/srd-5.2/spells.json` still has the old rows for all nine D1–D3 rows (wall-of-ice, reverse-gravity, animate-objects, conjure-celestial, prismatic-spray, kraken fling, solar, centaur, djinni). None has `remnant`, `sourceTurnStart`, `spell_mod`, `huge`, `carry`, `aimEnd` or `centre`. Only the infernal-tail `fromSpell` line made it in. So the verdict flips describe content the template does not ship, and the overrides were never validated by the export path.
   Fix: regenerate srd-5.2 templates, then run `pnpm content:coverage --template srd-5.2` and the Grim run. Confirm 158/1 monsterActions and 281/42 spells before merge (D6: "coverage script not run").
3. **animate-objects verdict contradicts itself.** `verdicts.json` says FULL with reason "stat block written from memory, not checked against the SRD text". A FULL should not rest on unverified data. The values match my recollection of the 5.2 block:
   - AC 15; HP 10 / 20 / 40; speed 30
   - immune to poison and psychic; immune to charmed, exhaustion, frightened, paralyzed, poisoned
   - Slam: 1d4+3 / 2d6+3+mod / 2d12+3+mod; upcast +1d4 / 1d6 / 1d12
   - Blindsight 30 ft is absent; it is irrelevant to the engine.
   Fix: check against the SRD 5.2.1 PDF, then reword the reason to the real simplifications: one size per cast, upcast as an average, minimum count 1.

## Minor
4. `resolve-effects.ts:366` runs `lateBursts()` in a dry run too, but the `teleportSelf` above it is `!params.dryRun`-guarded. The solar preview centres the 10-ft burst on the pre-teleport spot. Fix: guard `lateBursts` the same way when a teleport is present, or skip the late phase in dry runs.
5. `healed.fromSpell` (`lib/utils/abilities/registry/effects/hp.ts:294`) is set only for `event.type === 'spellCast'`. A spell heal delivered by a zone trigger (conjure-celestial searing light heals allies) or a spell-granted ability does not close the infernal wound, but SRD says "after a spell restores Hit Points". Fix: also mark heals whose source has a `spellId` (zone fire `src.spellId`).
6. `QUALITY_LIST_CODEC.parse` (`systems/wfrp/rules/ability-effect-row-kit.ts:27`) uses `previous.find` by key. Two refs with the same key (two `inflict` with different conditions, which `QualityRefSchema` allows) both collapse into the first one on any edit. Fix: prefer `previous[i]` when its key matches, then fall back to `find`.
7. Two different functions are named `freezeSpellRoll`: the new export in `cast/freeze-spell-roll.ts` and a private one at `cast/effects.ts:27` with other semantics. Rename one (e.g. `freezeGrantSpellRoll`).
8. `BuildCastStateInput.source` (`build-state.ts:19`) is now unused after the switch to `phase.spell`. Drop it from the input and the `index.ts:107` call.
9. `sustain-zone-mutation.ts` does not check `magicModel === 'canon5e'`; only the hook does (`useSustainZonePanel.ts:36`). A direct API call works in the legacy model. Add the edition guard server-side (cheap; BattleRuleError like dispel).
10. Every drift of a carrying zone re-fires `onEnter` (a new save and a refresh of restrained) on bearers it carries, in a new round, because `zoneHits` is per round (`zone-schedule.ts:238` → `shiftZone`). This is harmless today but noisy in the log. Consider skipping carried bearers in the shift's enter pass.
11. `breakFree` (`systems/d20/rules/actions/break-free.ts:117`) crits on a natural 20 only and ignores an expanded crit range (Champion). Reuse the attack crit threshold helper if one exists.

## Verified OK (no action)
- `build-state.ts:85` passes the expanded spell to `computeSpellPower`. Only WFRP implements `spellPower`; it reads `damageBonus`, `casting.magic` and now the variant. Expansion changes `effects`, targeting and durations, not those inputs. `soakSpellHit` and `wfrpLoreAttribute` already receive the expanded spell.
- Burst phases:
  - early = target-centred, as before
  - late = runs after push, moveSelf and teleport
  - with radius 0 on `aim`, only the creatures standing on the aimed cell are caught
  - `excludeTargets` skips the flung target and the solar itself
- `source-saves.ts`: rolled once at the source's turn start, skipped at the holder's turn end. A 2-round duration survives until the caster's next turn in either initiative order (the arm-then-count rule).
- Wall-of-ice remnant: hazard cells keep `zoneId`/`untilRound`, are not damaging cells, and are removed with the concentration zone; the trigger is upcast once at cast. Zone upcast bumps the first NdM inside `amount.formula`. `spell_mod` resolves with the caster as owner at zone fire (`zone-fire.ts:387`).
- Fury: `meleeHit` is set only under the canon gear model, but only the canon profile has the extended psychology model, so the turn reset is correct.
- `vsMark`: the owner is the grant bearer and the mark source is the hunter.
- Sustain mutation follows the dispel pattern (`requireActor`/`assertCanAct`, action spent, preset roll same as dispel). On failure the zone is pruned through `replaceTerrain` → `withoutOrphanZones`.
- `fromSpell` matches the SRD text. Zod 4 accepts the `spellFailure` refine inside the union. The core diff names no system.
