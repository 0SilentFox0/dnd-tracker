import type { EffectApplyInput, EffectApplyResult } from './types';

import type { StrikeBackEffect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

export function applyStrikeBack(
    i: EffectApplyInput<StrikeBackEffect>
): EffectApplyResult {
    return { participants: i.participants, messages: [] };
}

export const describeStrikeBack = (e: StrikeBackEffect): Segment[] => [
    seg('summary.effects.strikeBack', {
        usesReaction: e.usesReaction ? 'yes' : 'no',
    }),
];
