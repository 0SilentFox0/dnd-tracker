# D7 report (T10 + T11, Grim)

Commits: bea74c45e (T10), see T11 sha in progress.md.

T10: bone-binding is a chooseOne (mire-skeleton | barrow-shambler, same count/startCondition/endsWithCaster). Validator (`scripts/templates/systems/wfrp/spells.ts`) now filters BATTLE_MAP_KINDS from effect checks on any row (askDm/sheetEffect/worldTravel stay utility-only). scout-sight/prowler-sight: native, self, `casting.magic.attribute` blinded levels 1, rounds fb, lock. They lose the out-of-combat sheet cast.

T11: `stats.diseases` (WfrpParticipantStats, written in `wfrpAbilitiesOf` only when > 0; absent = 0, so legacy mid-battle snapshots cure nothing). snapshotHash is derived generically from the snapshot (`split-participant.ts`), so it follows. `body-effects.ts`: disease cure capped at diseases minus already queued disease cures; casterCost restored on draw-the-poison wfrpAilment row (applies only when entries were queued). hearth-cheer: native self grantAbility, `wpb*6` rounds, wfrpTestMod fel +1 and conditionImmunity [hatred, animosity] for allAllies and allEnemies; description reworded (en + uk i18n).

Tests written, NOT run: body-effects.test.ts (updated existing cure tests to use a diseased target; new cap/cost tests), participant.test.ts, spells.test.ts (native remoteSensor), grim-d100/__tests__/p12-d7-grim.test.ts.

Verdicts: 5 rows FULL; `pnpm content:coverage --template grim-d100` -> spells 185/25/8/34 (84.9%).

Concerns: (1) hearth-cheer blocks psychology battle-wide per spec 18 (rangeFt only on Fel mod). (2) The flag `target` aura path for conditionImmunity relies on findFlags->collectModifiers honouring aura targets; not verified by a test run, an engine test of psychBlocked on an ally/enemy of the caster would be worth adding. (3) remoteSensor on a native self cast and attribute on self reaching affectedIds assumed per research, unverified. (4) No budget requests expected (no new schema fields).
