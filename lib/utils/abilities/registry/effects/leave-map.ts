import { amountSegment, damageTypeSegment } from '../labels';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { textRef } from '@/lib/i18n/text-ref';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/amount';
import { durationRounds } from '@/lib/utils/abilities/engine/core/duration';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { durationOf, seg, type Segment } from '@/lib/utils/abilities/segments';
import { teleportBlocked } from '@/lib/utils/battle/spell/zone-teleport';
import { durationRef } from '@/lib/utils/duration/format';
import type { LogLine } from '@/types/text';

type LeaveMapEffect = Extract<Effect, { kind: 'leaveMap' }>;

export const describeLeaveMap = (e: LeaveMapEffect): Segment[] => [
    seg(`summary.effects.leaveMap.${e.mode}`, {
        rounds: durationOf(e.duration),
        hasEscape: e.escape ? 'yes' : 'no',
        ...(e.escape && {
            ability: seg(`options.abilities.${e.escape.ability}`),
            dc: e.escape.dc,
        }),
        hasDot: e.dot ? 'yes' : 'no',
        ...(e.dot && {
            amount: amountSegment(e.dot.amount),
            type: damageTypeSegment(e.dot.damageType),
        }),
    }),
];

export function applyLeaveMap(
    input: EffectApplyInput<LeaveMapEffect>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    if (!owner) return { participants: ps, messages: [] };

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const target = findParticipant(ps, id);

        if (!target || !isActive(target)) continue;

        if (id === input.ownerId && effect.mode === 'engulfed') continue;

        if (effect.mode !== 'engulfed') {
            const ward = teleportBlocked(
                ctx.map,
                ps,
                target,
                target.battleData.position,
                undefined,
                { rules: ctx.rules, rng: ctx.rng, round: ctx.round }
            );

            ps = ward.participants;

            if (ward.blocked) {
                messages.push(...ward.lines);
                continue;
            }
        }

        const dmg = effect.dot
            ? resolveAmount(effect.dot.amount, {
                  owner,
                  target,
                  rng: ctx.rng,
                  participants: input.participants,
                  rules: ctx.rules,
              })
            : 0;

        ps = replaceParticipant(
            ps,
            upsertTimedEffect(
                target,
                {
                    timedKey: `${ability.key}#${input.effectIndex}@${input.ownerId}`,
                    source: effectSource(owner, ability),
                    name: ability.name,
                    type: 'debuff',
                    rounds: roundsTotal,
                    stackable: false,
                    offMap: {
                        mode: effect.mode,
                        ...(effect.mode === 'engulfed' && {
                            hostId: input.ownerId,
                        }),
                        ...(effect.escape && { escape: effect.escape }),
                    },
                    ...(effect.dot &&
                        dmg > 0 && {
                            dotDamage: {
                                damagePerRound: dmg,
                                ...(typeof effect.dot.amount === 'string' && {
                                    dice: effect.dot.amount,
                                }),
                                damageType: effect.dot.damageType,
                            },
                        }),
                },
                ctx.round
            )
        );

        messages.push(
            textRef(`abilityText.log.leaveMap.${effect.mode}`, {
                ability: ability.name,
                target: target.basicInfo.name,
                rounds: durationRef(roundsTotal),
            })
        );
    }

    return { participants: ps, messages };
}
