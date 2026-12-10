# D1 report (A4 conjure-celestial, A1 wall-of-ice)
- zone-upcast: `scaleLeaf` bumps first `NdM` in `amount: {formula}`.
- New d20 formula variable `spell_mod` (systems/d20/rules/ability-variables.ts); no editor i18n exists for variable names, so none added.
- conjure-celestial data: success `floor(6d12/2)`, heal `4d12 + spell_mod`; `reason` removed from verdicts.
- wall-of-ice: `segment.remnant?: ZoneTrigger`, `WallSegment.remnant`, `spellTerrainEffects` takes `castLevel` (cast-execute passes it), registers zone side 'all' with upcast onEnter; `withoutSegment` leaves hazard cells with zoneId/untilRound. Verdict FULL with reason (panels only).
- Tests: zone-upcast, formula-variables, new grid/__tests__/wall-remnant.test.ts (not run).
- Editor: remnant has no UI but survives edits (segment spread). Template data not regenerated (overrides only, as in P12).
