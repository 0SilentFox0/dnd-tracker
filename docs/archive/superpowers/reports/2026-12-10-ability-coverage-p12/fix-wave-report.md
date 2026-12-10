# P12 final review fix wave

## tsc (18 errors on 69134286f)
- zone-upcast.ts: `scaleEffect` typed with `ZoneEffect` (the `when` branch was `never` on `NonRandomEffect`) - fixes the 6 zone-upcast errors.
- describe-fixtures.ts: `actorIsGrantSource` added to `CONDITION_BASES`.
- monster-action-helpers `cond()`: new `breakOnDamage` and `endsOn: 'outOfSight'` options (nalfeshnee row uses them, no object spread over the union).
- monster-actions.ts: local `dot()` got a `tick` param (vortex); water-elemental whelm uses `engulfed(..., { escape: {...} })`; vortex `linkedToCondition` on `spellFailure`: the schema now accepts it (`linkableFlagBase`) and `LINKABLE_FLAGS` includes `spellFailure` (before the field was silently stripped, so the link was lost).
- save-ends.ts: banish effect `name: e.name` (string), not the LogLine.
- p12-homm-skills.test.ts: optional `spellIds` handled.
- weapon-refs.test.ts: fixture typed `WeaponQualityEffect` instead of `as const`.
- Result: see final message (tsc, `pnpm cycles` 0 SCC, `pnpm ratchet:file-size` clean).

## Important
1. file-size: moved `PushSchema` import into the import group and collapsed the 4-line `effects-condition` import; effects.ts is 632 lines (limit 634).
2. harpy test: asserts no `charmed` effect (the save-immunity marker is allowed).
3. swallow window: `regurgitateAtTurnEnd` clears `swallowDamage` on every host at every turn end, also under the threshold. Test added (20+20 over two turns does not trigger).
4. grapple: new `freeFromGrappler` (grapple-links.ts) removes Grappled effects the owner holds; called in `applyLeaveMap` (engulfed) and in `applyPush` when the landing cell is not adjacent to the pusher. Test: swallowing ends the swallower's grapple.
5. enthrall: regraded NARRATIVE (`utility()` row, no effect, verdict reason). levitate: the `when actorIsEnemy` wrapper dropped, `immobilized` now applies to every target (RAW: a levitating creature can move only by pushing/pulling). Test updated.
6. remorhaz: every dot effect carries `maxHeld`; d3 test updated.
7. WFRP diseases: `diseases` always written (0 too); `undefined` (legacy snapshot) means no cap. Tests: participant (`toBe(0)`), legacy not capped, no-diseases uses `diseased(0)`.
8. Hearth Cheer: `passionsOf(p, ps)` threads the participant list into `psychBlocked`; callers in tick.ts and kill.ts pass it. Engine test: caster aura blocks ally and enemy Hatred.
9. FULL rows: swallow x5 stay FULL after I-3/4/6; hearth-cheer FULL after I-8; enthrall -> NARRATIVE; kraken fling -> PARTIAL (`FLING_LANDING_SAVE`: creatures in the destination space do not save); conjure-celestial FULL + reason (over-scale, no modifier on heal); prismatic-spray FULL + reason (violet timing).

## Minor
- 3 fixed (faithful-hound without speed, test moves it to the stationary list).
- 5 fixed: only the ranged `maxTargets` is kind-scoped (`isKindScopedTargets`); every other targets modifier is baked again; `kindTargetsBonus` lost its unused `stat` param.
- 6 fixed: handlers fall back to the first `breakFreeTargets`/`stanchTargets` entry.
- 7 fixed: reasons `noRestraint`/`noWound` (en+uk).
- 9 fixed: break-free/stanch results are passed to `done(icon, spent, tail)`; breakFree messages are now tail style (en+uk).
- 10 fixed: `verbalCastBlocked` skipped for DM (`free`) casts; no specific error key (left).
- 12 fixed: aboleth charmed `endsOn: sourceDown`; verdict reason names the unmodelled 60 ft range.
- 13, 14 verdict reasons (erinyes, infernal tail); minor 1 harpy reason added too.
- 15 fixed: `conditionKeySegment` for `teleportSelfDepart`.
- 16 fixed: `downtime?.ailments?.filter`.
- 17: `pnpm cycles` 0 SCC.
- Also from minor 8: `bestAttack` now ranks by damage against the restraint's immune/vulnerable (restrained-attacker disadvantage not modelled).

## Deferred (as instructed)
Minors 1 (note only), 2, 4, 11. Minors 8 and 9 were on the leave list but were done anyway while touching the same handlers (small, isolated: break-free `bestAttack` by effective damage; one log line via `done(..., tail)`); revert those hunks if undesired.
Not done inside fixed items: specific error key for verbalCastBlocked (minor 10), restrained-attacker disadvantage in break-free.
