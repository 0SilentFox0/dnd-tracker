# D4 report (T5 + T6)

Commits: 314d68353 (T5), f1200f41e (T6). Tests written, none run (rules).

## T5
- `applyCondition.breakable {ac, hp, vulnerable?, immune?}` -> `ActiveEffect.breakable` (patched in `applyConditionToTargets`, like escapeDc); `endsOn` accepts `sourceDown`, max 2.
- `sourceDown` sweep: `lib/utils/battle/participant/source-down.ts` (`dropSourceDown`), wired in `withPlacement` (post-mutation.ts).
- Core action `breakFree` (action cost, new target kind `breakable` = self + adjacent non-hostile creatures with a breakable effect). No new route: goes through the existing core-action route/schema (`coreActionSchema`, `runCoreAction`, `CORE_ACTION_HANDLERS`); UI is the generic CoreActionsDialog (catalog-driven, target picker incl. self). Logic in `systems/d20/rules/actions/break-free.ts`: best attack (by avg damage) vs web AC, nat 1 miss / nat 20 hit, immune -> 0, vulnerable x2, removes the effect at hp <= 0.
- Rows (new file `scripts/srd/overrides/monster-actions-restraints.ts`): giant-spider web (AC10/HP5, vuln fire, immune poison/psychic), ettercap web-strand (+bludgeoning), erinyes rope RAW (AC20/HP90, immune poison/psychic, `endsOn sourceDown`, escapeDc 16 dropped). Verdicts -> FULL.
- Simplifications: no crit doubling, no roll modifiers (restrained disadvantage etc.), hero level dice not added; erinyes "reuse ends previous rope" not modelled (BA release = DM via ConditionsDialog); web hit by spells not modelled.

## T6
- `dot.endCheck {skill, dc}` -> `dotDamage.endCheck`; core action `stanch` (target kind `stanchable`, shared helper `self-or-ally.ts`; check by the actor with `rollCheck`, success removes the wound). Horned devil infernal-tail: dot + `endsOnHealed(10)` grant (any healing, not only spells). FULL.
- Kraken fling (`monster-actions-wounds.ts`): targeting enemy range 30, filter grappledByCaster + <= Large, push 60 ft `toCell` teleport with new `push.landNear` (occupied aim -> nearest free cell via `nearestStandable`; opt-in so existing teleport behaviour is unchanged), pushed also on a successful save (`resolution.onSuccessEffects`), 4d8 + prone on fail, half on success. FULL (decision 5). Grapple release relies on existing `releaseInvalidGrapples`.
- P4 `actorIsGrantSource` condition (`ConditionContext.grantSourceId` set from `ability.grantedBy.casterId` in run-abilities); harpy repeat-save now `not actorIsGrantSource`.
- Converter fix: `scripts/srd/convert/monster-actions.ts` `withOverride` now applies `filter` on top of an overridden `targeting` (was applied to the original).
- Verdicts: erinyes, giant-spider, ettercap, horned-devil, kraken fling -> FULL.

## Ratchets / budgets
- File-size ratchet only shrank: moved push+dot field rows to `registry/effects/push-dot-fields.ts`, `PushSchema` to `schema/push.ts`, `allyNextToTarget` to `registry/ally-next-to-target.ts`; `ratchet:file-size --write` lowered conditions.ts 580->565, effects/index.ts 627->600, schema/effects.ts 642->634. `pnpm cycles`: 0 SCC.
- budget request (unmeasured, controller to check): OpenAPI size (`openapi*.test.ts`, 238_400) grows by breakable, endCheck, landNear, endsOn sourceDown, onSuccessEffects reuse, actorIsGrantSource, breakFree/stanch body variant (~0.8 KB est., on top of T2-T4); i18n route budgets (battle/battleCommon/battleActions/abilityRegistry strings added in uk+en) may need a look; toolResultChars if the AI tool schema embeds effects.

## Concerns
- Types: `ActiveEffect.dotDamage.endCheck.skill` is `string` (cast to DndSkill in stanch.ts); tsc not run.
- `restrictedActionBlock` treats breakFree/stanch by their own key (not attack1).
- Not run: vitest, tsc, lint:dirs. eslint --fix on touched files only (0 errors).
