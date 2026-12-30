import type { EffectApplyInput, EffectApplyResult } from './types';

import type { FreeStrikeEffect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

/** Only asks: whoever raised the opportunity makes the strike */
export function applyFreeStrike(
    i: EffectApplyInput<FreeStrikeEffect>
): EffectApplyResult {
    const { key, name, label, limits, effects } = i.ability;

    // `Effect` is spell-compatible, so it does not list this kind
    const kinds: string[] = effects.map((e) => e.kind);

    i.ctx.onFreeStrike?.({
        ownerId: i.ownerId,
        ability: { key, name, label, limits },
        usesReaction: i.effect.usesReaction,
        refundable: kinds.length === 1 && kinds[0] === i.effect.kind,
    });

    return { participants: i.participants, messages: [] };
}

export const describeFreeStrike = (e: FreeStrikeEffect): Segment[] => [
    seg('summary.effects.freeStrike', {
        usesReaction: e.usesReaction ? 'yes' : 'no',
    }),
];
