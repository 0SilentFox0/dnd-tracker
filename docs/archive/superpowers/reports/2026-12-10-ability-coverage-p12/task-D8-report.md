# D8 (T12) report

Commit 69134286f. Coverage grim-d100 spells: 188 / 22 / 8 / 34 (matches forecast). Tests written, not run.

- departCondition: core `teleportSelf.departCondition` (schema, describe, editor field, i18n uk/en), applied by new `lib/utils/battle/spell/cast/depart-condition.ts` through `magic.tested.attribute` to hostile adjacent creatures before teleportTo. Core names no system. Grim validator allows only "surprised" there. dark-door -> FULL.
- temper-bands: `QualityRef.minSl` + effect-level `castSl` (frozen `{cast:'sl'}`), filtered in `withEffectQualities`. Data = chooseOne of 9 ally grants (base + 8 extra qualities at SL>=3), targeting ally 5 ft, damage `{cast:'wpb'}` (caster WPB). Validator: choice of target:'targets' grants fits ally; `{cast}` now allowed inside grantAbility nested in chooseOne. -> FULL.
- cold-verdict: `wfrpBackfire {damage, plusSl}` (schema, rows, i18n, log), applied in `wfrpLoreAttribute` via `magic/backfire.ts` (loseWounds on caster). chooseOne [dealDamage spellRoll, wfrpBackfire]; validator `hostileChoiceOk`, choice with dealDamage fits enemy targeting. -> FULL.
- cleansing-burn: zone side `all`, stays PARTIAL (SUSTAIN_CHANNEL).
- Key renames: elemental-exhale CAST_VARIANT, pack-frenzy FRENZY_FURY, huntmaster-trail VS_MARK_BONUS (research gave no explicit key; E-QM vsMark).
- Tests: weapon-refs minSl, backfire, depart-condition, spells validator, model schema, describe golden fixture + snapshot entry (hand-edited, verify).

Budget requests: OpenAPI size (lib/server/content/__tests__/openapi.test.ts limit 238_400): new fields teleportSelf.departCondition (~0.05 KB), QualityRef.minSl, wfrpWeaponQuality.castSl (~0.1 KB), wfrpBackfire system kind (opaque in chooseOne; ~0.15 KB). Not measured.
Concerns: temper-bands `castSl` has no editor row field; describe snapshot hand-edited; engine for backfire relies on attribute step running only on a successful cast.
