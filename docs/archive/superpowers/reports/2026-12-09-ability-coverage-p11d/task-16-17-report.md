# T16 + T17 report

STATUS: DONE_WITH_CONCERNS (both)

## T16 412515f41 (feat(p11d2): sight-bound saves, action saves, on-success effects)
- Schema: new `effects-condition.ts` (moved ApplyCondition/SaveTally/AnyCondition out of effects.ts, which dropped 748 -> 693). `applyCondition.saveEnds.{when:'noSightOfSource', by:'action'}`, `endsOn += 'outOfSight'`, `endsMinFeet`. `resolution.save.onSuccessEffects` (<=3).
- Engine: d20 `rollSaveEnds(..., map)` skips `by:'action'` and sight-gated saves while the source is seen (`seesFrightSource` added to kit); `endOutOfSight` in finishTurnEffects (map plumbed through SaveEndsContext/advance-turn); new core action `saveAgain` (catalog, schema, battle-ops type, reason, handler via rollEffectEnds); `applyOnSuccessEffects` (on-success.ts); PK-LINK: `linkedConditionId` accepts a grant anchor (granted + saveEnds), grants with saveEnds skip targets that passed the save, grant-linked dots are deferred until after grants (grant-linked-dot.ts).
- whats-new `2026-12-09-save-again` (en+uk).
- Data: fear, eyebite (chooseOne states, flee grant linked, 3 retarget grantCasts, immunityAfterSave), irresistible-dance, phantasmal-killer.

## T17 4df3e65f7 (feat(p11d2): source-only reveal, type mask, check floor, rest denial)
- Flags `revealed.to:'grantSource'` (isRevealed(…, viewer) used by bonus-math x2 and frightened), `creatureTypeAs` (creatureTypeOf used by target filter, targetCreatureType condition, hit-rider extraVs, zone barrier), `noRestBenefit` (rest handler: denial via sheet effect modifier, consumed by the rest; rest-denial.ts).
- d20 rollModifier floor for `check` + `checkAbility`; rollCheck keeps floor mods even without a DC.
- Data: mind-spike, arcanists-magic-aura (11 Mask types + False Aura = 12 options), glibness (self passive grant with rollModifier), dream (+noRestBenefit flag).
- i18n both locales (registry, editor, battleLog/Actions/Common/D20, battle), describe-golden snapshot updated, OpenAPI ceilings 234_800 -> 235_900 (all 3 tests, measured 235.86 KB), file-size ratchet entries lowered (conditions.ts 580, effects.ts 693), type-escapes entry effects.ts 3 -> 2.

## Tests
New: sight-action-save-ends, out-of-sight, save-again, check-floor, rest-denial, p11d2-readers, spell-overrides-p11d2-sight (all green). `pnpm test:changed` (19.1k tests) green except the budget items below; `pnpm test:ratchets` green except scope-size; `pnpm cycles` 0.

## Concerns / budget requests
- KNOWN RED tool-schemas.test.ts: spell schema 30_523 vs toolResultChars 30_500 (+23 over; was 30_444). Request: 30_500 -> 30_550.
- Budget requests, i18n scope-size uk (abilityRegistry/editor strings): `[id]/dm/spells/[spellId]` 73.9 -> 74.0 (73.97); `[id]/dm/spells/[spellId]/edit` 82.3 -> 82.4 (82.37); `[id]/dm/units/[unitId]/edit` 89.1 -> 89.3 (89.22); `[id]/dm/units/new` 88.4 -> 88.6 (88.58).
- Commit split is approximate: files shared by both tasks (effects.ts, spells*.ts overrides, messages, snapshot) are in the second commit.
- Eyebite retarget casts cannot nest grantAbility (inline cast effects are NonRandomEffect), so a retargeted Panicked gets frightened + outOfSight but no flee grant.
- mind-spike: "can't hide from you" (hidden state) not modelled, only invisibility; UI canSee for the caster's player is unchanged.
- noRestBenefit only reaches the rest via a character sheet effect (in battle it is an ordinary flag); no battle->sheet write-back.
- saveEnds `when`/`by` and `endsMinFeet` have no dedicated editor UI (SaveEndsField preserves them).
- Arcanist Mask offers 11 of 14 types (cap of 12 options).
- SRD data build, verdicts, snapshots left to T23.
