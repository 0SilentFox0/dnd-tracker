import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    eventDamage,
    eventSpellRoll,
} from '@/lib/utils/abilities/engine/core/run/events';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import { linkAnchor } from '@/lib/utils/abilities/registry/effects/linked-condition';
import type { EffectApplyInput, EffectApplyResult } from '@/lib/utils/abilities/registry/effects/types';
import { amountSegment, damageTypeSegment } from '@/lib/utils/abilities/registry/labels';
import type { Effect, Rounds } from '@/lib/utils/abilities/schema';
import { durationOf, seg, type Segment } from '@/lib/utils/abilities/segments';
import { hasImmunity } from '@/lib/utils/battle/resistance';
import { spellSaveDc } from '@/lib/utils/battle/spell/numbers/save-dc';
import { weakenedAmount } from '@/lib/utils/battle/spell/numbers/weaken';
import { durationRef } from '@/lib/utils/duration/format';
import type { LogLine } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

const rounds = (e: { duration?: { rounds: Rounds } }) =>
    durationOf(e.duration);

export function applyDot(
    input: EffectApplyInput<Of<'dot'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    const fromSpell = input.event.type === 'spellCast';

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || !isActive(t)) continue;

        if (
            hasImmunity(t, effect.damageType, { participants: ps, fromSpell })
        ) {
            messages.push(
                textRef('abilityText.log.immuneTo', {
                    ability: abilityLabel(ability),
                    target: t.basicInfo.name,
                    type: effect.damageType,
                })
            );
            continue;
        }

        const rolled = resolveAmount(effect.damagePerRound, {
            owner,
            target: t,
            eventDamage: eventDamage(input.event),
            spellRoll: eventSpellRoll(input.event),
            rng: ctx.rng,
            participants: input.participants,
            rules: ctx.rules,
        });

        if (rolled <= 0) continue;

        const dmg = input.weaken ? weakenedAmount(rolled, input.weaken) : rolled;

        const linkedTo = linkAnchor(
            effect.linkedToCondition,
            t,
            ability.key,
            input.ownerId
        );

        if (linkedTo === null) continue;

        ps = replaceParticipant(
            ps,
            upsertTimedEffect(
                t,
                {
                    timedKey: `${ability.key}#${input.effectIndex}`,
                    source: effectSource(
                        findParticipant(input.participants, input.ownerId),
                        ability
                    ),
                    name: ability.name,
                    type: 'debuff',
                    linkedTo,
                    rounds: roundsTotal,
                    stackable: ability.stackable === true,
                    maxStacks: ability.maxStacks,
                    dotDamage: {
                        damagePerRound: dmg,
                        ...(typeof effect.damagePerRound === 'string' && {
                            dice: effect.damagePerRound,
                        }),
                        ...(input.weaken && { weakenPercent: input.weaken }),
                        damageType: effect.damageType,
                        ...(fromSpell && { fromSpell: true }),
                        ...(effect.tick &&
                            effect.tick !== 'turnStart' && { tick: effect.tick }),
                        ...(effect.endCheck && { endCheck: effect.endCheck }),
                        ...(effect.tick === 'sourceTurnStart' && {
                            studyDc: spellSaveDc(ctx.rules, owner),
                        }),
                    },
                },
                ctx.round
            )
        );
        messages.push(
            textRef('abilityText.log.dot', {
                ability: abilityLabel(ability),
                type: effect.damageType,
                amount: dmg,
                target: t.basicInfo.name,
                rounds: durationRef(roundsTotal),
            })
        );
    }

    return { participants: ps, messages };
}

export function applyHot(
    input: EffectApplyInput<Of<'hot'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || !isActive(t)) continue;

        const rolled = resolveAmount(effect.healPerRound, {
            owner,
            target: t,
            eventDamage: eventDamage(input.event),
            spellRoll: eventSpellRoll(input.event),
            rng: ctx.rng,
            participants: input.participants,
            rules: ctx.rules,
        });

        if (rolled <= 0) continue;

        const heal = input.weaken ? weakenedAmount(rolled, input.weaken) : rolled;

        ps = replaceParticipant(
            ps,
            upsertTimedEffect(
                t,
                {
                    timedKey: `${ability.key}#${input.effectIndex}`,
                    source: effectSource(owner, ability),
                    name: ability.name,
                    type: 'buff',
                    rounds: roundsTotal,
                    stackable: ability.stackable === true,
                    maxStacks: ability.maxStacks,
                    hotHeal: {
                        healPerRound: heal,
                        ...(effect.temp && { temp: true as const }),
                    },
                },
                ctx.round
            )
        );
        messages.push(
            textRef(
                effect.temp
                    ? 'abilityText.log.hotTemp'
                    : 'abilityText.log.hot',
                {
                    ability: abilityLabel(ability),
                    amount: heal,
                    target: t.basicInfo.name,
                    rounds: durationRef(roundsTotal),
                }
            )
        );
    }

    return { participants: ps, messages };
}

export const describeDot = (e: Of<'dot'>): Segment[] => [
    seg('summary.effects.dot', {
        type: damageTypeSegment(e.damageType),
        amount: amountSegment(e.damagePerRound),
        rounds: rounds(e),
        linked: e.linkedToCondition ? 'yes' : 'no',
        tick: e.tick ?? 'turnStart',
        hasEndCheck: e.endCheck ? 'yes' : 'no',
        ...(e.endCheck && {
            skill:
                e.endCheck.skill && seg(`options.skills.${e.endCheck.skill}`),
            checkDc: e.endCheck.dc,
        }),
    }),
];

export const describeHot = (e: Of<'hot'>): Segment[] => [
    seg(e.temp ? 'summary.effects.hotTemp' : 'summary.effects.hot', {
        amount: amountSegment(e.healPerRound),
        rounds: rounds(e),
    }),
];
