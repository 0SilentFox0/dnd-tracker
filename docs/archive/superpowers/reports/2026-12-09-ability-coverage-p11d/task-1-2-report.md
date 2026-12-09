# Tasks 1-2 report

## Task 1 (ab501d3d8) DONE_WITH_CONCERNS
Pure move. New: schema/effects-state.ts (Heal, Dot, Hot, Cleanse, EffectMatch, EndEffect), spells/model/schema-grants.ts (MoveSummon, InlineCast, GRANT_CAST_COSTS, GrantCast, HitRider, GrantAbility), spells/model/schema-targeting.ts (targeting, zone, resolution, dice sides; needed so grants do not import schema.ts, avoiding a cycle), registry/effects/hp-dot.ts, registry/effects/random-of.ts (apply/describe functions, row stays in index.ts), turn/turn-flags.ts.
Concern: ChooseOneSchema not moved (depends on SummonInline/Transform/NaturalWeapon/WeaponOverride in schema.ts).
Sizes: effects.ts 803→763, schema.ts 718→488, index.ts 784→706, hp.ts 664→483, turn-start.ts 635→584. file-size ratchet rewritten (shrink only). cycles 0. test:related (2075 files) all pass. OpenAPI unchanged (no schema change).

## Task 2 (6b657d7d1) DONE
CLS-FIX (load.ts: grantAbility modifiers collected, non-empty markers -> {kind:'marker'}); TURNSTART-SKIP (resetTurnFlags reads markers/skip chances from original + fresh effects); A-CHARM-IMM (charm blocked by 'charmed' immunity too).
Tests: scripts/content/lib/__tests__/load-grant.test.ts, turn/__tests__/turn-flags.test.ts, control-effects.test.ts (charmed case); written first, failed, then pass. test:related 1646 files pass.
Coverage --json before/after: srd-5.2 NONE 38→37, PARTIAL 116→117 (noteOnly 13→12); grim-d100 and heroes-homm identical.
No zone-level integration test added for TURNSTART-SKIP (unit test on resetTurnFlags covers fresh-effect path); existing zone/turn tests pass unchanged.
