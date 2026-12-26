import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import { maxHpLocked } from '@/lib/utils/abilities/engine/core/heal-flags';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    eventDamage,
    eventSpellRoll,
} from '@/lib/utils/abilities/engine/core/run/events';
import { effectSource } from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { EffectApplyInput, EffectApplyResult } from '@/lib/utils/abilities/registry/effects/types';
import { amountSegment } from '@/lib/utils/abilities/registry/labels';
import type { Effect, Rounds } from '@/lib/utils/abilities/schema';
import { durationOf, seg, type Segment } from '@/lib/utils/abilities/segments';
import { PERMANENT_ROUNDS } from '@/lib/utils/battle/conditions/set';
import { addActiveEffect } from '@/lib/utils/battle/turn/effects';
import type { LogLine } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

export function applyMaxHpBoost(
    input: EffectApplyInput<Of<'maxHpBoost'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t) continue;

        if (effect.reduce ? t.combatStats.status === CombatStatus.DEAD : !isActive(t))
            continue;

        if (effect.reduce && maxHpLocked(ps, id)) continue;

        const amount = resolveAmount(effect.amount, {
            owner,
            target: t,
            eventDamage: eventDamage(input.event),
            spellRoll: eventSpellRoll(input.event),
            rng: ctx.rng,
            participants: input.participants,
            rules: ctx.rules,
        });

        if (amount <= 0) continue;

        if (effect.reduce) {
            const cut = Math.min(amount, t.combatStats.maxHp - 1);

            if (cut <= 0) continue;

            const newMax = t.combatStats.maxHp - cut;

            ps = replaceParticipant(ps, {
                ...t,
                combatStats: {
                    ...t.combatStats,
                    maxHp: newMax,
                    currentHp: Math.min(t.combatStats.currentHp, newMax),
                },
                battleData: {
                    ...t.battleData,
                    activeEffects: addActiveEffect(
                        t,
                        {
                            id: `${ability.key}#${input.effectIndex}:${t.battleData.activeEffects.length}`,
                            name: ability.name,
                            type: 'debuff',
                            effects: [],
                            maxHpReduced: cut,
                            duration: effect.duration
                                ? durationRounds(
                                      effect.duration,
                                      owner,
                                      ctx.rng
                                  )
                                : PERMANENT_ROUNDS,
                            ...(!effect.duration && { permanent: true }),
                            source: effectSource(owner, ability),
                        },
                        ctx.round
                    ),
                },
            });
            messages.push(
                textRef('abilityText.log.maxHpReduced', {
                    ability: abilityLabel(ability),
                    target: t.basicInfo.name,
                    amount: cut,
                })
            );
            continue;
        }

        ps = replaceParticipant(ps, {
            ...t,
            combatStats: {
                ...t.combatStats,
                maxHp: t.combatStats.maxHp + amount,
                currentHp: t.combatStats.currentHp + amount,
            },
        });
        messages.push(
            textRef('abilityText.log.maxHpBoost', {
                ability: abilityLabel(ability),
                target: t.basicInfo.name,
                amount,
            })
        );
    }

    return { participants: ps, messages };
}

const rounds = (e: { duration?: { rounds: Rounds } }) =>
    durationOf(e.duration);

export const describeMaxHpBoost = (e: Of<'maxHpBoost'>): Segment[] =>
    e.reduce
        ? [
              seg('summary.effects.maxHpReduce', {
                  amount: amountSegment(e.amount),
                  fromDamage: e.fromDamageDealt ? 'yes' : 'no',
                  hasDuration: e.duration ? 'yes' : 'no',
                  ...(e.duration && { rounds: rounds(e) }),
              }),
          ]
        : [
              seg('summary.effects.maxHpBoost', {
                  amount: amountSegment(e.amount),
              }),
          ];
