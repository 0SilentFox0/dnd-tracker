import { EffectMarker } from '@/lib/constants/battle';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/flat';
import {
    findParticipant,
    updateParticipant,
    withActiveEffects,
} from '@/lib/utils/abilities/engine/core/participants';
import { isSpellAbility } from '@/lib/utils/abilities/engine/core/spell-ability';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import { each, immuneTo } from '@/lib/utils/abilities/registry/effects/each';
import { linkAnchor } from '@/lib/utils/abilities/registry/effects/linked-condition';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
import type { Effect } from '@/lib/utils/abilities/schema';
import {
    isCustomConditionKey,
    isMechanicalConditionKey,
} from '@/lib/utils/abilities/schema/kinds';
import type { ConditionKey } from '@/lib/utils/battle/conditions/set';
import { spellSaveDc } from '@/lib/utils/battle/spell/numbers/save-dc';
import { durationRef } from '@/lib/utils/duration/format';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

/** What the condition of the row carries beyond what the condition set puts */
function effectPatch(
    effect: Of<'applyCondition'>,
    saveDc: number | undefined,
    linkedTo: string | undefined
): Partial<ActiveEffect> {
    return {
        ...(linkedTo && { linkedTo }),
        ...(effect.escapeDc !== undefined &&
            saveDc !== undefined && {
                escapeDc:
                    effect.escapeDc === true ? saveDc : effect.escapeDc,
            }),
        ...(effect.breakOnDamage && {
            breakOnDamage: true,
            ...(effect.breakOnDamageFrom && {
                breakOnDamageFrom: effect.breakOnDamageFrom,
            }),
        }),
        ...(effect.endsOn && { endsOn: effect.endsOn }),
        ...(effect.breakable && { breakable: effect.breakable }),
        ...(effect.endsMinFeet && { endsMinFeet: effect.endsMinFeet }),
        ...(effect.cureSave &&
            saveDc !== undefined && {
                cureSave: { ability: effect.cureSave, dc: saveDc },
            }),
        ...(effect.saveEnds?.tally && { saveTally: undefined }),
    };
}

function applyConditionToTargets(
    input: EffectApplyInput<Of<'applyCondition'>>,
    key: ConditionKey
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    const owner = findParticipant(input.participants, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    const source = effectSource(owner, ability);

    let ps = input.participants;

    const messages: LogLine[] = [];

    const saveDc = owner ? spellSaveDc(ctx.rules, owner) : 10;

    const timedKey = `${ability.key}#${input.effectIndex}@${input.ownerId}`;

    const system = ruleSystemOf(ctx.rules);

    const strength =
        owner && effect.strength !== undefined
            ? resolveFlat(effect.strength, owner)
            : undefined;

    for (const id of input.targetIds) {
        const target = findParticipant(ps, id);

        const linkedTo =
            target &&
            linkAnchor(
                effect.linkedToCondition,
                target,
                ability.key,
                input.ownerId
            );

        if (linkedTo === null) continue;

        if (system.conditions?.catalog.some((c) => c.key === key)) {
            const applied = system.conditions.apply(ps, id, {
                key,
                rounds: roundsTotal,
                levels: effect.levels,
                round: ctx.round,
                source,
                sourceName: ability.name,
                ...(strength !== undefined && { strength }),
                rules: ctx.rules,
                rng: ctx.rng,
            });

            ps = applied.participants;
            messages.push(...applied.messages);

            continue;
        }

        const result = system.conditionSet.apply(ps, id, {
            key,
            rounds: roundsTotal,
            levels: effect.levels,
            saveEnds:
                effect.saveEnds && saveDc !== undefined
                    ? {
                          ability: effect.saveEnds.ability,
                          ...(isSpellAbility(ability) && { vsSpell: true }),
                          dc: saveDc,
                          ...(effect.saveEnds.tally && {
                              tally: effect.saveEnds.tally,
                          }),
                          ...(effect.saveEnds.when && {
                              when: effect.saveEnds.when,
                          }),
                          ...(effect.saveEnds.by && { by: effect.saveEnds.by }),
                      }
                    : undefined,
            source,
            sourceName: ability.name,
            timedKey,
            round: ctx.round,
            rules: ctx.rules,
            rng: ctx.rng,
        });

        ps = result.participants;
        messages.push(...result.messages);

        if (!result.blocked) {
            const patch = effectPatch(effect, saveDc, linkedTo);

            if (Object.keys(patch).length)
                ps = updateParticipant(ps, id, (p) =>
                    withEffectPatch(p, timedKey, patch)
                );
        }
    }

    return { participants: ps, messages };
}

function withEffectPatch(
    p: BattleParticipant,
    timedKey: string,
    patch: Partial<ActiveEffect>
): BattleParticipant {
    return withActiveEffects(p, (list) =>
        list.map((e) => (e.abilityKey === timedKey ? { ...e, ...patch } : e))
    );
}

export function applyCondition(
    input: EffectApplyInput<Of<'applyCondition'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    const roundsTotal = durationRounds(
        effect.duration,
        findParticipant(input.participants, input.ownerId),
        ctx.rng
    );

    if (
        isCustomConditionKey(effect.condition) ||
        !isMechanicalConditionKey(effect.condition)
    )
        return applyConditionToTargets(input, effect.condition);

    const condition = effect.condition;

    return each(
        input,
        (p) => {
            const linkedTo = linkAnchor(
                effect.linkedToCondition,
                p,
                ability.key,
                input.ownerId
            );

            if (linkedTo === null) return null;

            const next = upsertTimedEffect(
                p,
                {
                    timedKey: `${ability.key}#${input.effectIndex}`,
                    source: effectSource(
                        findParticipant(input.participants, input.ownerId),
                        ability
                    ),
                    name: ability.name,
                    type: 'condition',
                    rounds: roundsTotal,
                    stackable: false,
                    effects: [
                        {
                            type: condition,
                            value:
                                condition === EffectMarker.SKIP_ACTION
                                    ? (effect.percent ?? 100)
                                    : 1,
                        },
                    ],
                    breakOnDamage: effect.breakOnDamage,
                    breakOnDamageFrom: effect.breakOnDamageFrom,
                    endsOn: effect.endsOn,
                    ...(linkedTo && { linkedTo }),
                },
                ctx.round
            );

            return condition === EffectMarker.NO_REACTION
                ? {
                      ...next,
                      actionFlags: {
                          ...next.actionFlags,
                          hasUsedReaction: true,
                      },
                  }
                : next;
        },
        (names) =>
            textRef('abilityText.log.condition', {
                ability: abilityLabel(ability),
                target: names,
                condition: dynamicTextRef(
                    `abilityRegistry.options.condition.${condition}`
                ),
                rounds: durationRef(roundsTotal),
            }),
        (p) => immuneTo(input.participants, p.basicInfo.id, condition)
    );
}
