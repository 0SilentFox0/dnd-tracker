# Prep report
Extracted `SUMMON_INLINE_SIZES`, `InlineAttackSchema`, `SummonInlineSchema` from `lib/utils/spells/model/schema.ts` (498 -> ~460 lines) into `summon-inline-schema.ts`; schema.ts re-exports `SUMMON_INLINE_SIZES` and `SummonInlineSchema`. No behaviour change.
