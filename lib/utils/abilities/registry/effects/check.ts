import type { EffectApplyInput, EffectApplyResult } from './types';

import { amountSegment } from '@/lib/utils/abilities/registry/labels';
import type { CheckEffect, Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

/** Stub: queues or rolls the check; `apply` runs the effects of the chosen branch */
export function applyCheck(
    i: EffectApplyInput<CheckEffect>,
    _apply: (input: EffectApplyInput) => EffectApplyResult
): EffectApplyResult {
    return { participants: i.participants, messages: [] };
}

export function describeCheck(
    e: CheckEffect,
    describe: (effect: Effect) => Segment[]
): Segment[] {
    const branch = (list: readonly Effect[]) => ({
        join: ', ',
        items: list.flatMap(describe),
    });

    return [
        seg('summary.effects.check', {
            dice: e.dice,
            hasBonus: e.bonus === undefined ? 'no' : 'yes',
            bonus: amountSegment(e.bonus ?? 0),
            atLeast: amountSegment(e.atLeast),
            hasSuccess: e.success.length ? 'yes' : 'no',
            success: branch(e.success),
            hasFailure: e.failure?.length ? 'yes' : 'no',
            failure: branch(e.failure ?? []),
        }),
    ];
}
