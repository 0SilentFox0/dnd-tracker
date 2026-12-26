import type { EffectApplyInput, EffectApplyResult } from './types';

import type { StrikeBackEffect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

/** Only asks: the attack phase strikes after the answered strike is over */
export function applyStrikeBack(
    i: EffectApplyInput<StrikeBackEffect>
): EffectApplyResult {
    const { key, name, label, limits, rolls, effects } = i.ability;

    // `Effect` is spell-compatible, so it does not list this kind
    const kinds: string[] = effects.map((e) => e.kind);

    i.ctx.onStrikeBack?.({
        ownerId: i.ownerId,
        ability: { key, name, label, limits, rolls },
        usesReaction: i.effect.usesReaction,
        refundable: kinds.length === 1 && kinds[0] === i.effect.kind,
    });

    return { participants: i.participants, messages: [] };
}

export const describeStrikeBack = (e: StrikeBackEffect): Segment[] => [
    seg('summary.effects.strikeBack', {
        usesReaction: e.usesReaction ? 'yes' : 'no',
    }),
];
