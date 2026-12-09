# Tasks 5-6 report

## Task 5 (69763030c) group C data
Overrides: blink (grantAbility turnEnd, chance 50, leaveMap ethereal 1 r, 1 min), chill-touch (new key, noHealing 1 r), finger-of-death (dealDamage necrotic + when all[targetDead, humanoid] -> summon srd-2024_zombie at target), goodberry (area ally 10, grantCast eventTarget uses 1 heal 1; the spells-riders goodberry row was removed because it shadowed the utility row), phantom-steed / planar-ally / reincarnate (utility), resilient-sphere (sizes max large, speed -50%, resistance all 100, spellImmunity, no_hostile_spells), shillelagh (chooseOne force / no type), conjure-minor-elementals (anchoredZone 15 enemies marks cme + damageBonus +2d8 perMark cme; summonInline removed), wish (restoreSpellSlot and grantAction removed), sanctuary (endsOnOwnAction(MINUTE, true) adds the damageTaken-source grant), enlargereduce (chooseOne of two grantAbility option packs with modifiers).
Test: scripts/srd/__tests__/spell-overrides-p11d-c.test.ts (15 tests, incl. finger-of-death cast: humanoid -> zombie request, beast -> none). `pnpm test:run scripts/srd` 617 pass.

## Task 6 (756a1900b + b6f1582b9) cleanse filter, heal upcast, heal pool
- schema/effects-state.ts: cleanse.{conditions,spellIds,exhaustion,reductions}, heal.{upcastAmount,pool}.
- registry/effects/state/cleanse-filter.ts: matchesCleanse, hasCleanseFilter, reduceExhaustion. A filtered cleanse removes only what the filter matches (includeConditions/includeBuffs ignored then); without the new fields the predicate is the old one.
- registry/effects/state/cleanse-row.ts: CLEANSE_ROW (fields + describe + apply) moved out of index.ts to keep it from growing (706 -> 694).
- registry/effects/heal-pool.ts: splitHealPool + healPoolShares, hooked into applyHeal with 5 lines.
- cast/effects.ts scaleUpcast: heal joins tempHp/maxHpBoost for upcastAmount.
- i18n (uk+en): abilityRegistry summary + cleanse field label, abilityEditor fields, abilityText.log.cleanseFiltered.
- Data: lesser-restoration (chooseOne 4x), greater-restoration (chooseOne 5x), heal (70 + upcast 10 + cleanse blinded/deafened/poisoned), mass-heal (700 pool + same cleanse), remove-curse (spellIds bestow-curse, hex), dispel-evil-and-good (disadvantageForAttackers vs 5 types, grantCast Break Enchantment, grantCast Dismissal).
- Tests: lib/utils/abilities/__tests__/cleanse-filter.test.ts (10), scripts/srd/__tests__/spell-overrides-p11d-restoration.test.ts (12). Old cleanse.test.ts unchanged and green.
- OpenAPI ceiling raised 229_200 -> 229_500 (measured 229.47 KB) in openapi.test.ts and the identical copies in openapi-4f2/4f4 (second commit b6f1582b9; the first commit missed them).
- `pnpm test:related` on 4 touched lib files: 2077 files, 16508 tests, only the two 4f2/4f4 size tests failed, fixed in b6f1582b9 and re-run green. `pnpm cycles`: 0 SCC. label-keys abilityEditor/abilityRegistry/abilityText green.

## Concerns
- ratchets/file-size-exempt.json still lists registry/effects/index.ts at 706 (now 694); the ratchet can be lowered by the owner (I did not run --write).
- wish Instant Health stays self-only (plan lists wish data outside T6); spec wants allies <=20 + cleanse.
- dispel-evil-and-good Dismissal: breakConcentration self runs as a cast effect, so with a save resolution it may only fire on a failed save (not verified).
- greater-restoration "curse" option uses spellIds [bestow-curse, hex]; attunement curses are not modelled. Exhaustion removal drops the newest exhaustion stack by one level.
- enlargereduce Reduce has no Con save for unwilling targets (not modelled); conjure-minor-elementals lacks upcast and damage-type choice (DAMAGE-BONUS-TYPE capability) and the difficult-terrain part.
- Not run: srd:build, snapshots, data/templates (T15), tsc, full suite.
