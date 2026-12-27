import type { EffectApplyInput, EffectApplyResult } from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import {
    findParticipant,
    participantNames,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { Effect } from '@/lib/utils/abilities/schema';
import type { ForcedActionKind } from '@/lib/utils/abilities/schema/kinds';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { economyOf } from '@/lib/utils/battle/economy/access';
import { baseMovement } from '@/lib/utils/battle/grid/movement/movement-budget';
import { pickOne, rollDie } from '@/lib/utils/common/dice';
import type { BattleParticipant } from '@/types/battle';
import type { Direction8 } from '@/types/battle/grid';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

const CARDINALS: readonly Direction8[] = ['n', 'e', 's', 'w'];

export const FORCED_BLOCKS_ACTIONS = (a: ForcedActionKind): boolean =>
    a !== 'normal';

export const forcedActionOf = (p: BattleParticipant) =>
    p.battleData.forcedAction;

export const describeForcedAction = (e: Of<'forcedAction'>): Segment[] => [
    seg('summary.effects.forcedAction', {
        action: seg(`options.action.${e.action}`),
    }),
    ...(e.spendReaction ? [seg('summary.effects.spendReaction')] : []),
];

export function applyForcedAction(
    input: EffectApplyInput<Of<'forcedAction'>>,
    apply: (input: EffectApplyInput) => EffectApplyResult
): EffectApplyResult {
    const { ability, effect, event, ctx } = input;

    let ps = input.participants;

    const messages: EffectApplyResult['messages'] = [];

    const sourceFor = (id: string) =>
        ability.grantedBy?.casterId ??
        (input.ownerId !== id ? input.ownerId : undefined);

    for (const id of input.targetIds) {
        const target = findParticipant(ps, id);

        if (!target) continue;

        if (event.type !== 'turnStart' || event.actorId !== id) {
            messages.push(
                textRef('abilityText.log.forcedActionIgnored', {
                    ability: abilityLabel(ability),
                })
            );

            return { participants: ps, messages };
        }

        if (target.battleData.forcedAction) {
            messages.push(
                textRef('abilityText.log.forcedActionAlready', {
                    target: target.basicInfo.name,
                })
            );
            continue;
        }

        const action = effect.action;

        const sourceId = sourceFor(id);

        const direction =
            action === 'wander' ? pickOne(CARDINALS, ctx.rng) : undefined;

        if (action !== 'normal') {
            ps = updateParticipant(ps, id, (p) => {
                const driven = economyOf(ctx.rules).lose(
                    {
                        ...p,
                        battleData: {
                            ...p.battleData,
                            forcedAction: {
                                action,
                                ...(sourceId && { sourceId }),
                                ...(direction && { direction }),
                            },
                        },
                    },
                    ['main', 'minor'],
                    { all: true }
                );

                return {
                    ...driven,
                    battleData: {
                        ...driven.battleData,
                        restrictedActions: undefined,
                        ...(action === 'flee' && {
                            extraMovement:
                                (p.battleData.extraMovement ?? 0) +
                                baseMovement(p, ctx.rules),
                        }),
                    },
                };
            });
        }

        if (effect.spendReaction)
            ps = updateParticipant(ps, id, (p) =>
                economyOf(ctx.rules).lose(p, ['reaction'])
            );

        messages.push(
            textRef('abilityText.log.forcedAction', {
                ability: abilityLabel(ability),
                target: participantNames(ps, [id]),
                action: textRef(`abilityRegistry.options.action.${action}`),
                hasSource: sourceId ? 'yes' : 'no',
                source: sourceId
                    ? participantNames(ps, [sourceId])
                    : '',
            })
        );

        if (action === 'prone') {
            const r = apply({
                ...input,
                effect: {
                    kind: 'applyCondition',
                    condition: 'prone',
                    duration: { rounds: 1 },
                    target: 'self',
                },
                targetIds: [id],
                participants: ps,
            });

            ps = r.participants;
            messages.push(...r.messages);
        }
    }

    return { participants: ps, messages };
}

export function pickWeighted<T>(
    options: readonly T[],
    weights: readonly number[] | undefined,
    rng: () => number
): { option: T; roll?: number; sides?: number } {
    if (!weights) return { option: pickOne(options, rng) };

    const sides = weights.reduce((a, b) => a + b, 0);

    const roll = rollDie(sides, rng);

    let acc = 0;

    for (let i = 0; i < options.length; i++) {
        acc += weights[i];

        if (acc >= roll) return { option: options[i], roll, sides };
    }

    return { option: options[options.length - 1], roll, sides };
}
