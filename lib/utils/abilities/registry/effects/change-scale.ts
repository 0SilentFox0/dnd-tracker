import type { EffectApplyInput, EffectApplyResult } from './types';

import { amountSegment } from '@/lib/utils/abilities/registry/labels';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

type ChangeScale = Extract<Effect, { kind: 'changeScale' }>;

export function applyChangeScale(
    i: EffectApplyInput<ChangeScale>
): EffectApplyResult {
    return { participants: i.participants, messages: [] };
}

export const describeChangeScale = (e: ChangeScale): Segment[] => [
    seg('summary.effects.changeScale', {
        scale: e.scale,
        op: e.op,
        amount:
            typeof e.amount === 'number'
                ? seg('summary.amount.value', { value: e.amount })
                : amountSegment(e.amount),
    }),
];
