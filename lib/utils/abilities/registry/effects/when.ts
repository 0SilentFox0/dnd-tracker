import type { EffectApplyInput, EffectApplyResult } from './types';

import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/targets';
import { narrowEventTarget, whenBranch } from '@/lib/utils/abilities/engine/core/when';
import type { Effect, NonRandomEffect } from '@/lib/utils/abilities/schema';

type When = Extract<Effect, { kind: 'when' }>;

export function applyWhen(
    i: EffectApplyInput<When>,
    apply: (input: EffectApplyInput) => EffectApplyResult
): EffectApplyResult {
    const owner = findParticipant(i.participants, i.ownerId);

    const result: EffectApplyResult = {
        participants: i.participants,
        messages: [],
    };

    if (!owner) return result;

    const thenIds: string[] = [];

    const elseIds: string[] = [];

    for (const id of i.targetIds) {
        const branch = whenBranch(i.effect, {
            owner,
            targetId: id,
            participants: i.participants,
            event: i.event,
            ctx: { rules: i.ctx.rules, map: i.ctx.map },
        });

        (branch === i.effect.then ? thenIds : elseIds).push(id);
    }

    const groups: Array<[NonRandomEffect[], string[]]> = [
        [i.effect.then, thenIds],
        [i.effect.else ?? [], elseIds],
    ];

    for (const [branch, ids] of groups) {
        if (!ids.length) continue;

        for (const effect of branch) {
            const targetIds =
                'target' in effect && effect.target
                    ? [
                          ...new Set(
                              ids.flatMap((id) =>
                                  resolveTargetIds(
                                      effect.target,
                                      i.ownerId,
                                      narrowEventTarget(i.event, i.ownerId, id),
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

    return result;
}
