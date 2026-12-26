import type { EffectApplyInput, EffectApplyResult } from './types';

import type { StrikeBackEffect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

/** Only asks: the attack phase strikes after the answered strike is over */
export function applyStrikeBack(
    i: EffectApplyInput<StrikeBackEffect>
): EffectApplyResult {
    const { key, name, limits, rolls, effects } = i.ability;

    i.ctx.onStrikeBack?.({
        ownerId: i.ownerId,
        ability: { key, name, limits, rolls },
        usesReaction: i.effect.usesReaction,
        refundable: effects.length === 1 && effects[0].kind === i.effect.kind,
    });

    return { participants: i.participants, messages: [] };
}

export const describeStrikeBack = (e: StrikeBackEffect): Segment[] => [
    seg('summary.effects.strikeBack', {
        usesReaction: e.usesReaction ? 'yes' : 'no',
    }),
];
