# 11d-1 fix wave report

Metric after: srd-5.2 spells 252/70/2/16 (was 253/69/2/16; enthrall FULL->PARTIAL), feats 20/0/1.

| finding | result | tests |
|---|---|---|
| I1 mass-heal pool | fixed: pool heals dispatched once with all cast targets (`applyPoolHeal`, `isPoolHeal`) | heal-pool-cast.test.ts (red before, green after) |
| I2 ensnaring-strike | fixed: `riderDice` does not scale a 0-dice base; dot still scales | hit-rider.test.ts (+1 case) |
| I3 protection-from-poison | fixed wide: `conditionKeysOf` (when/randomOf/chooseOne) feeds `source.conditions` on ability initial save, zone save, rider save, save-ends, cure save, spell save | initial-save, save-ends, condition-keys tests. Zone and rider paths wired but without dedicated tests |
| I4 enthrall | downgraded to PARTIAL, key ENTHRALL_FIGHTING_AUTOSUCCEED (no autoSuccess save mode) | verdicts.json |
| red: initial-rules parity | custom:searing / custom:shadow-form moved into `systems/dnd5e/rules/rules-preset.ts` (d20 base would leak into homm) | rules suite green |
| red: e4-golden | goldens updated on purpose: srd-5.2 conditions hash, initial-rules-dnd5e (intended pack content) | green |
| M1 light check | fixed: `conditionKnownAtUse` judges only the state-based part | condition-known-at-use.test.ts, night-spirit-bonus |
| M2 validator | fixed: row opt-in `triggerable` (d20Grapple only); other system kinds rejected as before | trait-effects.test.ts |
| M3 ownAction states | skipped (not asked; several call sites) | |
| M4 unarmed on attack event | skipped (not asked) | |
| M5 expiry cascade | fixed in decreaseEffectDurations and countDownAtTurnStart (not countDownRoundEffects) | expiry-linked.test.ts |
| M6 prayer-of-healing | fixed: `keepCastPactSpend` | rest-benefit.test.ts (pure helper; handler not integration-tested) |
| M7 DM zone move | fixed | zone-move.test.ts |
| M8 spellFailure | fixed for DM/legendary casts; grant casts left as is | spell-failure.test.ts |
| M9 caveats | skipped (verdict notes only) | |

Runs: `pnpm test:run lib/utils/rules lib/utils/battle lib/utils/abilities scripts/srd scripts/content` 826 files pass; `pnpm test:ratchets` 49 pass.

Process notes: I ran `tsc` once by mistake and stopped it at once (no output used). I used `git checkout` once on my own uncommitted edit of `systems/d20/rules/rules-preset.ts` to undo a wrong-home attempt; no other file touched.
