import type { EffectApplyInput, EffectApplyResult } from './types';

import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/run/targets';
import { narrowEventTarget } from '@/lib/utils/abilities/engine/core/when';
import type {
    AnyEffect,
    NonRandomEffect,
} from '@/lib/utils/abilities/schema';

/** Runs the effects of one branch over `ids`, adding to `result` */
export function runBranch(
    i: EffectApplyInput<AnyEffect>,
    branch: readonly NonRandomEffect[],
    ids: string[],
    result: EffectApplyResult,
    apply: (input: EffectApplyInput) => EffectApplyResult
): void {
    for (const effect of branch) {
        const targetIds =
            'target' in effect && effect.target
                ? [
                      ...new Set(
                          ids.flatMap((id) =>
                              resolveTargetIds(
                                  effect.target,
                                  i.ownerId,
                                  narrowEventTarget(i.event, id),
                                  result.participants,
                                  { ...i.ctx, ability: i.ability }
                              )
                          )
                      ),
                  ]
                : ids;

        const next = apply({
            ...i,
            participants: result.participants,
            effect,
            targetIds,
        });

        result.participants = next.participants;
        result.messages.push(...next.messages);

        if (next.actionModifiers)
            result.actionModifiers = [
                ...(result.actionModifiers ?? []),
                ...next.actionModifiers,
            ];

        if (next.downed)
            result.downed = [...(result.downed ?? []), ...next.downed];

        if (next.summons)
            result.summons = [...(result.summons ?? []), ...next.summons];

        if (next.events)
            result.events = [...(result.events ?? []), ...next.events];
    }
}
